import { blockSchema } from '@fjkm/contracts';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedContent } from '../../src/db/seed/content.js';
import { seedExtras } from '../../src/db/seed/extras.js';
import { seedSite } from '../../src/db/seed/site.js';
import { newId } from '../../src/lib/ids.js';
import { apiServer, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
let folder: string;
let first: { blocks: number; photos: number };

beforeAll(async () => {
  t = await startTestDb();
  folder = mkdtempSync(join(tmpdir(), 'fjkm-extras-'));
  await freshApi(t);
  api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
  await seedContent(t.db);
  await seedSite(t.db);
  first = await seedExtras(t.db, newId, api.config);
}, 600_000);
afterAll(async () => {
  await t?.stop();
  if (folder) rmSync(folder, { recursive: true, force: true });
});

const count = async (sql: string) => Number((await t.query(sql))[0]?.n ?? 0);
const json = (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value);

describe('compléments du prototype', () => {
  it('annonce ce qui a été chargé', () => {
    expect(first).toEqual({ blocks: 12, photos: 97 });
  });
  it('remplit les pages des sampana avec des blocs conformes au contrat', async () => {
    const rows = await t.query('SELECT slug, blocks FROM departments');
    const all = rows.flatMap((row) => json(row.blocks) as unknown[]);
    expect(all).toHaveLength(53);
    for (const block of all) expect(blockSchema.safeParse(block).success).toBe(true);
    const sa = json(rows.find((row) => row.slug === 'sa')?.blocks);
    expect(sa[0]).toMatchObject({ h: 'Ireo namorona sy filoha nifandimby' });
    expect(sa[0].ul).toHaveLength(5);
  });
  it('range chaque photo chez son propriétaire, avec un texte alternatif et ses fichiers', async () => {
    const byOwner = await t.query('SELECT owner_type, count(*) AS n FROM media GROUP BY owner_type');
    expect(Object.fromEntries(byOwner.map((row) => [row.owner_type, Number(row.n)]))).toEqual({ department: 43, timeline_entry: 19, person: 2, pastor: 3, jubilee: 30 });
    const rows = await t.query('SELECT id, storage_key, alt, width, height FROM media');
    for (const row of rows) {
      expect(row.alt).toBeTruthy();
      expect(row.width).toBeGreaterThan(0);
      expect(existsSync(join(folder, row.storage_key))).toBe(true);
    }
  });
  it('garde l’ordre du livre', async () => {
    const orders = await t.query("SELECT m.sort_order FROM media m JOIN departments d ON d.id = m.owner_id AND m.owner_type = 'department' WHERE d.slug = 'svm-rf' ORDER BY m.sort_order");
    expect(orders.map((row) => row.sort_order)).toEqual(Array.from({ length: 12 }, (_, index) => index));
  });
  it('conserve les textes des groupes d’olona et les compléments des jobily', async () => {
    const res = await request(api.app).get('/api/v1/public/site');
    expect(res.status).toBe(200);
    expect(res.body.data.olona).toHaveLength(8);
    expect(res.body.data.olona[0].lead).toContain('Ireo Raiamandreny');
    expect(res.body.data.jubilees['150'].committee).toEqual(['Atoa RAJERISON Liva']);
    expect(res.body.data.jubilees['150'].galleries.reduce((sum: number, g: { photos: number }) => sum + g.photos, 0)).toBe(await count("SELECT count(*) AS n FROM media m JOIN jubilees j ON j.id = m.owner_id AND m.owner_type = 'jubilee' WHERE j.n = 150"));
  });
  it('ajoute les passages du livre absents des prototypes : avant-propos, mot de l’auteur, orgue', async () => {
    const { book } = (await request(api.app).get('/api/v1/public/site')).body.data;
    expect(book.foreword.paragraphs[0].startsWith('Fifaliana ho ahy RAZAFIARIZAKA Roland')).toBe(true);
    expect(book.foreword.verses.map((v: { ref: string }) => v.ref)).toEqual(['Salamo 103:1', 'Matio 28:20b']);
    expect(book.foreword.by).toBe('RAZAFIARIZAKA Roland');
    expect(book.authorNote.elders).toHaveLength(4);
    expect(book.authorNote.by).toBe('RAZAFINDRAKOTO Jean Robert');
    expect(book.organ.paragraphs.join(' ')).toContain('Orgue tuyaux');
  });
  it('complète les versets du SLK avec les deux autres du livre', async () => {
    const res = await request(api.app).get('/api/v1/public/departments/slk');
    expect(res.body.data.verses.map((v: { ref: string }) => v.ref)).toEqual(['I Kor 15:58', 'I Tim 6:12', 'Josoa 24:15b']);
  });
  it('sert les photos par l’API publique', async () => {
    const res = await request(api.app).get('/api/v1/public/departments/sa');
    expect(res.body.data.photos).toHaveLength(4);
    expect(res.body.data.blocks).toHaveLength(4);
    const name = String(res.body.data.photos[0].url).split('/').at(-1);
    expect((await request(api.app).get(`/api/v1/public/media/${name}`)).status).toBe(200);
  });
  it('est idempotent et ne reprend ni les blocs ni les photos modifiés par l’équipe', async () => {
    await t.query("UPDATE departments SET blocks = JSON_ARRAY(JSON_OBJECT('h', 'Corrigé')) WHERE slug = 'sa'");
    await t.query("DELETE m FROM media m JOIN departments d ON d.id = m.owner_id AND m.owner_type = 'department' WHERE d.slug = 'sa' AND m.sort_order > 0");
    await expect(seedExtras(t.db, newId, api.config)).resolves.toEqual({ blocks: 0, photos: 0 });
    expect(json((await t.query("SELECT blocks FROM departments WHERE slug = 'sa'"))[0]?.blocks)).toEqual([{ h: 'Corrigé' }]);
    expect(await count("SELECT count(*) AS n FROM media m JOIN departments d ON d.id = m.owner_id AND m.owner_type = 'department' WHERE d.slug = 'sa'")).toBe(1);
  });
  it('dit clairement quand le dossier des photos manque', async () => {
    await t.query('DELETE FROM media');
    const lost = testConfig({ STORAGE_LOCAL_DIR: folder, SEED_IMAGES_DIR: join(folder, 'absent') });
    await expect(seedExtras(t.db, newId, lost)).rejects.toThrow(/SEED_IMAGES_DIR/);
  });
});
