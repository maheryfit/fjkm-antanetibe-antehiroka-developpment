import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ConfigError } from '../../src/config/env.js';
import { testApp } from '../helpers/app.js';
import { testConfig } from '../helpers/config.js';

const ADMIN = 'http://localhost:5173';
const reached: string[] = [];
const server = (env: Record<string, string> = {}) =>
  testApp({
    env,
    routes: (router) => {
      for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
        router[method]('/ping', (req, res) => {
          reached.push(req.method);
          res.json({ data: 'pong' });
        });
      }
    },
  }).app;
const preflight = (app: ReturnType<typeof server>, origin: string, method = 'POST', headers = 'content-type,x-csrf-token') =>
  request(app).options('/api/v1/ping').set('Origin', origin).set('Access-Control-Request-Method', method).set('Access-Control-Request-Headers', headers);
const header = (res: request.Response, name: string) => res.headers[name.toLowerCase()];

describe('CORS désactivé (par défaut)', () => {
  it('ne pose aucun en-tête Access-Control-*, même avec une origine', async () => {
    const res = await request(server()).get('/api/v1/ping').set('Origin', ADMIN);
    expect(res.status).toBe(200);
    expect(Object.keys(res.headers).filter((name) => name.startsWith('access-control-'))).toEqual([]);
  });
  it('ne répond pas aux requêtes préliminaires', async () => {
    reached.length = 0;
    const res = await preflight(server(), ADMIN);
    expect(header(res, 'access-control-allow-origin')).toBeUndefined();
    expect(reached).toEqual([]);
  });
});

describe('origine autorisée', () => {
  const app = server({ CORS_ORIGINS: `${ADMIN},http://127.0.0.1:5173` });
  it('est renvoyée telle quelle, avec les cookies permis et Vary', async () => {
    const res = await request(app).get('/api/v1/ping').set('Origin', ADMIN);
    expect(header(res, 'access-control-allow-origin')).toBe(ADMIN);
    expect(header(res, 'access-control-allow-credentials')).toBe('true');
    expect(String(header(res, 'vary'))).toMatch(/Origin/);
    expect(String(header(res, 'access-control-expose-headers'))).toMatch(/RateLimit-Remaining/i);
  });
  it('accepte chaque origine de la liste, jamais « * »', async () => {
    const second = await request(app).get('/api/v1/ping').set('Origin', 'http://127.0.0.1:5173');
    expect(header(second, 'access-control-allow-origin')).toBe('http://127.0.0.1:5173');
    for (const name of Object.keys(second.headers)) expect(String(second.headers[name])).not.toBe('*');
  });
  it('répond à la requête préliminaire sans toucher à la route ni exiger de session', async () => {
    reached.length = 0;
    const res = await preflight(app, ADMIN, 'PATCH', 'content-type,x-csrf-token,if-match');
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(header(res, 'access-control-allow-origin')).toBe(ADMIN);
    expect(header(res, 'access-control-allow-credentials')).toBe('true');
    expect(String(header(res, 'access-control-allow-methods'))).toBe('GET, POST, PUT, PATCH, DELETE');
    expect(String(header(res, 'access-control-allow-headers')).toLowerCase()).toBe('content-type, x-csrf-token, if-match, idempotency-key');
    expect(header(res, 'access-control-max-age')).toBe('600');
    expect(String(header(res, 'vary'))).toMatch(/Origin/);
    expect(reached).toEqual([]);
  });
});

describe('origine ou demande refusée', () => {
  const app = server({ CORS_ORIGINS: ADMIN });
  it.each([
    ['une autre origine', 'http://evil.test'],
    ['la même origine en autre casse', 'HTTP://LOCALHOST:5173'],
    ['un autre port', 'http://localhost:5174'],
    ['un sous-domaine', 'http://sub.localhost:5173'],
    ['http au lieu de https', 'https://localhost:5173'],
    ['l’origine opaque « null »', 'null'],
  ])('ne donne rien à %s', async (_name, origin) => {
    const res = await request(app).get('/api/v1/ping').set('Origin', origin);
    expect(header(res, 'access-control-allow-origin')).toBeUndefined();
    expect(header(res, 'access-control-allow-credentials')).toBeUndefined();
    expect(String(header(res, 'vary'))).toMatch(/Origin/);
  });
  it('refuse la requête préliminaire d’une origine inconnue sans atteindre la route', async () => {
    reached.length = 0;
    const res = await preflight(app, 'http://evil.test');
    expect(header(res, 'access-control-allow-origin')).toBeUndefined();
    expect(header(res, 'access-control-allow-methods')).toBeUndefined();
    expect(reached).toEqual([]);
  });
  it.each(['TRACE', 'CONNECT', 'OPTIONS', 'HEAD'])('refuse la méthode %s', async (method) => {
    const res = await preflight(app, ADMIN, method);
    expect(header(res, 'access-control-allow-origin')).toBeUndefined();
  });
  it('refuse un en-tête hors liste, sans le refléter', async () => {
    const res = await preflight(app, ADMIN, 'POST', 'content-type,x-evil');
    expect(header(res, 'access-control-allow-origin')).toBeUndefined();
    expect(String(header(res, 'access-control-allow-headers') ?? '')).not.toMatch(/evil/);
  });
  it('ne laisse pas passer l’en-tête Authorization (les jetons vivent dans des cookies)', async () => {
    const res = await preflight(app, ADMIN, 'POST', 'authorization');
    expect(header(res, 'access-control-allow-origin')).toBeUndefined();
  });
});

describe('configuration', () => {
  it.each([
    ['*', 'joker'],
    ['null', 'origine opaque'],
    ['http://localhost:5173/', 'barre finale'],
    ['http://localhost:5173/admin', 'chemin'],
    ['localhost:5173', 'sans schéma'],
    [`${ADMIN},*`, 'joker dans une liste'],
  ])('refuse CORS_ORIGINS=%s (%s)', (value) => {
    expect(() => testConfig({ CORS_ORIGINS: value })).toThrow(ConfigError);
    expect(() => testConfig({ CORS_ORIGINS: value })).toThrow(/CORS_ORIGINS/);
  });
  it('borne la durée de mise en cache des requêtes préliminaires', () => {
    expect(testConfig({ CORS_ORIGINS: ADMIN, CORS_MAX_AGE_SECONDS: '60' }).security.corsMaxAgeSeconds).toBe(60);
    expect(() => testConfig({ CORS_MAX_AGE_SECONDS: '999999' })).toThrow(/CORS_MAX_AGE_SECONDS/);
  });
  it('est interdit en production : l’admin y est de même origine (AUTH §9.2)', () => {
    const production = {
      APP_ENV: 'production',
      NODE_ENV: 'production',
      COOKIE_ACCESS_NAME: '__Host-fjkm_at',
      COOKIE_REFRESH_NAME: '__Secure-fjkm_rt',
      COOKIE_SAMESITE: 'strict',
      COOKIE_SECURE: 'true',
      CORS_ORIGINS: ADMIN,
    };
    expect(() => testConfig(production)).toThrow(/CORS_ORIGINS/);
  });
});
