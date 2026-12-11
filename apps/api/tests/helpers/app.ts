import type { Failure } from '../../src/modules/logs/recorder.js';
import type { RequestHandler, Router } from 'express';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/lib/logger.js';
import { testConfig } from './config.js';

interface Options {
  recordError?: (failure: Failure) => Promise<void>;
  env?: Record<string, string>;
  checkDb?: () => Promise<void>;
  routes?: (router: Router) => void;
  observe?: RequestHandler;
}

/** Application de test sans port réel ; `logs` reçoit les lignes écrites par pino. */
export function testApp({ env = {}, checkDb = async () => {}, routes, recordError, observe }: Options = {}) {
  const logs: string[] = [];
  const config = testConfig({ LOG_LEVEL: 'info', ...env });
  const logger = createLogger(config, { write: (line: string) => void logs.push(line) });
  return { app: createApp({ config, logger, checkDb, ...(routes && { routes }), ...(recordError && { recordError }), ...(observe && { observe }) }), logs };
}
