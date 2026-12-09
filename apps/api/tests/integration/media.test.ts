import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, roles, timelines } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { ORIGIN, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let folder: string;
const start = (env: Record<string, string> = {}) => (api = apiServer(t, { STORAGE_LOCAL_DIR: folder, ...env }));
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  folder = mkdtempSync(join(tmpdir(), 'fjkm-upload-'));
  start();
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));
afterAll(async () => t?.stop());

const picture = (width = 100, height = 50) => sharp({ create: { width, height, channels: 3, background: { r: 107, g: 74, b: 47 } } });
const png = (width?: number, height?: number) => picture(width, height).png().toBuffer();
const stored = () => readdirSync(folder).sort();
const person = () => rows(t).person();

async function actor(role = 'editor') {
  const user = await createUser(t, api, { role });
  return { ...user, ...(await login(api, user.email)) };
}
type Actor = Awaited<ReturnType<typeof actor>>;

function post(who: Actor | undefined, fields: Record<string, string>) {
  const req = request(api.app).post('/api/v1/media').set('Origin', ORIGIN);
  if (who) req.set('Cookie', who.access).set('X-CSRF-Token', who.csrf);
  for (const [name, value] of Object.entries(fields)) req.field(name, value);
  return req;
}
const upload = (who: Actor | undefined, fields: Record<string, string>, file: Buffer, filename = 'sary.png', contentType = 'image/png') =>
  post(who, fields).attach('file', file, { filename, contentType });
const photoOf = async () => ({ ownerType: 'person', ownerId: await person() });

const fileOf = (url: string) => url.split('/').at(-1)?.replace('.webp', '') ?? '';

describe('envoi d’une photo', () => {
  it('ré-encode en WebP, crée les variantes, sert le fichier et trace l’action', async () => {
    const editor = await actor();
    const owner = await photoOf();
    const res = await upload(editor, { ...owner, alt: ' Rakoto ', caption: 'Taona 1920' }, await png(3000, 1000));
    expect(res.status).toBe(201);
    const { id, url, variants } = res.body.data;
    expect(res.body.data).toMatchObject({ width: 2000, height: 667, alt: 'Rakoto', caption: 'Taona 1920', sortOrder: 0 });
    // Le fichier porte un nom aléatoire : le numéro de la ligne ne permet pas de deviner les photos des brouillons.
    const name = fileOf(url);
    expect(name).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(url).toBe(`${api.config.storage.publicBaseUrl}/${name}.webp`);
    expect(variants.map((v: { width: number }) => v.width)).toEqual([480, 960, 1600]);
    expect(stored()).toEqual([`${name}-1600.webp`, `${name}-480.webp`, `${name}-960.webp`, `${name}.webp`]);
    const served = await request(api.app).get(new URL(variants[0].url).pathname).buffer(true);
    expect(served.status).toBe(200);
    await expect(sharp(served.body as Buffer).metadata()).resolves.toMatchObject({ format: 'webp', width: 480 });
    const [row] = await t.query('SELECT * FROM media WHERE id = ?', [id]);
    expect(row).toMatchObject({ owner_id: Number(owner.ownerId), mime: 'image/webp', storage_key: `${name}.webp`, created_by: Number(editor.id) });
    const [audit] = await t.db.select().from(auditLog).where(and(eq(auditLog.entity, 'media'), eq(auditLog.entityId, id)));
    expect(audit).toMatchObject({ entity: 'media', action: 'create', userId: editor.id });
  });
  it('range les photos à la suite et ne fabrique pas de variante plus grande que l’image', async () => {
    const editor = await actor();
    const owner = await photoOf();
    await upload(editor, owner, await png()).expect(201);
    const second = await upload(editor, owner, await png());
    expect(second.body.data).toMatchObject({ sortOrder: 1, variants: [], alt: null, caption: null });
  });
  it('applique l’orientation puis retire toutes les métadonnées', async () => {
    const photo = await picture(100, 50).withExif({ IFD0: { Copyright: 'exif-prive' } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const res = await upload(await actor(), await photoOf(), photo, 'a.jpg', 'image/jpeg');
    expect(res.body.data).toMatchObject({ width: 50, height: 100 });
    // Lu en mémoire : sous Windows, libvips garderait le fichier ouvert.
    const meta = await sharp(readFileSync(join(folder, `${fileOf(res.body.data.url)}.webp`))).metadata();
    expect([meta.exif, meta.orientation]).toEqual([undefined, undefined]);
  });
  it('ignore le nom de fichier reçu', async () => {
    const res = await upload(await actor(), await photoOf(), await png(), '../../evil.php.png');
    expect(stored()).toEqual([`${fileOf(res.body.data.url)}.webp`]);
  });
});

describe('refus (S10)', () => {
  const refused = async (res: request.Response, status: number, code: string) => {
    expect([res.status, res.body.code]).toEqual([status, code]);
    expect(stored()).toEqual([]);
    expect(await t.query('SELECT id FROM media')).toHaveLength(0);
  };
  it.each([
    ['un SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'a.svg', 'image/svg+xml'],
    ['un exécutable renommé', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200)]), 'a.jpg', 'image/jpeg'],
    ['un GIF annoncé PNG', Buffer.from('GIF89a000000000000'), 'a.png', 'image/png'],
  ])('refuse %s', async (_label, file, name, type) => {
    await refused(await upload(await actor(), await photoOf(), file, name, type), 415, 'UNSUPPORTED_MEDIA_TYPE');
  });
  it('refuse une image tronquée', async () => {
    const broken = (await picture().jpeg().toBuffer()).subarray(0, 40);
    const res = await upload(await actor(), await photoOf(), broken, 'a.jpg', 'image/jpeg');
    await refused(res, 422, 'VALIDATION_ERROR');
    expect(res.body.errors[0]).toMatchObject({ field: 'file', code: 'invalid' });
  });
  it('refuse une image aux dimensions démesurées', async () => {
    start({ IMAGE_MAX_PIXELS: '10000' });
    const res = await upload(await actor(), await photoOf(), await png(200, 200));
    await refused(res, 422, 'VALIDATION_ERROR');
    expect(res.body.errors[0]).toMatchObject({ field: 'file', code: 'too_large' });
  });
  it.each([2_100, 200_000])('refuse un fichier au-delà de la taille permise (%i octets)', async (size) => {
    start({ UPLOAD_MAX_BYTES: '2000' });
    await refused(await upload(await actor(), await photoOf(), Buffer.alloc(size)), 413, 'PAYLOAD_TOO_LARGE');
  });
  it('n’accepte que les types configurés', async () => {
    start({ UPLOAD_ALLOWED_MIME: 'image/jpeg' });
    await refused(await upload(await actor(), await photoOf(), await png()), 415, 'UNSUPPORTED_MEDIA_TYPE');
  });
  it('exige un seul fichier et des champs connus', async () => {
    const editor = await actor();
    const owner = await photoOf();
    const none = await post(editor, owner);
    expect(none.body.errors[0]).toMatchObject({ field: 'file', code: 'required' });
    const two = await upload(editor, owner, await png()).attach('file', await png(), 'b.png');
    await refused(two, 422, 'VALIDATION_ERROR');
    const extra = await upload(editor, { ...owner, sortOrder: '3' }, await png());
    expect(extra.body.errors[0]).toMatchObject({ field: 'sortOrder', code: 'unknown_field' });
  });
  it('n’accepte le formulaire que sur cette route, et rien d’autre sur elle', async () => {
    const editor = await actor();
    const json = await post(editor, {}).send({ ownerType: 'person' });
    expect(json.status).toBe(415);
    const login = await request(api.app).post('/api/v1/auth/login').set('Origin', ORIGIN).field('email', 'a@example.test');
    expect(login.status).toBe(415);
  });
  it('limite le nombre d’envois par personne', async () => {
    start({ RATE_LIMIT_UPLOAD_MAX: '2' });
    const editor = await actor();
    const owner = await photoOf();
    await upload(editor, owner, await png()).expect(201);
    await upload(editor, owner, await png()).expect(201);
    expect((await upload(editor, owner, await png())).body.code).toBe('RATE_LIMITED');
  });
});

describe('droits sur le propriétaire', () => {
  it('exige une session et le jeton CSRF', async () => {
    const owner = await photoOf();
    expect((await upload(undefined, owner, await png())).status).toBe(401);
    const editor = await actor();
    expect((await upload({ ...editor, csrf: 'faux' }, owner, await png())).body.code).toBe('AUTH_CSRF_INVALID');
    expect(stored()).toEqual([]);
  });
  it.each(['viewer', 'translator'])('%s ne peut rien envoyer', async (role) => {
    expect((await upload(await actor(role), await photoOf(), await png())).body.code).toBe('FORBIDDEN');
  });
  it('demande « modifier » sur le module du propriétaire, y compris selon la frise', async () => {
    const admin = await actor('admin');
    const created = await request(api.app).post('/api/v1/roles').set('Origin', ORIGIN).set('Cookie', admin.access).set('X-CSRF-Token', admin.csrf).send({ name: 'Fiainana' });
    await request(api.app).put(`/api/v1/roles/${created.body.data.id}/permissions`).set('Origin', ORIGIN).set('Cookie', admin.access).set('X-CSRF-Token', admin.csrf).send({ permissions: { fiainana: { edit: true } } }).expect(200);
    const [role] = await t.db.select().from(roles).where(eq(roles.id, created.body.data.id));
    const writer = await actor(role?.key);
    const entry = async (module: string) => {
      const [timeline] = await t.db.select().from(timelines).where(eq(timelines.module, module));
      return { ownerType: 'timeline_entry', ownerId: await rows(t).insert('timeline_entries', { timeline_id: timeline?.id, label: '1900', body: 'Tantara' }) };
    };
    expect((await upload(writer, await entry('fiainana'), await png())).status).toBe(201);
    expect((await upload(writer, await entry('fiangonana'), await png())).body.code).toBe('FORBIDDEN');
    expect((await upload(writer, await photoOf(), await png())).body.code).toBe('FORBIDDEN');
  });
  it('refuse un propriétaire inconnu ou supprimé', async () => {
    const editor = await actor();
    const deleted = await person();
    await t.query('UPDATE persons SET deleted_at = NOW(3) WHERE id = ?', [deleted]);
    for (const [ownerType, ownerId] of [['person', '999999'], ['person', deleted], ['timeline_entry', '999999']] as const) {
      const res = await upload(editor, { ownerType, ownerId }, await png());
      expect(res.body.errors?.[0]).toMatchObject({ field: 'ownerId', code: 'invalid' });
    }
    expect(stored()).toEqual([]);
  });
});
