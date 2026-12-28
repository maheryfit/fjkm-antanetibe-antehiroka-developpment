import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { ORIGIN, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let folder: string;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  folder = mkdtempSync(join(tmpdir(), 'fjkm-photos-'));
  api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));
afterAll(async () => t?.stop());

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
async function actor(role: string) {
  const user = await createUser(t, api, { role });
  const session = await login(api, user.email);
  const call = (method: Method, path: string, body?: object) => {
    const req = request(api.app)[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf);
    return body ? req.send(body) : req;
  };
  const upload = async (ownerType: string, ownerId: string, alt?: string) => {
    const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 90, g: 60, b: 30 } } }).png().toBuffer();
    const req = request(api.app).post('/api/v1/media').set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf);
    req.field('ownerType', ownerType).field('ownerId', ownerId);
    if (alt) req.field('alt', alt);
    const res = await req.attach('file', png, { filename: 'sary.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    return res.body.data as { id: string; url: string };
  };
  return { ...user, call, upload };
}
const files = () => readdirSync(folder).sort();
const photoIds = async (admin: Awaited<ReturnType<typeof actor>>, path: string) =>
  ((await admin.call('get', path)).body.data.photos as { id: string }[]).map((p) => p.id);

/** Nom des fichiers d'une photo : aléatoire, sans rapport avec son numéro. */
const fileOf = (photo: { url: string }) => photo.url.split('/').at(-1)?.replace('.webp', '') ?? '';

describe('photos dans les fiches', () => {
  it('accompagnent le détail et la liste, dans l’ordre', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person();
    const a = await admin.upload('person', person, 'Première');
    const b = await admin.upload('person', person);
    const detail = await admin.call('get', `/persons/${person}`);
    expect(detail.body.data.photos.map((p: { id: string; alt: string | null }) => [p.id, p.alt])).toEqual([[a.id, 'Première'], [b.id, null]]);
    expect(detail.body.data.photos[0]).toMatchObject({ url: a.url, width: 800, height: 600, sortOrder: 0 });
    const list = await admin.call('get', '/persons');
    expect(list.body.data[0].photos).toHaveLength(2);
  });
  it('s’appliquent à chaque type de fiche, pasteurs compris', async () => {
    const admin = await actor('admin');
    const pastor = (await admin.call('post', '/pastors', { name: 'Rainizafimanana' })).body.data;
    const musician = (await admin.call('post', '/musicians', { name: 'RABARY André' })).body.data;
    const department = (await admin.call('post', '/departments', { code: 'SA', title: 'Sekoly Alahady' })).body.data;
    const jubilee = (await admin.call('post', '/jubilees', { n: 100, title: 'Jobily 100' })).body.data;
    for (const [type, id, path] of [['pastor', pastor.id, '/pastors'], ['musician', musician.id, '/musicians'], ['department', department.id, '/departments'], ['jubilee', jubilee.id, '/jubilees']] as const) {
      const photo = await admin.upload(type, id);
      expect(await photoIds(admin, `${path}/${id}`)).toEqual([photo.id]);
    }
  });
});

describe('légende, ordre et suppression', () => {
  it('modifie la légende et le texte alternatif avec audit', async () => {
    const admin = await actor('admin');
    const photo = await admin.upload('person', await rows(t).person());
    const res = await admin.call('patch', `/media/${photo.id}`, { alt: ' Rakoto ', caption: 'Taona 1920' });
    expect(res.body.data).toMatchObject({ id: photo.id, alt: 'Rakoto', caption: 'Taona 1920' });
    const cleared = await admin.call('patch', `/media/${photo.id}`, { caption: null });
    expect(cleared.body.data.caption).toBeNull();
    expect((await admin.call('patch', `/media/${photo.id}`, {})).status).toBe(422);
    expect((await admin.call('patch', `/media/${photo.id}`, { alt: 'x'.repeat(201) })).status).toBe(422);
    expect((await admin.call('patch', '/media/999999', { alt: 'x' })).status).toBe(404);
    const [audit] = await t.db.select().from(auditLog).where(eq(auditLog.action, 'update'));
    expect(audit).toMatchObject({ entity: 'media', entityId: photo.id });
  });
  it('range les photos dans l’ordre demandé et refuse une liste qui n’est pas exacte', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person();
    const [a, b, c] = [await admin.upload('person', person), await admin.upload('person', person), await admin.upload('person', person)];
    const other = await admin.upload('person', await rows(t).person());
    const res = await admin.call('put', '/media/order', { ownerType: 'person', ownerId: person, mediaIds: [c.id, a.id, b.id] });
    expect(res.body.data.map((p: { id: string; sortOrder: number }) => [p.id, p.sortOrder])).toEqual([[c.id, 0], [a.id, 1], [b.id, 2]]);
    expect(await photoIds(admin, `/persons/${person}`)).toEqual([c.id, a.id, b.id]);
    for (const mediaIds of [[a.id, b.id], [a.id, b.id, c.id, other.id], [a.id, a.id, b.id], [a.id, b.id, other.id]]) {
      const bad = await admin.call('put', '/media/order', { ownerType: 'person', ownerId: person, mediaIds });
      expect(bad.status).toBe(422);
    }
    expect(await photoIds(admin, `/persons/${person}`)).toEqual([c.id, a.id, b.id]);
  });
  it('supprime la ligne et tous les fichiers de la photo, pas ceux des autres', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person();
    const keep = await admin.upload('person', person);
    const gone = await admin.upload('person', person);
    expect(files().filter((name) => name.startsWith(fileOf(gone)))).toHaveLength(2);
    expect((await admin.call('delete', `/media/${gone.id}`)).status).toBe(204);
    expect(files().filter((name) => name.startsWith(fileOf(gone)))).toEqual([]);
    expect(files().filter((name) => name.startsWith(fileOf(keep)))).toHaveLength(2);
    expect(await t.query('SELECT id FROM media WHERE id = ?', [gone.id])).toHaveLength(0);
    expect((await admin.call('delete', `/media/${gone.id}`)).status).toBe(404);
  });
  it('suit le module de la fiche : un éditeur ne touche pas aux photos sans le droit, un lecteur à aucune', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person();
    const photo = await admin.upload('person', person);
    const viewer = await actor('viewer');
    for (const res of [await viewer.call('patch', `/media/${photo.id}`, { alt: 'x' }), await viewer.call('delete', `/media/${photo.id}`), await viewer.call('put', '/media/order', { ownerType: 'person', ownerId: person, mediaIds: [photo.id] })]) {
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    }
    const role = (await admin.call('post', '/roles', { name: 'Pastors' })).body.data;
    await admin.call('put', `/roles/${role.id}/permissions`, { permissions: { mpitandrina: { edit: true } } }).expect(200);
    const pastorsOnly = await actor(role.key);
    expect((await pastorsOnly.call('patch', `/media/${photo.id}`, { alt: 'x' })).body.code).toBe('FORBIDDEN');
    const editor = await actor('editor');
    expect((await editor.call('patch', `/media/${photo.id}`, { alt: 'x' })).status).toBe(200);
    expect(files()).toHaveLength(2);
  });
});

describe('la landing est prévenue', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

  it('à chaque changement de photo d’une fiche publiée : ajout, légende, ordre, suppression', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person({ status: 'published' });
    api.revalidations.calls.length = 0;
    const first = await admin.upload('person', person);
    const second = await admin.upload('person', person);
    expect((await admin.call('patch', `/media/${first.id}`, { caption: 'Taona 1920' })).status).toBe(200);
    expect((await admin.call('put', '/media/order', { ownerType: 'person', ownerId: person, mediaIds: [second.id, first.id] })).status).toBe(200);
    expect((await admin.call('delete', `/media/${first.id}`)).status).toBe(204);
    await settle();
    expect(api.revalidations.calls).toEqual(Array.from({ length: 5 }, () => ['persons']));
  });
  it('avec les étiquettes des deux frises pour la photo d’une entrée', async () => {
    const admin = await actor('admin');
    const timeline = (await t.query("SELECT id FROM timelines WHERE `key` = 'building'"))[0]?.id;
    const entry = await rows(t).insert('timeline_entries', { timeline_id: timeline, label: '1900', body: 'Tantara', status: 'published' });
    api.revalidations.calls.length = 0;
    await admin.upload('timeline_entry', entry);
    await settle();
    expect(api.revalidations.calls).toEqual([['timeline:town-church', 'timeline:building']]);
  });
  it('pas pour les photos d’un brouillon, invisibles sur le site', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person();
    api.revalidations.calls.length = 0;
    const photo = await admin.upload('person', person);
    expect((await admin.call('delete', `/media/${photo.id}`)).status).toBe(204);
    await settle();
    expect(api.revalidations.calls).toEqual([]);
  });
  it('sans bloquer quand la landing ne répond pas', async () => {
    const admin = await actor('admin');
    const person = await rows(t).person({ status: 'published' });
    api.revalidations.mode = 'fail';
    await expect(admin.upload('person', person)).resolves.toMatchObject({ id: expect.any(String) });
  });
});
