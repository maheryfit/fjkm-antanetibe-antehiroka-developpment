import { createApp } from './app.js';
import { config } from './config/index.js';
import { createDb } from './db/client.js';
import { mount } from './http/mount.js';
import { systemClock } from './lib/clock.js';
import { newId } from './lib/ids.js';
import { smtpMailer } from './lib/mailer.js';
import { httpRevalidator } from './lib/revalidate.js';
import { createPermissionCache } from './middleware/authorize.js';
import { createModules } from './modules/index.js';
import { createErrorRecorder } from './modules/logs/recorder.js';
import { createMonitor } from './modules/monitoring/runner.js';
import { assertSourceLanguage, SourceLanguageMismatch } from './db/source-language.js';
import { createLogger } from './lib/logger.js';

const logger = createLogger(config);
const database = createDb(config.db);

const permissions = createPermissionCache(database.db);
const shared = { config, db: database.db, clock: systemClock, permissions };
const mailer = smtpMailer(config);
const definitions = createModules({ ...shared, ids: newId, logger, mailer, revalidator: httpRevalidator(config, logger) });
const monitor = createMonitor({ ...shared, logger, mailer });

const app = createApp({
  config,
  logger,
  checkDb: () => database.ping(config.http.readyTimeoutMs),
  routes: (router) => mount(router, definitions, shared),
  recordError: createErrorRecorder({ db: database.db, clock: systemClock, logger }),
});
const server = app.listen(config.http.port, config.http.host, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'écoute impossible');
    process.exit(1);
  }
  logger.info({ port: config.http.port }, 'API démarrée');
});
server.requestTimeout = config.http.requestTimeoutMs;

// ponytail: une minuterie par instance ; avec plusieurs instances, les mesures seraient doublées (les incidents et les alertes, non).
if (config.monitor.enabled) {
  setInterval(
    () => void monitor.runAll().catch((error: unknown) => logger.error({ err: error }, 'supervision en échec')),
    config.monitor.intervalSeconds * 1000,
  ).unref();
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
  server.close(() => void database.close().finally(() => process.exit(0)));
  server.closeIdleConnections();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
