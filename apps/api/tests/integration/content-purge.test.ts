import { mkdtempSync, readdirSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { newId } from '../../src/lib/ids.js';
import { purgeDeleted } from '../../src/modules/content/purge.js';
import { ORIGIN, START, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

const DAY = 86_400_000;
let t: TestDb;
let api: ApiServer;
let folder: string;
let admin: Awaited<ReturnType<typeof signedAdmin>>;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig(), newId);
  folder = mkdtempSync(join(tmpdir(), 'fjkm-purge-'));
  api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
  admin = await signedAdmin();
});
afterEach(async () => {
  await t.query('DROP TABLE IF EXISTS purge_blocker');
  rmSync(folder, { recursive: true, force: true });
});
afterAll(async () => t?.stop());

async function signedAdmin() {
  const user = await createUser(t, api, { role: 'admin' });
  const session = await login(api, user.email);
  const call = (method: 'delete' | 'post', path: string, ifMatch?: number) => {
    const req = request(api.app)[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf);
    return ifMatch === undefined ? req : req.set('If-Match', `"${ifMatch}"`);
  };
  const upload = async (ownerType: string, ownerId: string) => {
    const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 90, g: 60, b: 30 } } }).png().toBuffer();
    const res = await request(api.app).post('/api/v1/media').set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf).field('ownerType', ownerType).field('ownerId', ownerId).attach('file', png, { filename: 's.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    return res.body.data.id as string;
  };
  return { call, upload };
}
const purge = (days: number, after: number) =>
  purgeDeleted({ config: api.config, db: t.db, ids: newId, clock: () => new Date(START.getTime() + after * DAY) }, days);
const files = () => readdirSync(folder);

describe('purge des contenus supprimés', () => {
  it('supprime au-delà du délai, avec photos, fichiers, liens et audit conservé', async () => {
    const person = await rows(t).person();
    const photo = await admin.upload('person', person);
    const group = (await t.query('SELECT id FROM timelines WHERE `key` = ?', ['town-church']))[0]?.id;
    const entry = await rows(t).insert('timeline_entries', { timeline_id: group, label: '1900', body: 'Tantara' });
    await t.query('INSERT INTO timeline_entry_persons SET ?', [{ entry_id: entry, person_id: person }]);
    await t.query('UPDATE persons SET deleted_at = ? WHERE id = ?', [START, person]);
    expect(files()).toHaveLength(2);
    const result = await purge(30, 31);
    expect(result).toEqual({ rows: 1, files: 2 });
    expect(await t.query('SELECT id FROM persons WHERE id = ?', [person])).toHaveLength(0);
    expect(await t.query('SELECT id FROM media WHERE id = ?', [photo])).toHaveLength(0);
    expect(await t.query('SELECT entry_id FROM timeline_entry_persons WHERE person_id = ?', [person])).toHaveLength(0);
    expect(files()).toEqual([]);
    expect(await t.query('SELECT id FROM timeline_entries WHERE id = ?', [entry])).toHaveLength(1);
    expect(await t.query("SELECT id FROM audit_log WHERE action = 'purge' AND entity = 'persons'")).toHaveLength(1);
  });
  it('garde ce qui est supprimé depuis moins longtemps ou pas du tout, et ce qui a des photos', async () => {
    const recent = await rows(t).person();
    const live = await rows(t).person();
    await admin.upload('person', recent);
    await admin.upload('person', live);
    await t.query('UPDATE persons SET deleted_at = ? WHERE id = ?', [new Date(START.getTime() + 2 * DAY), recent]);
    expect(await purge(30, 31)).toEqual({ rows: 0, files: 0 });
    expect(await t.query('SELECT id FROM persons')).toHaveLength(2);
    expect(await t.query('SELECT id FROM media')).toHaveLength(2);
    expect(files()).toHaveLength(4);
  });
  it('ne s’arrête pas à un fichier déjà absent', async () => {
    const person = await rows(t).person();
    await admin.upload('person', person);
    await t.query('UPDATE persons SET deleted_at = ? WHERE id = ?', [START, person]);
    unlinkSync(join(folder, files()[0] ?? ''));
    expect((await purge(30, 31)).rows).toBe(1);
    expect(files()).toEqual([]);
  });
  it('n’efface rien, ni ligne ni fichier, quand la base refuse la purge', async () => {
    const person = await rows(t).person();
    const photo = await admin.upload('person', person);
    await t.query('UPDATE persons SET deleted_at = ? WHERE id = ?', [START, person]);
    // Une clé étrangère sans cascade : la suppression de la personne échoue, après celle des photos.
    await t.query('CREATE TABLE purge_blocker (person_id CHAR(26) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, CONSTRAINT fk_blocker FOREIGN KEY (person_id) REFERENCES persons (id))');
    await t.query('INSERT INTO purge_blocker SET ?', [{ person_id: person }]);
    await expect(purge(30, 31)).rejects.toThrow();
    expect(await t.query('SELECT id FROM media WHERE id = ?', [photo])).toHaveLength(1);
    expect(await t.query('SELECT id FROM persons WHERE id = ?', [person])).toHaveLength(1);
    expect(files()).toHaveLength(2);
  });
  it('purge aussi les autres ressources', async () => {
    const pastor = await rows(t).insert('pastors', { name: 'Ancien', deleted_at: START });
    const jubilee = await rows(t).insert('jubilees', { n: 7, title: 'Jobily 7', deleted_at: START });
    expect(await purge(30, 40)).toEqual({ rows: 2, files: 0 });
    expect(await t.query('SELECT id FROM pastors WHERE id = ?', [pastor])).toHaveLength(0);
    expect(await t.query('SELECT id FROM jubilees WHERE id = ?', [jubilee])).toHaveLength(0);
  });
});
