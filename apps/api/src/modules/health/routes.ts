import { Router } from 'express';
import type { Config } from '../../config/env.js';
import { assertReady } from './service.js';

export function healthRoutes(config: Config, checkDb: () => Promise<void>): Router {
  const router = Router();
  router.get('/health/live', (_req, res) => void res.json({ status: 'ok' }));
  router.get('/health/ready', async (_req, res) => {
    await assertReady(checkDb, config.http.readyTimeoutMs);
    res.json({ status: 'ok' });
  });
  router.get('/version', (_req, res) => void res.json({ data: config.version }));
  return router;
}
