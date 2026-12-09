import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../../src/lib/ids.js';
import { createLogger } from '../../src/lib/logger.js';
import { createPermissionCache } from '../../src/middleware/authorize.js';
import { entriesDef } from '../../src/modules/content/resources/timelines.js';
import { createResourceService } from '../../src/modules/content/service.js';
import { ORIGIN, START, apiServer, login, type ApiServer } from '../helpers/api.js';
import { actorWith, freshApi, type ContentActor } from '../helpers/content.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let admin: ContentActor;
let folder: string;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await freshApi(t);
  folder = mkdtempSync(join(tmpdir(), 'fjkm-integrity-'));
  api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
  admin = await actorWith(t, api, 'admin');
});
afterEach(async () => {
  await t.query('ALTER TABLE media DROP CONSTRAINT IF EXISTS ck_media_test').catch(() => undefined);
  rmSync(folder, { recursive: true, force: true });
});
afterAll(async () => t?.stop());

const count = async (sql: string, params: unknown[] = []) => Number((await t.query(sql, params))[0]?.total);
const mine = () => count("SELECT COUNT(*) AS total FROM audit_log WHERE action = 'create'");

describe('versions concurrentes', () => {
  it('laisse un seul des six PATCH simultanés de même version réussir', async () => {
    const group = await rows(t).group();
    const { id } = (await admin.call('post', '/persons', { name: 'Rakoto', groupId: group })).body.data;
    const results = await Promise.all(['a', 'b', 'c', 'd', 'e', 'f'].map((note) => admin.call('patch', `/persons/${id}`, { note }, 1)));
    expect(results.map((res) => res.status).sort()).toEqual([200, 412, 412, 412, 412, 412]);
    expect((await admin.call('get', `/persons/${id}`)).body.data.version).toBe(2);
  });
});

describe('transactions', () => {
  it('annule une création dont l’enregistrement des liens échoue : ni fiche, ni audit', async () => {
    const def = entriesDef('building');
    if (!def.relations) throw new Error('la frise doit porter des liens');
    const broken = { ...def, relations: { ...def.relations, save: async () => { throw new Error('liens en panne'); } } };
    const config = testConfig();
    const service = createResourceService(broken, { config, db: t.db, clock: () => START, ids: newId, logger: createLogger(config, { write: () => {} }), revalidator: { revalidate: async () => {} }, permissions: createPermissionCache(t.db) });
    const person = await rows(t).person();
    await expect(service.create({ userId: admin.id, sessionId: '999999', roleId: admin.roleId }, { label: '1900', text: 'Tantara', personIds: [person], facts: [] }, { ip: '127.0.0.1', requestId: newId() })).rejects.toThrow('liens en panne');
    expect(await count('SELECT COUNT(*) AS total FROM timeline_entries')).toBe(0);
    expect(await mine()).toBe(0);
  });
  it('nettoie les fichiers et ne laisse aucune ligne quand l’enregistrement d’une photo échoue', async () => {
    const person = await rows(t).person();
    // La base refuse toute photo de plus de 10 pixels de large : l'envoi réussit jusqu'au dernier moment.
    await t.query('ALTER TABLE media ADD CONSTRAINT ck_media_test CHECK (width < 10)');
    const png = await sharp({ create: { width: 200, height: 100, channels: 3, background: { r: 90, g: 60, b: 30 } } }).png().toBuffer();
    const session = await login(api, String((await t.query('SELECT email FROM users LIMIT 1'))[0]?.email));
    const res = await request(api.app).post('/api/v1/media').set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf).field('ownerType', 'person').field('ownerId', person).attach('file', png, { filename: 's.png', contentType: 'image/png' });
    expect(res.status).toBe(500);
    expect(await count('SELECT COUNT(*) AS total FROM media')).toBe(0);
    expect(readdirSync(folder)).toEqual([]);
  });
});

describe('suppression logique', () => {
  it('cache un élément supprimé partout, le garde restaurable et conserve l’audit', async () => {
    const group = await rows(t).group();
    const person = (await admin.call('post', '/persons', { name: 'Rakótomanga', groupId: group })).body.data;
    const [timeline] = await t.query("SELECT id FROM timelines WHERE `key` = 'building'");
    const entry = await rows(t).insert('timeline_entries', { timeline_id: timeline?.id, label: '1900', body: 'Tantara' });
    await t.query('INSERT INTO timeline_entry_persons SET ?', [{ entry_id: entry, person_id: person.id }]);
    expect((await admin.call('delete', `/persons/${person.id}`, undefined, 1)).status).toBe(204);
    expect((await admin.call('get', '/persons')).body.meta.total).toBe(0);
    expect((await admin.call('get', '/persons?q=rakotomanga')).body.meta.total).toBe(0);
    expect((await admin.call('get', `/persons/${person.id}`)).status).toBe(404);
    expect((await admin.call('get', `/timelines/building/entries/${entry}`)).body.data.personIds).toEqual([]);
    expect((await admin.call('get', '/persons?deleted=true')).body.meta.total).toBe(1);
    expect((await admin.call('post', `/persons/${person.id}/restore`)).status).toBe(200);
    expect((await admin.call('get', `/timelines/building/entries/${entry}`)).body.data.personIds).toEqual([person.id]);
    const actions = (await t.query("SELECT action FROM audit_log WHERE entity = 'persons' AND entity_id = ? ORDER BY ts, id", [person.id])).map((row) => row.action);
    expect(actions).toEqual(['create', 'delete', 'restore']);
  });
  it.each([
    ['/persons', 'persons', async () => ({ name: 'A', groupId: await rows(t).group() })],
    ['/pastors', 'pastors', async () => ({ name: 'A' })],
    ['/departments', 'departments', async () => ({ code: 'A', title: 'A' })],
    ['/jubilees', 'jubilees', async () => ({ n: 5, title: 'A' })],
    ['/timelines/building/entries', 'entries', async () => ({ label: '1900', text: 'A' })],
  ])('%s : un élément supprimé quitte la liste et reste dans la corbeille', async (path, _name, body) => {
    const { id } = (await admin.call('post', path, await body())).body.data;
    await admin.call('delete', `${path}/${id}`, undefined, 1).expect(204);
    expect((await admin.call('get', path)).body.meta.total).toBe(0);
    expect((await admin.call('get', `${path}?deleted=true`)).body.meta.total).toBe(1);
  });
});
