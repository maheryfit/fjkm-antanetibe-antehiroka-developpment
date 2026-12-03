import type { Router } from 'express';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/lib/logger.js';
import { testConfig } from './config.js';

interface Options {
  env?: Record<string, string>;
  checkDb?: () => Promise<void>;
  routes?: (router: Router) => void;
}

/** Application de test sans port réel ; `logs` reçoit les lignes écrites par pino. */
export function testApp({ env = {}, checkDb = async () => {}, routes }: Options = {}) {
  const logs: string[] = [];
  const config = testConfig({ LOG_LEVEL: 'info', ...env });
  const logger = createLogger(config, { write: (line: string) => void logs.push(line) });
  return { app: createApp({ config, logger, checkDb, ...(routes && { routes }) }), logs };
}
