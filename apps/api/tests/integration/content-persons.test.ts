import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { newId } from '../../src/lib/ids.js';
import { ORIGIN, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let group: string;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig(), newId);
  api = apiServer(t);
  group = await rows(t).group();
});
afterAll(async () => t?.stop());

type Method = 'get' | 'post' | 'patch' | 'delete';
async function actor(role: string) {
  const user = await createUser(t, api, { role });
  const session = await login(api, user.email);
  const call = (method: Method, path: string, body?: object, ifMatch?: number) => {
    const req = request(api.app)[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf);
    if (ifMatch !== undefined) req.set('If-Match', `"${ifMatch}"`);
    return body ? req.send(body) : req;
  };
  return { ...user, call };
}
const person = (extra: object = {}) => ({ name: 'RAKOTOMANGA I', yearsLabel: '1886 – 1964', groupId: group, ...extra });
const field = (res: request.Response, name: string) => res.body.errors?.find((e: { field: string }) => e.field === name);

describe('olona : création', () => {
  it('crée un brouillon avec version, créateur, étiquette et audit', async () => {
    const admin = await actor('admin');
    const res = await admin.call('post', '/persons', person({ roleLabel: 'Dadabe · maritrano', note: 'Taona 1920 : …' }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      slug: 'rakotomanga-i-1886-1964',
      name: 'RAKOTOMANGA I',
      status: 'draft',
      version: 1,
      publishedAt: null,
      deletedAt: null,
      photos: [],
      createdBy: { id: admin.id, name: 'Rasoa' },
    });
    expect(res.headers.etag).toBe('"1"');
    const [audit] = await t.db.select().from(auditLog).where(eq(auditLog.entityId, res.body.data.id));
    expect(audit).toMatchObject({ entity: 'persons', action: 'create', userId: admin.id });
    expect(audit?.changes).toMatchObject({ name: [null, 'RAKOTOMANGA I'] });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|token/i);
  });
  it('garde un libellé de rôle de 255 caractères, les apostrophes et les accents', async () => {
    const admin = await actor('admin');
    const roleLabel = `Dadabe · ${'é’«»'.repeat(60)}`.slice(0, 255);
    const res = await admin.call('post', '/persons', person({ roleLabel, note: 'Fanjakan’Andrianampoinimerina' }));
    expect(res.status).toBe(201);
    const found = await admin.call('get', `/persons/${res.body.data.id}`);
    expect(found.body.data).toMatchObject({ roleLabel, note: 'Fanjakan’Andrianampoinimerina' });
  });
  it.each([
    ['name', 'x'.repeat(81), 'too_long'],
    ['roleLabel', 'x'.repeat(256), 'too_long'],
    ['yearsLabel', 'x'.repeat(41), 'too_long'],
    ['note', 'x'.repeat(301), 'too_long'],
    ['name', '', 'too_short'],
  ])('refuse %s invalide', async (name, value, code) => {
    const res = await (await actor('admin')).call('post', '/persons', person({ [name]: value }));
    expect(res.status).toBe(422);
    expect(field(res, name)).toMatchObject({ code });
  });
  it('refuse un champ manquant, un champ inconnu et un groupe inconnu', async () => {
    const admin = await actor('admin');
    expect(field(await admin.call('post', '/persons', { groupId: group }), 'name')).toMatchObject({ code: 'required' });
    expect(field(await admin.call('post', '/persons', person({ status: 'published' })), 'status')).toMatchObject({ code: 'unknown_field' });
    expect(field(await admin.call('post', '/persons', person({ groupId: newId() })), 'groupId')).toMatchObject({ code: 'invalid' });
  });
  it('refuse un nom de 10 000 caractères et un corps trop gros sans erreur serveur', async () => {
    const admin = await actor('admin');
    expect((await admin.call('post', '/persons', person({ name: 'x'.repeat(10_000) }))).status).toBe(422);
    expect((await admin.call('post', '/persons', person({ note: 'x'.repeat(2_000_000) }))).status).toBe(413);
  });
  it('refuse un doublon de slug', async () => {
    const admin = await actor('admin');
    await admin.call('post', '/persons', person()).expect(201);
    const second = await admin.call('post', '/persons', person());
    expect([second.status, second.body.code]).toEqual([409, 'CONFLICT_UNIQUE']);
    expect(field(second, 'name')).toBeDefined();
  });
});

describe('olona : liste', () => {
  it('cherche sans accents ni casse, filtre, trie et pagine', async () => {
    const admin = await actor('admin');
    const other = await rows(t).group();
    await admin.call('post', '/persons', person({ name: 'Rakótomanga', yearsLabel: '1900' })).expect(201);
    await admin.call('post', '/persons', person({ name: 'Zafy', groupId: other })).expect(201);
    await admin.call('post', '/persons', person({ name: 'Bao', groupId: other })).expect(201);
    const names = (res: request.Response) => res.body.data.map((p: { name: string }) => p.name);
    expect(names(await admin.call('get', '/persons?q=rakotomanga'))).toEqual(['Rakótomanga']);
    expect(names(await admin.call('get', `/persons?filter[group]=${other}&sort=name`))).toEqual(['Bao', 'Zafy']);
    expect(names(await admin.call('get', '/persons?sort=-name'))).toEqual(['Zafy', 'Rakótomanga', 'Bao']);
    const page = await admin.call('get', '/persons?pageSize=2&page=2&sort=name');
    expect(page.body.meta).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    expect((await admin.call('get', '/persons?status=published')).body.meta.total).toBe(0);
    expect((await admin.call('get', '/persons?q=%25')).body.meta.total).toBe(0);
  });
  it('refuse un tri hors liste, un paramètre inconnu et le groupe de personnes', async () => {
    const admin = await actor('admin');
    expect((await admin.call('get', '/persons?sort=passwordHash')).status).toBe(400);
    expect((await admin.call('get', '/persons?foo=1')).status).toBe(422);
    const groups = await admin.call('get', '/groups');
    expect(groups.status).toBe(200);
    expect(groups.body.data.map((g: { id: string }) => g.id)).toContain(group);
    expect(Object.keys(groups.body.data[0]).sort()).toEqual(['id', 'slug', 'title']);
  });
});

describe('olona : modification et concurrence', () => {
  it('exige la version, refuse une version périmée et ignore une modification vide', async () => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    expect((await admin.call('patch', `/persons/${id}`, { note: 'A' })).status).toBe(428);
    const ok = await admin.call('patch', `/persons/${id}`, { note: 'A' }, 1);
    expect([ok.status, ok.headers.etag, ok.body.data.version, ok.body.data.slug]).toEqual([200, '"2"', 2, 'rakotomanga-i-1886-1964']);
    const stale = await admin.call('patch', `/persons/${id}`, { note: 'B' }, 1);
    expect([stale.status, stale.body.code]).toEqual([412, 'CONFLICT_VERSION']);
    const same = await admin.call('patch', `/persons/${id}`, { note: 'A' }, 2);
    expect([same.status, same.body.data.version]).toEqual([200, 2]);
    const cleared = await admin.call('patch', `/persons/${id}`, { note: null }, 2);
    expect(cleared.body.data.note).toBeNull();
    const [audit] = await t.db.select().from(auditLog).where(eq(auditLog.action, 'update'));
    expect(audit?.changes).toEqual({ note: [null, 'A'] });
  });
  it('laisse exactement une de deux modifications simultanées de même version réussir', async () => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    const results = await Promise.all(['A', 'B'].map((note) => admin.call('patch', `/persons/${id}`, { note }, 1)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 412]);
  });
});

describe('olona : suppression et restauration', () => {
  it('supprime en douceur, liste la corbeille, restaure', async () => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    expect((await admin.call('delete', `/persons/${id}`)).status).toBe(428);
    expect((await admin.call('delete', `/persons/${id}`, undefined, 1)).status).toBe(204);
    expect((await admin.call('get', '/persons')).body.meta.total).toBe(0);
    expect((await admin.call('get', `/persons/${id}`)).status).toBe(404);
    const trash = await admin.call('get', '/persons?deleted=true');
    expect(trash.body.data[0]).toMatchObject({ id, status: 'draft' });
    expect(trash.body.data[0].deletedAt).not.toBeNull();
    expect((await admin.call('post', `/persons/${id}/restore`)).status).toBe(200);
    expect((await admin.call('get', '/persons')).body.meta.total).toBe(1);
    expect((await admin.call('post', `/persons/${id}/restore`)).status).toBe(404);
  });
  it('libère le slug à la suppression et refuse de restaurer s’il est repris', async () => {
    const admin = await actor('admin');
    const first = (await admin.call('post', '/persons', person())).body.data;
    await admin.call('delete', `/persons/${first.id}`, undefined, 1).expect(204);
    await admin.call('post', '/persons', person()).expect(201);
    const restored = await admin.call('post', `/persons/${first.id}/restore`);
    expect([restored.status, restored.body.code]).toEqual([409, 'CONFLICT_UNIQUE']);
    expect((await admin.call('get', '/persons?deleted=true')).body.meta.total).toBe(1);
  });
});

describe('olona : publication et revalidation', () => {
  it('publie, dépublie et prévient la landing seulement quand le public est concerné', async () => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    await admin.call('patch', `/persons/${id}`, { note: 'brouillon' }, 1).expect(200);
    expect(api.revalidations.calls).toEqual([]);
    const published = await admin.call('post', `/persons/${id}/publish`);
    expect([published.status, published.body.data.status]).toEqual([200, 'published']);
    expect(published.body.data.publishedAt).not.toBeNull();
    expect(api.revalidations.calls).toEqual([['persons']]);
    await admin.call('patch', `/persons/${id}`, { note: 'public' }, published.body.data.version).expect(200);
    expect(api.revalidations.calls).toHaveLength(2);
    expect((await admin.call('post', `/persons/${id}/unpublish`)).body.data).toMatchObject({ status: 'draft', publishedAt: null });
    expect(api.revalidations.calls).toHaveLength(3);
    await admin.call('post', `/persons/${id}/publish`).expect(200);
    const current = (await admin.call('get', `/persons/${id}`)).body.data;
    await admin.call('delete', `/persons/${id}`, undefined, current.version).expect(204);
    expect(api.revalidations.calls).toHaveLength(5);
  });
  it.each(['fail', 'hang'] as const)('la publication réussit vite quand la revalidation %s', async (mode) => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    api.revalidations.mode = mode;
    const started = Date.now();
    const res = await admin.call('post', `/persons/${id}/publish`);
    expect([res.status, res.body.data.status]).toEqual([200, 'published']);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe('olona : corbeille', () => {
  it('réserve la corbeille à ceux qui peuvent supprimer', async () => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    await admin.call('delete', `/persons/${id}`, undefined, 1).expect(204);
    expect((await admin.call('get', '/persons?deleted=true')).body.meta.total).toBe(1);
    for (const role of ['viewer', 'translator', 'editor']) {
      const who = await actor(role);
      const res = await who.call('get', '/persons?deleted=true');
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
      expect((await who.call('get', '/persons?deleted=false')).status).toBe(200);
    }
  });
});

describe('olona : droits', () => {
  it('lecteur et traducteur lisent seulement ; l’éditeur écrit et publie sans supprimer', async () => {
    const admin = await actor('admin');
    const { id } = (await admin.call('post', '/persons', person())).body.data;
    for (const role of ['viewer', 'translator']) {
      const who = await actor(role);
      expect((await who.call('get', '/persons')).status).toBe(200);
      expect((await who.call('get', `/persons/${id}`)).status).toBe(200);
      for (const res of [await who.call('post', '/persons', person({ name: 'X' })), await who.call('patch', `/persons/${id}`, { note: 'x' }, 1), await who.call('post', `/persons/${id}/publish`)]) {
        expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
      }
    }
    const editor = await actor('editor');
    const mine = (await editor.call('post', '/persons', person({ name: 'Zo' }))).body.data;
    expect((await editor.call('patch', `/persons/${mine.id}`, { note: 'x' }, 1)).status).toBe(200);
    expect((await editor.call('post', `/persons/${mine.id}/publish`)).status).toBe(200);
    expect((await editor.call('delete', `/persons/${mine.id}`, undefined, 3)).body.code).toBe('FORBIDDEN');
  });
});
