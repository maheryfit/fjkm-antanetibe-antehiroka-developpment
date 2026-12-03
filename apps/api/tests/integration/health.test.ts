import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../src/db/client.js';
import { testApp } from '../helpers/app.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

describe('/health/ready avec une vraie base', () => {
  it('abandonne chaque sonde quand la base est figée, puis se rétablit', async () => {
    const database = createDb({ ...t.config, poolMax: 2, connectTimeoutMs: 500 });
    await database.ping(2_000);
    t.pause();
    try {
      // plus de sondes que de connexions dans le pool
      for (let probe = 0; probe < 4; probe += 1) await expect(database.ping(200)).rejects.toThrow();
    } finally {
      t.unpause();
    }
    await expect(database.ping(5_000)).resolves.toBeUndefined();
    await database.close();
  }, 20_000);
  it('répond 200 puis 503 quand la base tombe', async () => {
    const { app } = testApp({ checkDb: t.ping });
    await request(app).get('/api/v1/health/ready').expect(200);
    await t.crash();
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('NOT_READY');
  });
});
