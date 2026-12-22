import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdmin, hasAnyUser, revokeAllSessions, unlockUser } from '../../src/cli/commands.js';
import { sessions, users } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { newId } from '../../src/lib/ids.js';
import { issueUserToken } from '../../src/modules/auth/user-tokens.js';
import { ORIGIN, PASSWORD, START, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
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

const NEW = 'saha maitso be eny an-tampon-tendrombohitra';
const mails = async (count: number) => vi.waitFor(() => expect(api.mailer.sent).toHaveLength(count));
const tokenIn = (text: string) => /token=([\w-]+)/.exec(text)?.[1] ?? '';
const forgot = (email: string) => api.post('/auth/password/forgot', { email });
const reset = (token: string, password = NEW) => api.post('/auth/password/reset', { token, password });
const signIn = (email: string, password: string) => api.post('/auth/login', { email, password });

describe('mot de passe oublié', () => {
  it('répond toujours 202 et n’écrit qu’aux comptes existants', async () => {
    const user = await createUser(t, api);
    expect((await forgot('personne@example.test')).status).toBe(202);
    expect((await forgot(user.email)).status).toBe(202);
    await mails(1);
    expect(api.mailer.sent[0]?.to).toBe(user.email);
    expect(api.mailer.sent[0]?.text).toContain(`${api.config.urls.admin}/#/reset?token=`);
  });
  it('écrit dans la langue de la personne, sinon la langue par défaut', async () => {
    const french = await createUser(t, api, { user: { uiLocale: 'fr' } });
    const other = await createUser(t, api);
    await forgot(french.email);
    await mails(1);
    await forgot(other.email);
    await mails(2);
    expect(api.mailer.sent[0]?.subject).toMatch(/mot de passe/i);
    expect(api.mailer.sent[1]?.subject).toMatch(/teny miafina/i);
  });
  it('répond 202 même quand le courrier tombe', async () => {
    const user = await createUser(t, api);
    api.mailer.failWith(new Error('SMTP muet'));
    expect((await forgot(user.email)).status).toBe(202);
    await vi.waitFor(() => expect(api.logs.join('')).toContain('SMTP muet'));
  });
  it('limite les demandes par adresse', async () => {
    api = apiServer(t, { RATE_LIMIT_AUTH_MAX: '2' });
    await forgot('a@example.test');
    await forgot('a@example.test');
    expect((await forgot('a@example.test')).status).toBe(429);
  });
});

describe('réinitialisation', () => {
  it('change le mot de passe, coupe toutes les sessions et prévient', async () => {
    const user = await createUser(t, api);
    const open = await login(api, user.email);
    await forgot(user.email);
    await mails(1);
    expect((await reset(tokenIn(api.mailer.sent[0]?.text ?? ''))).status).toBe(204);
    await mails(2);
    expect((await api.get('/auth/me').set('Cookie', open.access)).body.code).toBe('AUTH_SESSION_REVOKED');
    expect((await signIn(user.email, PASSWORD)).status).toBe(401);
    expect((await signIn(user.email, NEW)).status).toBe(200);
  });
  it('n’accepte un lien qu’une fois, le dernier émis, avant son expiration', async () => {
    const user = await createUser(t, api);
    await forgot(user.email);
    await mails(1);
    await forgot(user.email);
    await mails(2);
    const [first = '', second = ''] = api.mailer.sent.map((m) => tokenIn(m.text));
    expect((await reset(first)).body.errors[0]).toMatchObject({ field: 'token' });
    expect((await reset(second)).status).toBe(204);
    expect((await reset(second, `${NEW} indray`)).status).toBe(422);
    await forgot(user.email);
    await mails(4);
    api.advance(31 * 60);
    expect((await reset(tokenIn(api.mailer.sent[3]?.text ?? ''), `${NEW} fahatelo`)).status).toBe(422);
  });
  it('garde le lien utilisable quand le mot de passe est refusé', async () => {
    const user = await createUser(t, api);
    await forgot(user.email);
    await mails(1);
    const token = tokenIn(api.mailer.sent[0]?.text ?? '');
    expect((await reset(token, 'court')).body.errors[0]).toMatchObject({ field: 'password', code: 'too_short' });
    expect((await reset(token)).status).toBe(204);
  });
});

describe('changement de mot de passe', () => {
  const change = (who: { access: string; csrf: string }, currentPassword: string, newPassword: string) =>
    request(api.app).post('/api/v1/auth/password/change').set('Origin', ORIGIN).set('Cookie', who.access).set('X-CSRF-Token', who.csrf).send({ currentPassword, newPassword });

  it('garde la session courante et coupe les autres', async () => {
    const user = await createUser(t, api);
    const here = await login(api, user.email);
    const elsewhere = await login(api, user.email);
    expect((await change(here, PASSWORD, NEW)).status).toBe(204);
    expect((await api.get('/auth/me').set('Cookie', here.access)).status).toBe(200);
    expect((await api.get('/auth/me').set('Cookie', elsewhere.access)).body.code).toBe('AUTH_SESSION_REVOKED');
  });
  it('exige le mot de passe actuel et refuse les cinq derniers', async () => {
    const user = await createUser(t, api);
    const here = await login(api, user.email);
    expect((await change(here, 'faux', NEW)).body.errors[0]).toMatchObject({ field: 'currentPassword' });
    expect((await change(here, PASSWORD, PASSWORD)).body.errors[0]).toMatchObject({ field: 'password', code: 'reused' });
    expect((await change(here, PASSWORD, NEW)).status).toBe(204);
    expect((await change(here, NEW, PASSWORD)).body.errors[0]).toMatchObject({ code: 'reused' });
  });
  it('compte les mots de passe actuels faux dans le verrou du compte', async () => {
    const user = await createUser(t, api);
    const here = await login(api, user.email);
    const burst = await Promise.all(Array.from({ length: 8 }, () => change(here, 'faux', NEW)));
    expect(burst.map((res) => res.status).sort()).toEqual([422, 422, 422, 422, 422, 423, 423, 423]);
    expect((await change(here, PASSWORD, NEW)).body.code).toBe('AUTH_ACCOUNT_LOCKED');
    expect((await signIn(user.email, PASSWORD)).status).toBe(423);
    api.advance(31);
    expect((await change(here, PASSWORD, NEW)).status).toBe(204);
    const [row] = await t.db.select().from(users).where(eq(users.id, user.id));
    expect(row).toMatchObject({ failedLoginCount: 0, lockedUntil: null });
  });
});

describe('invitation', () => {
  const invited = async () => {
    const user = await createUser(t, api, { user: { passwordHash: null } });
    return { ...user, token: await issueUserToken(t.db, api.config, { userId: user.id, purpose: 'invite', now: START }) };
  };
  const accept = (token: string, password = NEW) => api.post('/auth/invitations/accept', { token, password });

  it('active le compte invité une seule fois', async () => {
    const user = await invited();
    expect((await accept(user.token)).status).toBe(204);
    expect((await signIn(user.email, NEW)).status).toBe(200);
    expect((await accept(user.token, `${NEW} indray`)).status).toBe(422);
  });
  it('expire après 72 heures et applique la politique', async () => {
    const user = await invited();
    expect((await accept(user.token, 'password1234')).body.errors[0]).toMatchObject({ code: 'too_common' });
    api.advance(72 * 3600 + 1);
    expect((await accept(user.token)).status).toBe(422);
  });
});

describe('commandes', () => {
  const deps = () => ({ config: api.config, db: t.db, ids: newId, clock: () => START });
  it('crée le premier administrateur', async () => {
    await createAdmin(deps(), { email: 'Admin@Example.test', name: 'Admin', password: NEW });
    expect(await hasAnyUser(t.db)).toBe(true);
    expect((await signIn('admin@example.test', NEW)).body.data.user.role.key).toBe('admin');
    await expect(createAdmin(deps(), { email: 'admin@example.test', name: 'Autre', password: NEW })).rejects.toThrow(/existe/);
    await expect(createAdmin(deps(), { email: 'b@example.test', name: 'B', password: 'court' })).rejects.toThrow(/too short/);
  });
  it('lève un verrou et déconnecte tout le monde', async () => {
    const user = await createUser(t, api, { user: { lockedUntil: new Date(START.getTime() + 60_000), failedLoginCount: 5 } });
    await unlockUser(deps(), user.email);
    const open = await login(api, user.email);
    expect(await revokeAllSessions(deps())).toBe(1);
    const [row] = await t.db.select().from(sessions).where(eq(sessions.id, open.sessionId));
    expect(row?.revokedReason).toBe('admin_revoked');
    const [account] = await t.db.select().from(users).where(eq(users.id, user.id));
    expect(account?.failedLoginCount).toBe(0);
  });
});
