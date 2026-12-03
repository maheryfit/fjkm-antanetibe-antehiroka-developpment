import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { testApp } from '../helpers/app.js';

describe('health', () => {
  it('live répond 200', async () => {
    const res = await request(testApp().app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
  it('ready répond 200 quand la base répond', async () => {
    const res = await request(testApp().app).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
  it('ready répond 503 quand la base refuse', async () => {
    const { app } = testApp({ checkDb: () => Promise.reject(new Error('connexion refusée')) });
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('NOT_READY');
  });
  it('ready répond 503 dans un délai borné quand la base ne répond jamais', async () => {
    const { app } = testApp({ env: { READY_TIMEOUT_MS: '50' }, checkDb: () => new Promise<void>(() => {}) });
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('NOT_READY');
  });
  it('version renvoie les informations de build', async () => {
    const res = await request(testApp({ env: { APP_COMMIT: 'abc123' } }).app).get('/api/v1/version');
    expect(res.body).toEqual({ data: { version: 'dev', commit: 'abc123', builtAt: '' } });
  });
});
