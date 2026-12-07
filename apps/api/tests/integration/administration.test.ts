import { ERROR_CODES } from '@fjkm/contracts';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditLog, roles, sessions, users } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { newId } from '../../src/lib/ids.js';
import { ORIGIN, PASSWORD, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig(), newId);
  api = apiServer(t);
});
afterAll(async () => t?.stop());

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
async function actor(role: string) {
  const user = await createUser(t, api, { role });
  const session = await login(api, user.email);
  const call = (method: Method, path: string, body?: object) => {
    const req = request(api.app)[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf);
    return body ? req.send(body) : req;
  };
  return { ...user, session, call };
}
const roleId = async (key: string) => (await t.db.select().from(roles).where(eq(roles.key, key)))[0]?.id ?? '';
const userRow = async (id: string) => (await t.db.select().from(users).where(eq(users.id, id)))[0];
const alive = async (access: string) => (await api.get('/auth/me').set('Cookie', access)).status === 200;
const version = (n: number) => `"${n}"`;

describe('utilisateurs', () => {
  it('invite une nouvelle personne et lui permet d’activer son compte', async () => {
    const admin = await actor('admin');
    const res = await admin.call('post', '/users', { name: 'Hery', email: 'Hery@Example.test', roleId: await roleId('editor'), uiLocale: 'fr' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ email: 'hery@example.test', invitationPending: true, version: 1, role: { key: 'editor' } });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|token/i);
    await vi.waitFor(() => expect(api.mailer.sent).toHaveLength(1));
    expect(api.mailer.sent[0]?.subject).toMatch(/Invitation/);
    const token = /token=([\w-]+)/.exec(api.mailer.sent[0]?.text ?? '')?.[1] ?? '';
    expect((await api.post('/auth/invitations/accept', { token, password: PASSWORD })).status).toBe(204);
    await expect(login(api, 'hery@example.test')).resolves.toBeDefined();
  });
  it('refuse un e-mail déjà pris, quelle que soit la casse, et un rôle inconnu', async () => {
    const admin = await actor('admin');
    const duplicate = await admin.call('post', '/users', { name: 'X', email: admin.email.toUpperCase(), roleId: await roleId('viewer') });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('CONFLICT_UNIQUE');
    const unknown = await admin.call('post', '/users', { name: 'X', email: 'x@example.test', roleId: newId() });
    expect(unknown.body.errors[0]).toMatchObject({ field: 'roleId' });
  });
  it('liste avec recherche sans accents, filtres, tri et pagination', async () => {
    const admin = await actor('admin');
    await createUser(t, api, { user: { name: 'Rakótomanga' } });
    await createUser(t, api, { user: { name: 'Zo', status: 'disabled' } });
    const search = await admin.call('get', '/users?q=rakotomanga');
    expect(search.body.data.map((u: { name: string }) => u.name)).toEqual(['Rakótomanga']);
    expect((await admin.call('get', '/users?status=disabled')).body.meta.total).toBe(1);
    expect((await admin.call('get', `/users?filter[role]=${admin.roleId}`)).body.meta.total).toBe(1);
    const page = await admin.call('get', '/users?pageSize=2&page=2&sort=name');
    expect(page.body.meta).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    expect((await admin.call('get', '/users?sort=passwordHash')).status).toBe(400);
    expect((await admin.call('get', '/users?q=%25')).body.meta.total).toBe(0);
  });
  it('exige la version et refuse une version périmée', async () => {
    const admin = await actor('admin');
    const target = await createUser(t, api);
    expect((await admin.call('patch', `/users/${target.id}`, { name: 'A' })).status).toBe(428);
    const ok = await admin.call('patch', `/users/${target.id}`, { name: 'A' }).set('If-Match', version(1));
    expect(ok.status).toBe(200);
    expect(ok.headers.etag).toBe(version(2));
    const stale = await admin.call('patch', `/users/${target.id}`, { name: 'B' }).set('If-Match', version(1));
    expect(stale.status).toBe(412);
    expect(stale.body.code).toBe('CONFLICT_VERSION');
  });
  it.each([
    ['changement de rôle', async () => ({ roleId: await roleId('editor') })],
    ['désactivation', async () => ({ status: 'disabled' })],
  ])('coupe les sessions après un %s', async (_label, patch) => {
    const admin = await actor('admin');
    const target = await actor('viewer');
    await admin.call('patch', `/users/${target.id}`, await patch()).set('If-Match', version(1)).expect(200);
    expect(await alive(target.session.access)).toBe(false);
  });
  it('supprime en douceur, coupe les sessions et restaure', async () => {
    const admin = await actor('admin');
    const target = await actor('viewer');
    expect((await admin.call('delete', `/users/${target.id}`).set('If-Match', version(1))).status).toBe(204);
    expect(await alive(target.session.access)).toBe(false);
    expect((await admin.call('get', `/users/${target.id}`)).status).toBe(404);
    expect((await admin.call('post', `/users/${target.id}/restore`)).status).toBe(200);
    expect((await userRow(target.id))?.deletedAt).toBeNull();
  });
  it('déconnecte une personne partout sur demande', async () => {
    const admin = await actor('admin');
    const target = await actor('viewer');
    expect((await admin.call('post', `/users/${target.id}/revoke-sessions`)).status).toBe(204);
    const [row] = await t.db.select().from(sessions).where(eq(sessions.id, target.session.sessionId));
    expect(row?.revokedReason).toBe('admin_revoked');
  });
  it('protège le dernier administrateur et son propre compte', async () => {
    const admin = await actor('admin');
    await createUser(t, api, { role: 'admin', user: { passwordHash: null } });
    for (const patch of [{ status: 'disabled' }, { roleId: await roleId('viewer') }]) {
      const res = await admin.call('patch', `/users/${admin.id}`, patch).set('If-Match', version(1));
      expect(res.body.code).toBe('LAST_ADMIN_PROTECTED');
    }
    const self = await admin.call('delete', `/users/${admin.id}`).set('If-Match', version(1));
    expect(self.body.code).toBe('SELF_DELETE_FORBIDDEN');
  });
  it('laisse exactement une de deux désactivations croisées réussir', async () => {
    const a = await actor('admin');
    const b = await actor('admin');
    const disable = (by: typeof a, target: typeof a) => by.call('patch', `/users/${target.id}`, { status: 'disabled' }).set('If-Match', version(1));
    const results = await Promise.all([disable(a, b), disable(b, a)]);
    expect(results.filter((res) => res.status === 200)).toHaveLength(1);
    const active = await t.db.select().from(users).where(and(eq(users.status, 'active'), eq(users.roleId, a.roleId)));
    expect(active).toHaveLength(1);
  });
  it('trace chaque écriture sans secret', async () => {
    const admin = await actor('admin');
    const target = await createUser(t, api);
    await admin.call('patch', `/users/${target.id}`, { name: 'Vao' }).set('If-Match', version(1)).expect(200);
    const [row] = await t.db.select().from(auditLog).where(eq(auditLog.entityId, target.id));
    expect(row).toMatchObject({ userId: admin.id, action: 'update', entity: 'users', changes: { name: ['Rasoa', 'Vao'] } });
    expect(row?.requestId).toHaveLength(26);
  });
});

describe('rôles', () => {
  const manager = async () => {
    const admin = await actor('admin');
    const created = await admin.call('post', '/roles', { name: 'Mpitantana' });
    const id = String(created.body.data.id);
    await admin.call('put', `/roles/${id}/permissions`, { permissions: { mpampiasa: { create: true, edit: true, delete: true }, olona: { view: true } } }).expect(200);
    const person = await actor(created.body.data.key);
    return { admin, person, id };
  };

  it('crée, copie, renomme et supprime un rôle libre', async () => {
    const admin = await actor('admin');
    const copy = await admin.call('post', '/roles', { name: 'Mpanampy', copyFromRoleId: await roleId('viewer') });
    expect(copy.status).toBe(201);
    expect(copy.body.data).toMatchObject({ name: 'Mpanampy', isLocked: false, userCount: 0, permissions: { olona: { view: true, edit: false } } });
    expect((await admin.call('post', '/roles', { name: 'Mpanampy' })).body.code).toBe('CONFLICT_UNIQUE');
    expect((await admin.call('patch', `/roles/${copy.body.data.id}`, { name: 'Vaovao' })).body.data.name).toBe('Vaovao');
    expect((await admin.call('delete', `/roles/${copy.body.data.id}`)).status).toBe(204);
  });
  it('normalise la matrice et l’applique à la requête suivante', async () => {
    const { admin, person, id } = await manager();
    expect((await person.call('get', '/roles')).status).toBe(200);
    const res = await admin.call('put', `/roles/${id}/permissions`, { permissions: { olona: { edit: true } } });
    expect(res.body.data.permissions.olona).toMatchObject({ view: true, edit: true });
    expect((await person.call('get', '/roles')).status).toBe(403);
    const unknown = await admin.call('put', `/roles/${id}/permissions`, { permissions: { dashboard: { edit: true } } });
    expect(unknown.status).toBe(422);
  });
  it('protège le rôle admin et un rôle utilisé', async () => {
    const { admin, id } = await manager();
    const adminRole = await roleId('admin');
    expect((await admin.call('put', `/roles/${adminRole}/permissions`, { permissions: {} })).body.code).toBe('ROLE_LOCKED');
    expect((await admin.call('patch', `/roles/${adminRole}`, { name: 'X' })).body.code).toBe('ROLE_LOCKED');
    expect((await admin.call('delete', `/roles/${adminRole}`)).body.code).toBe('ROLE_LOCKED');
    expect((await admin.call('delete', `/roles/${id}`)).body.code).toBe('ROLE_IN_USE');
  });
  it('empêche un gestionnaire d’élever ses droits ou ceux d’autrui', async () => {
    const { admin, person, id } = await manager();
    const adminRole = await roleId('admin');
    const target = await createUser(t, api);
    const attempts = [
      person.call('patch', `/users/${person.id}`, { roleId: adminRole }).set('If-Match', version(1)),
      person.call('post', '/users', { name: 'X', email: 'x@example.test', roleId: adminRole }),
      person.call('patch', `/users/${admin.id}`, { name: 'X' }).set('If-Match', version(1)),
      person.call('delete', `/users/${admin.id}`).set('If-Match', version(1)),
      person.call('post', `/users/${admin.id}/revoke-sessions`),
      person.call('patch', `/users/${target.id}`, { roleId: await roleId('editor') }).set('If-Match', version(1)),
      person.call('put', `/roles/${id}/permissions`, { permissions: { logs: { view: true } } }),
      person.call('put', `/roles/${await roleId('editor')}/permissions`, { permissions: {} }),
      person.call('post', '/roles', { name: 'Y', copyFromRoleId: adminRole }),
    ];
    for (const attempt of attempts) {
      const res = await attempt;
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    }
  });
  it('donne le catalogue des modules et actions', async () => {
    const admin = await actor('admin');
    const res = await admin.call('get', '/permissions/catalog');
    expect(res.body.data).toContainEqual({ id: 'fiteny', actions: ['view', 'edit'] });
    expect(res.body.data).toHaveLength(12);
  });
});

describe('autorisation de chaque route', () => {
  it.each(['admin', 'editor', 'translator', 'viewer'])('%s : 403 si et seulement si le droit manque', async (role) => {
    const who = await actor(role);
    const matrix = (await who.call('get', '/auth/me')).body.data.permissions;
    // Les routes « un module parmi plusieurs » (photos) ont leurs propres tests : le droit dépend du propriétaire.
    const guarded = api.definitions.flatMap((d) => (typeof d.access === 'object' && 'module' in d.access ? [{ ...d, access: d.access }] : []));
    expect(guarded.length).toBeGreaterThan(10);
    for (const def of guarded) {
      const res = await who.call(def.method, def.path.replace(':id', newId()), def.method === 'get' ? undefined : {});
      const allowed = matrix[def.access.module]?.[def.access.action] === true;
      expect({ route: `${def.method} ${def.path}`, forbidden: res.status === ERROR_CODES.FORBIDDEN }).toEqual({ route: `${def.method} ${def.path}`, forbidden: !allowed });
    }
  });
});
