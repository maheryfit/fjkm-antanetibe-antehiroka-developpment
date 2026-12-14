import express, { Router, type Express, type RequestHandler } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import type { Config } from './config/env.js';
import { AppError } from './lib/errors.js';
import { cors } from './middleware/cors.js';
import { errorHandler } from './middleware/error-handler.js';
import type { Failure } from './modules/logs/recorder.js';
import { jsonBody } from './middleware/json-body.js';
import { requestId } from './middleware/request-id.js';
import { requestLog } from './middleware/request-log.js';
import { healthRoutes } from './modules/health/routes.js';
import { UPLOAD_PATHS } from './modules/media/paths.js';

interface AppDependencies {
  config: Config;
  logger: Logger;
  checkDb: () => Promise<void>;
  /** Routes montées sous la base de l'API, après la santé. */
  routes?: (router: Router) => void;
  /** Journal des erreurs 5xx (BO-51). */
  recordError?: (failure: Failure) => Promise<void>;
  /** Mesure de chaque requête (métriques). */
  observe?: RequestHandler;
}

export function createApp({ config, logger, checkDb, routes, recordError, observe }: AppDependencies): Express {
  const app = express();
  app.set('trust proxy', config.http.trustProxy);

  if (observe) app.use(observe);
  app.use(requestId, requestLog(logger));
  app.use(
    helmet({
      contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    next();
  });

  const api = Router();
  // Avant les routes : une requête préliminaire n'a ni session ni jeton CSRF, et n'atteint jamais un gestionnaire.
  api.use(cors(config.security));
  api.use(...jsonBody(config.http.bodyLimitBytes, UPLOAD_PATHS));
  api.use(healthRoutes(config, checkDb));
  routes?.(api);
  app.use(config.http.basePath, api);

  app.use(() => {
    throw new AppError('NOT_FOUND');
  });
  app.use(errorHandler(config.http.publicUrl, logger, recordError));
  return app;
}
