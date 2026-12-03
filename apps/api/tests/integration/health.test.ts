import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testApp } from '../helpers/app.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

describe('/health/ready avec une vraie base', () => {
  it('répond 200 puis 503 quand la base tombe', async () => {
    const { app } = testApp({ checkDb: t.ping });
    await request(app).get('/api/v1/health/ready').expect(200);
    await t.crash();
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('NOT_READY');
  });
});
