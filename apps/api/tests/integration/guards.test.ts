import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { permissions, rolePermissions, sessions, users } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { mount } from '../../src/http/mount.js';
import { route } from '../../src/http/routes.js';
import { newId } from '../../src/lib/ids.js';
import { createPermissionCache } from '../../src/middleware/authorize.js';
import { signedIn } from '../helpers/accounts.js';
import { testApp } from '../helpers/app.js';
import { testConfig, validEnv } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const ORIGIN = validEnv.ALLOWED_ORIGINS ?? '';
const START = new Date('2026-12-03T10:00:00.000Z');
let now = START;
let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  now = START;
  await t.reset();
  await seedReference(t.db, testConfig(), newId);
});
afterAll(async () => t?.stop());

const name = z.strictObject({ name: z.string().min(1).max(10) });
const defs = [
  route({ method: 'get', path: '/things', access: { module: 'olona', action: 'view' }, handler: async () => ({ data: [], etag: 3 }) }),
  route({ method: 'post', path: '/things', access: { module: 'olona', action: 'edit' }, body: name, handler: async ({ body }) => ({ status: 201, data: body }) }),
  route({ method: 'get', path: '/whoami', access: 'session', handler: async ({ auth }) => ({ data: auth }) }),
  route({ method: 'post', path: '/open', access: 'public', limit: 'auth', handler: async () => undefined }),
];

function server(env: Record<string, string> = {}) {
  const config = testConfig(env);
  const cache = createPermissionCache(t.db);
  const { app } = testApp({ env, routes: (router) => mount(router, defs, { config, db: t.db, clock: () => now, permissions: cache }) });
  return { app, config, cache };
}
const account = (config: ReturnType<typeof testConfig>, options?: Parameters<typeof signedIn>[3]) => signedIn(t, config, now, options);

describe('authentification des requêtes', () => {
  it('refuse sans cookie', async () => {
    const res = await request(server().app).get('/api/v1/things');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_REQUIRED');
  });
  it('accepte une session valide et renvoie l’ETag', async () => {
    const { app, config } = server();
    const who = await account(config);
    const res = await request(app).get('/api/v1/things').set('Cookie', who.cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [] });
    expect(res.headers.etag).toBe('"3"');
    const me = await request(app).get('/api/v1/whoami').set('Cookie', who.cookie);
    expect(me.body.data).toEqual({ userId: who.userId, sessionId: who.sessionId, roleId: who.roleId });
  });
  it('signale un jeton expiré', async () => {
    const { app, config } = server();
    const who = await account(config);
    now = new Date(START.getTime() + 601_000);
    const res = await request(app).get('/api/v1/things').set('Cookie', who.cookie);
    expect(res.body.code).toBe('AUTH_TOKEN_EXPIRED');
  });
  it.each([
    ['révoquée', async (id: { sessionId: string }) => t.db.update(sessions).set({ revokedAt: START }).where(eq(sessions.id, id.sessionId))],
    ['inactive trop longtemps', async (id: { sessionId: string }) => t.db.update(sessions).set({ idleExpiresAt: START }).where(eq(sessions.id, id.sessionId))],
    ['au-delà de sa durée absolue', async (id: { sessionId: string }) => t.db.update(sessions).set({ absoluteExpiresAt: START }).where(eq(sessions.id, id.sessionId))],
    ['d’un compte désactivé', async (id: { userId: string }) => t.db.update(users).set({ status: 'disabled' }).where(eq(users.id, id.userId))],
    ['d’un compte supprimé', async (id: { userId: string }) => t.db.update(users).set({ deletedAt: START }).where(eq(users.id, id.userId))],
  ])('refuse une session %s', async (_label, damage) => {
    const { app, config } = server();
    const who = await account(config);
    await damage(who);
    const res = await request(app).get('/api/v1/things').set('Cookie', who.cookie);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_SESSION_REVOKED');
  });
});

describe('droits et CSRF', () => {
  it('refuse une permission absente en la nommant', async () => {
    const { app, config } = server();
    const viewer = await account(config);
    const res = await request(app).post('/api/v1/things').set('Cookie', viewer.cookie).set('Origin', ORIGIN).set('X-CSRF-Token', viewer.csrf).send({ name: 'a' });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'FORBIDDEN', details: { required: 'olona:edit' } });
  });
  it('accepte une écriture complète, avec Origin ou Referer', async () => {
    const { app, config } = server();
    const editor = await account(config, { role: 'editor' });
    const write = () => request(app).post('/api/v1/things').set('Cookie', editor.cookie).set('X-CSRF-Token', editor.csrf).send({ name: 'a' });
    expect((await write().set('Origin', ORIGIN)).status).toBe(201);
    expect((await write().set('Referer', `${ORIGIN}/page`)).status).toBe(201);
  });
  it('refuse sans jeton CSRF, avec celui d’une autre session ou une autre origine', async () => {
    const { app, config } = server();
    const editor = await account(config, { role: 'editor' });
    const other = await account(config, { role: 'editor' });
    const post = () => request(app).post('/api/v1/things').set('Cookie', editor.cookie);
    const attempts = [
      post().set('Origin', ORIGIN),
      post().set('Origin', ORIGIN).set('X-CSRF-Token', other.csrf),
      post().set('Origin', 'http://evil.test').set('X-CSRF-Token', editor.csrf),
      post().set('X-CSRF-Token', editor.csrf),
    ];
    for (const attempt of attempts) {
      const res = await attempt.send({ name: 'a' });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('AUTH_CSRF_INVALID');
    }
  });
  it('exige une origine autorisée même sur une route publique', async () => {
    const res = await request(server().app).post('/api/v1/open').set('Origin', 'http://evil.test');
    expect(res.body.code).toBe('AUTH_CSRF_INVALID');
    expect((await request(server().app).post('/api/v1/open').set('Origin', ORIGIN)).status).toBe(204);
  });
  it('applique un changement de droits après invalidation du cache', async () => {
    const { app, config, cache } = server();
    const viewer = await account(config);
    const read = () => request(app).get('/api/v1/things').set('Cookie', viewer.cookie);
    expect((await read()).status).toBe(200);
    const [view] = await t.db.select().from(permissions).where(and(eq(permissions.module, 'olona'), eq(permissions.action, 'view')));
    await t.db.delete(rolePermissions).where(and(eq(rolePermissions.roleId, viewer.roleId), eq(rolePermissions.permissionId, view?.id ?? '')));
    cache.invalidate(viewer.roleId);
    expect((await read()).status).toBe(403);
  });
});

describe('validation et débit', () => {
  it('rejette les champs inconnus et manquants', async () => {
    const { app, config } = server();
    const editor = await account(config, { role: 'editor' });
    const post = (body: object) => request(app).post('/api/v1/things').set('Cookie', editor.cookie).set('Origin', ORIGIN).set('X-CSRF-Token', editor.csrf).send(body);
    const unknown = await post({ name: 'a', isAdmin: true });
    expect(unknown.status).toBe(422);
    expect(unknown.body.errors).toContainEqual(expect.objectContaining({ field: 'isAdmin', code: 'unknown_field' }));
    expect((await post({})).body.errors[0]).toMatchObject({ field: 'name', code: 'required' });
    expect((await post({ name: 'a'.repeat(11) })).body.errors[0]).toMatchObject({ field: 'name', code: 'too_long' });
  });
  it('limite les routes d’authentification par adresse', async () => {
    const { app } = server({ RATE_LIMIT_AUTH_MAX: '2' });
    const hit = () => request(app).post('/api/v1/open').set('Origin', ORIGIN);
    await hit();
    expect((await hit()).headers['ratelimit-limit']).toBe('2');
    const res = await hit();
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBeDefined();
  });
  it('limite les routes privées par session', async () => {
    const { app, config } = server({ RATE_LIMIT_PRIVATE_MAX: '1' });
    const first = await account(config);
    const second = await account(config);
    const read = (cookie: string) => request(app).get('/api/v1/things').set('Cookie', cookie);
    expect((await read(first.cookie)).status).toBe(200);
    expect((await read(first.cookie)).status).toBe(429);
    expect((await read(second.cookie)).status).toBe(200);
  });
});
