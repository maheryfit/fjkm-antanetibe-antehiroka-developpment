import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectionLogs, sessions, users } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import {
  ORIGIN,
  PASSWORD,
  apiServer,
  cookieOf,
  createUser,
  login,
  setCookies,
  type ApiServer,
} from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  api = apiServer(t);
});
afterAll(async () => t?.stop());

const me = (cookie: string) => api.get('/auth/me').set('Cookie', cookie);
const refresh = (cookie: string) => api.post('/auth/refresh').set('Cookie', cookie);
const wrong = (email: string) => api.post('/auth/login', { email, password: 'mauvais mot de passe' });
const events = async () =>
  (await t.db.select().from(connectionLogs).orderBy(connectionLogs.id)).map((row) => row.event);
const session = async (id: string) => (await t.db.select().from(sessions).where(eq(sessions.id, id)))[0];
const failFive = async (email: string) => {
  for (let i = 0; i < 5; i += 1) expect((await wrong(email)).status).toBe(401);
};

describe('connexion', () => {
  it('pose les cookies, renvoie le profil sans jeton et journalise', async () => {
    const user = await createUser(t, api, { role: 'editor' });
    const { res, access, refresh: token, sessionId } = await login(api, user.email.toUpperCase());
    expect(setCookies(res)).toHaveLength(2);
    expect(res.body.data).toMatchObject({
      user: { id: user.id, email: user.email, uiLocale: null, role: { key: 'editor', name: 'Mpanova' } },
      permissions: { olona: { publish: true, delete: false } },
    });
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(access.split('=')[1]);
    expect(body).not.toContain(token.split('=')[1]);
    expect(body).not.toMatch(/password|argon2/i);
    expect(sessionId).toMatch(/^[1-9][0-9]*$/);
    expect(await events()).toEqual(['login']);
    const [row] = await t.db.select().from(users).where(eq(users.id, user.id));
    expect(row?.lastLoginAt).toEqual(new Date('2026-12-03T10:00:00.000Z'));
  });
  it('garde un cookie de session sans « Tsarovy ahy », 30 jours avec', async () => {
    const user = await createUser(t, api);
    const plain = await login(api, user.email);
    expect(setCookies(plain.res).join('\n')).not.toMatch(/fjkm_rt=[^;]+; Max-Age/);
    expect(plain.res.body.data.session.absoluteExpiresAt).toBe('2026-12-03T22:00:00.000Z');
    const kept = await login(api, user.email, true);
    expect(setCookies(kept.res).join('\n')).toMatch(/fjkm_rt=[^;]+; Max-Age=2592000/);
    expect(kept.res.body.data.session.absoluteExpiresAt).toBe('2027-01-02T10:00:00.000Z');
  });
  it('répond de la même façon à un e-mail inconnu et à un mauvais mot de passe', async () => {
    const user = await createUser(t, api);
    const known = await wrong(user.email);
    const unknown = await wrong('personne@example.test');
    expect(unknown.status).toBe(known.status);
    expect({ ...unknown.body, requestId: '' }).toEqual({ ...known.body, requestId: '' });
    expect(known.body.code).toBe('AUTH_INVALID_CREDENTIALS');
    expect(setCookies(known)).toHaveLength(0);
  });
  it('traite un compte invité sans mot de passe comme inconnu', async () => {
    const user = await createUser(t, api, { user: { passwordHash: null } });
    expect((await api.post('/auth/login', { email: user.email, password: PASSWORD })).body.code).toBe(
      'AUTH_INVALID_CREDENTIALS',
    );
  });
  it('ne révèle la désactivation qu’après le bon mot de passe', async () => {
    const user = await createUser(t, api, { user: { status: 'disabled' } });
    expect((await wrong(user.email)).status).toBe(401);
    const res = await api.post('/auth/login', { email: user.email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH_ACCOUNT_DISABLED');
  });
});

describe('verrouillage progressif', () => {
  it('verrouille après cinq échecs, même contre le bon mot de passe, puis libère', async () => {
    const user = await createUser(t, api);
    await failFive(user.email);
    const locked = await api.post('/auth/login', { email: user.email, password: PASSWORD });
    expect(locked.status).toBe(423);
    expect(locked.headers['retry-after']).toBe('30');
    expect(locked.body).toMatchObject({ code: 'AUTH_ACCOUNT_LOCKED', retryAfterSeconds: 30 });
    expect(await events()).toContain('locked');
    api.advance(31);
    await expect(login(api, user.email)).resolves.toBeDefined();
  });
  it('double le verrou jusqu’au plafond', async () => {
    api = apiServer(t, { LOGIN_LOCK_MAX_SECONDS: '90' });
    const user = await createUser(t, api);
    for (const expected of [30, 60, 90]) {
      await failFive(user.email);
      expect((await wrong(user.email)).body.retryAfterSeconds).toBe(expected);
      api.advance(expected + 1);
    }
  });
  it('repart de zéro après un succès ou une demi-heure sans échec', async () => {
    const user = await createUser(t, api);
    for (let i = 0; i < 4; i += 1) await wrong(user.email);
    api.advance(31 * 60);
    expect((await wrong(user.email)).status).toBe(401);
    expect((await wrong(user.email)).status).toBe(401);
    await login(api, user.email);
    await failFive(user.email);
    expect((await wrong(user.email)).body.retryAfterSeconds).toBe(30);
  });
  it('verrouille un e-mail inconnu exactement comme un compte', async () => {
    const user = await createUser(t, api);
    const series = async (email: string) => {
      const out = [];
      for (let i = 0; i < 7; i += 1) {
        const res = await wrong(email);
        out.push([res.status, res.body.code, res.body.retryAfterSeconds]);
      }
      return out;
    };
    expect(await series('personne@example.test')).toEqual(await series(user.email));
  });
});

describe('rafraîchissement', () => {
  it('remplace un accès expiré et invalide l’ancien refresh hors de la grâce', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    api.advance(601);
    expect((await me(first.access)).body.code).toBe('AUTH_TOKEN_EXPIRED');
    const rotated = await refresh(first.refresh);
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.csrfToken).toBe(first.csrf);
    const access = cookieOf(rotated, api.config.auth.cookie.accessName);
    expect((await me(access)).status).toBe(200);
    api.advance(11);
    const replay = await refresh(first.refresh);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('AUTH_REFRESH_REUSED');
    expect((await me(access)).body.code).toBe('AUTH_SESSION_REVOKED');
    expect((await session(first.sessionId))?.revokedReason).toBe('rotated_reuse');
    expect(await events()).toContain('refresh_reuse');
  });
  it('tolère le rejeu pendant la grâce sans nouvelle rotation', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    await refresh(first.refresh);
    api.advance(5);
    const again = await refresh(first.refresh);
    expect(again.status).toBe(200);
    expect(setCookies(again)).toHaveLength(1);
    expect((await session(first.sessionId))?.revokedAt).toBeNull();
  });
  it('garde connectés deux onglets qui rafraîchissent au même instant', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    const both = await Promise.all([refresh(first.refresh), refresh(first.refresh)]);
    expect(both.map((res) => res.status)).toEqual([200, 200]);
    expect(both.filter((res) => cookieOf(res, api.config.auth.cookie.refreshName))).toHaveLength(1);
    expect((await session(first.sessionId))?.revokedAt).toBeNull();
  });
  it('refuse un jeton plus ancien que le précédent, ou inconnu', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    const second = await refresh(first.refresh);
    await refresh(cookieOf(second, api.config.auth.cookie.refreshName));
    expect((await refresh(first.refresh)).body.code).toBe('AUTH_REQUIRED');
    expect((await api.post('/auth/refresh')).body.code).toBe('AUTH_REQUIRED');
  });
  it('expire après l’inactivité autorisée et efface les cookies', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    api.advance(121 * 60);
    const res = await refresh(first.refresh);
    expect(res.body.code).toBe('AUTH_SESSION_REVOKED');
    expect(setCookies(res).join('\n')).toMatch(/Max-Age=0/);
  });
});

describe('déconnexion et sessions', () => {
  it('révoque aussitôt la session', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    const res = await api.post('/auth/logout').set('Cookie', first.cookies);
    expect(res.status).toBe(204);
    expect(setCookies(res).every((cookie) => cookie.includes('Max-Age=0'))).toBe(true);
    expect((await me(first.access)).body.code).toBe('AUTH_SESSION_REVOKED');
    expect((await refresh(first.refresh)).body.code).toBe('AUTH_SESSION_REVOKED');
    expect(await events()).toEqual(['login', 'logout']);
  });
  it.each(['access', 'refresh'] as const)('déconnecte avec un accès expiré (cookie %s seul)', async (kept) => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    api.advance(601);
    expect((await api.post('/auth/logout').set('Cookie', first[kept])).status).toBe(204);
    expect((await session(first.sessionId))?.revokedAt).not.toBeNull();
  });
  it('répond 204 même sans cookie, mais refuse une autre origine', async () => {
    expect((await api.post('/auth/logout')).status).toBe(204);
    const res = await request(api.app).post('/api/v1/auth/logout').set('Origin', 'http://evil.test');
    expect(res.body.code).toBe('AUTH_CSRF_INVALID');
  });
  it('liste ses sessions et n’en révoque aucune d’autrui', async () => {
    const user = await createUser(t, api);
    const stranger = await createUser(t, api);
    const here = await login(api, user.email);
    const elsewhere = await login(api, user.email);
    const theirs = await login(api, stranger.email);
    const list = await api.get('/auth/sessions').set('Cookie', here.access);
    expect(list.body.data.map((s: { id: string; current: boolean }) => [s.id, s.current]).sort()).toEqual(
      [
        [here.sessionId, true],
        [elsewhere.sessionId, false],
      ].sort(),
    );
    const remove = (id: string) =>
      request(api.app)
        .delete(`/api/v1/auth/sessions/${id}`)
        .set('Origin', ORIGIN)
        .set('Cookie', here.access)
        .set('X-CSRF-Token', here.csrf);
    expect((await remove(theirs.sessionId)).status).toBe(404);
    expect((await session(theirs.sessionId))?.revokedAt).toBeNull();
    expect((await remove(elsewhere.sessionId)).status).toBe(204);
    expect((await me(elsewhere.access)).body.code).toBe('AUTH_SESSION_REVOKED');
  });
  it('déconnecte partout', async () => {
    const user = await createUser(t, api);
    const here = await login(api, user.email);
    const elsewhere = await login(api, user.email);
    const res = await api.post('/auth/logout-all').set('Cookie', here.access).set('X-CSRF-Token', here.csrf);
    expect(res.status).toBe(204);
    for (const access of [here.access, elsewhere.access])
      expect((await me(access)).body.code).toBe('AUTH_SESSION_REVOKED');
  });
  it('enregistre la langue d’interface parmi celles livrées', async () => {
    const user = await createUser(t, api);
    const first = await login(api, user.email);
    const patch = (uiLocale: string) =>
      request(api.app)
        .patch('/api/v1/auth/me/preferences')
        .set('Origin', ORIGIN)
        .set('Cookie', first.access)
        .set('X-CSRF-Token', first.csrf)
        .send({ uiLocale });
    expect((await patch('fr')).body.data.user.uiLocale).toBe('fr');
    const refused = await patch('xx');
    expect(refused.status).toBe(422);
    expect(refused.body.code).toBe('UI_LOCALE_UNAVAILABLE');
  });
});

describe('couverture des routes', () => {
  it('seules ces routes sont publiques', () => {
    const open = api.definitions
      .filter((d) => d.access === 'public')
      .map((d) => `${d.method} ${d.path}`)
      .sort();
    expect(open).toEqual([
      'get /public/departments',
      'get /public/departments/:slug',
      'get /public/jubilees',
      'get /public/languages',
      'get /public/media/:file',
      'get /public/musicians',
      'get /public/pastors',
      'get /public/persons',
      'get /public/persons/:slug',
      'get /public/places',
      'get /public/places/main',
      'get /public/site',
      'get /public/sitemap',
      'get /public/timelines',
      'get /public/timelines/:key',
      'get /public/timelines/:key/entries/:id',
      'post /auth/invitations/accept',
      'post /auth/login',
      'post /auth/logout',
      'post /auth/password/forgot',
      'post /auth/password/reset',
      'post /auth/refresh',
    ]);
  });
});
