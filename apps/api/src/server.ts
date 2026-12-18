import { createApp } from './app.js';
import { config } from './config/index.js';
import { createDb } from './db/client.js';
import { mount } from './http/mount.js';
import { buildJobs } from './jobs/index.js';
import { createScheduler } from './jobs/scheduler.js';
import { systemClock } from './lib/clock.js';
import { newId } from './lib/ids.js';
import { createMetrics } from './lib/metrics.js';
import { captureFailure } from './lib/sentry.js';
import { smtpMailer } from './lib/mailer.js';
import { httpRevalidator } from './lib/revalidate.js';
import { createPermissionCache } from './middleware/authorize.js';
import { createModules } from './modules/index.js';
import { createAnalyticsCache } from './modules/analytics/cache.js';
import { createAnalyticsService } from './modules/analytics/service.js';
import { connectRedis } from './lib/redis.js';
import { createErrorRecorder } from './modules/logs/recorder.js';
import { createMonitor } from './modules/monitoring/runner.js';
import { createSecurityAlerts } from './modules/security/alerts.js';
import { assertSourceLanguage, SourceLanguageMismatch } from './db/source-language.js';
import { createLogger } from './lib/logger.js';

const logger = createLogger(config);
const database = createDb(config.db);

const permissions = createPermissionCache(database.db);
const shared = { config, db: database.db, clock: systemClock, permissions };
const mailer = smtpMailer(config);
// Un seul service (et un seul cache) pour les routes et la tâche de nuit : la synchronisation vide ce que les routes lisent.
const analyticsCache = createAnalyticsCache({ config, clock: systemClock, logger, connect: connectRedis });
const analytics = createAnalyticsService({ ...shared, logger, cache: analyticsCache });
const definitions = createModules({ ...shared, ids: newId, logger, mailer, revalidator: httpRevalidator(config, logger), analytics });
const monitor = createMonitor({ ...shared, logger, mailer });
const securityAlerts = createSecurityAlerts({ ...shared, logger, mailer });

const metrics = config.metrics.enabled ? createMetrics() : undefined;
const record = createErrorRecorder({ db: database.db, clock: systemClock, logger });
const app = createApp({
  config,
  logger,
  checkDb: () => database.ping(config.http.readyTimeoutMs),
  routes: (router) => mount(router, definitions, { ...shared, logger }),
  recordError: (failure) => {
    captureFailure(failure.error, { request_id: failure.requestId ?? '', route: failure.path });
    return record(failure);
  },
});
// Port interne, jamais exposé par le proxy ; un port déjà pris n'arrête pas l'API.
metrics
  ?.server(config.metrics.token)
  .on('error', (error) => logger.error({ err: error }, 'métriques indisponibles'))
  .listen(config.metrics.port, config.metrics.host);
const server = app.listen(config.http.port, config.http.host, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'écoute impossible');
    process.exit(1);
  }
  logger.info({ port: config.http.port }, 'API démarrée');
});
server.requestTimeout = config.http.requestTimeoutMs;

if (config.jobs.enabled) {
  const jobs = buildJobs({ ...shared, ids: newId, monitor, securityAlerts, onAnalyticsSynced: analytics.afterSync });
  const scheduler = createScheduler({ ...shared, logger, jobs });
  setInterval(() => void scheduler.tick(), config.jobs.tickSeconds * 1000).unref();
}

// Base injoignable : /health/ready le signale ; langue source incohérente : arrêt.
assertSourceLanguage(database.db, config.i18n.defaultLocale).catch((error: unknown) => {
  if (error instanceof SourceLanguageMismatch) {
    logger.fatal({ err: error }, 'configuration incohérente avec la base');
    process.exit(1);
  }
  logger.warn({ err: error }, 'langue source non vérifiée');
});

function shutdown(signal: string) {
  logger.info({ signal }, 'arrêt');
  server.close(() => void Promise.all([database.close(), analyticsCache.close()]).finally(() => process.exit(0)));
  server.closeIdleConnections();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
