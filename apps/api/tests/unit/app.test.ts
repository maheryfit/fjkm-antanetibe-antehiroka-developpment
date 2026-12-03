import { problemSchema } from '@fjkm/contracts';
import type { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/lib/errors.js';
import { newId } from '../../src/lib/ids.js';
import { testApp } from '../helpers/app.js';

const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

const routes = (router: Router) => {
  router.post('/echo', (req, res) => void res.json({ data: req.body }));
  router.get('/boom', () => {
    throw new Error('db password=x');
  });
  router.get('/stale', async () => {
    throw new AppError('CONFLICT_VERSION', { detail: 'version périmée' });
  });
};
const app = (env: Record<string, string> = {}) => testApp({ env, routes });

describe('erreurs RFC 9457', () => {
  it('route inconnue : 404 problem+json conforme', async () => {
    const res = await request(app().app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(problemSchema.parse(res.body).code).toBe('NOT_FOUND');
    expect(res.body.type).toBe('http://api.test/problems/not-found');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });
  it('erreur applicative asynchrone : statut du code', async () => {
    const res = await request(app().app).get('/api/v1/stale');
    expect(res.status).toBe(412);
    expect(res.body).toMatchObject({ code: 'CONFLICT_VERSION', detail: 'version périmée' });
  });
  it('JSON invalide : 400', async () => {
    const res = await request(app().app).post('/api/v1/echo').set('content-type', 'application/json').send('{"a":');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_REQUEST');
  });
  it('corps non JSON : 415', async () => {
    const res = await request(app().app).post('/api/v1/echo').set('content-type', 'text/plain').send('a=1');
    expect(res.status).toBe(415);
    expect(res.body.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });
  it('corps trop gros : 413', async () => {
    const res = await request(app({ BODY_LIMIT_BYTES: '10' }).app)
      .post('/api/v1/echo')
      .send({ name: 'beaucoup trop long' });
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
  });
  it('erreur inattendue : 500 sans détail interne', async () => {
    const res = await request(app().app).get('/api/v1/boom');
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('password=x');
  });
});

describe('X-Request-Id', () => {
  it('en génère un quand il manque', async () => {
    const res = await request(app().app).get('/api/v1/health/live');
    expect(res.headers['x-request-id']).toMatch(ULID);
  });
  it('reprend un ULID fourni', async () => {
    const id = newId();
    const res = await request(app().app).get('/api/v1/health/live').set('x-request-id', id);
    expect(res.headers['x-request-id']).toBe(id);
  });
  it.each(['a'.repeat(10_000), 'valeur hostile; drop'])('remplace une valeur hostile', async (hostile) => {
    const { app: server, logs } = app();
    const res = await request(server).get('/api/v1/health/live').set('x-request-id', hostile);
    expect(res.headers['x-request-id']).toMatch(ULID);
    expect(logs.join('')).toContain(res.headers['x-request-id']);
    expect(logs.join('')).not.toContain(hostile);
  });
});

describe('en-têtes', () => {
  it('pose les en-têtes de sécurité', async () => {
    const res = await request(app().app).get('/api/v1/health/live');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-security-policy']).toBe("default-src 'none';frame-ancestors 'none'");
  });
  it("n'écrit pas la chaîne de requête dans les journaux", async () => {
    const { app: server, logs } = app();
    await request(server).get('/api/v1/health/live?token=t-secret');
    expect(logs.join('')).toContain('/api/v1/health/live');
    expect(logs.join('')).not.toContain('t-secret');
  });
});
