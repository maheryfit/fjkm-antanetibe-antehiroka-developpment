import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedContent } from '../../src/db/seed/content.js';
import { seedExtras } from '../../src/db/seed/extras.js';
import { seedPlaces } from '../../src/db/seed/places.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { seedSite } from '../../src/db/seed/site.js';
import { newId } from '../../src/lib/ids.js';
import { apiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let folder: string;
beforeAll(async () => {
  // Les migrations seules, sans aucun seed : c'est ce que fait `db:migrate` sur une base neuve.
  t = await startTestDb();
  folder = mkdtempSync(join(tmpdir(), 'fjkm-migration-'));
});
afterAll(async () => {
  await t?.stop();
  if (folder) rmSync(folder, { recursive: true, force: true });
});

const counts = async () =>
  Object.fromEntries(
    await Promise.all(
      ['persons', 'pastors', 'timeline_entries', 'departments', 'jubilees', 'places', 'settings'].map(async (table) => [
        table,
        Number((await t.query(`SELECT count(*) AS n FROM ${table}${table === 'settings' ? " WHERE `key` LIKE 'site.%'" : ''}`))[0]?.n),
      ]),
    ),
  );
const EXPECTED = { persons: 26, pastors: 10, timeline_entries: 49, departments: 12, jubilees: 7, places: 2, settings: 5 };
const json = (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value);

describe('migration du contenu', () => {
  it('charge le contenu historique dès les migrations, sans seed', async () => {
    expect(await counts()).toEqual(EXPECTED);
    const blocks = (await t.query('SELECT blocks FROM departments')).flatMap((row) => (json(row.blocks) ?? []) as unknown[]);
    expect(blocks).toHaveLength(53);
    expect(Number((await t.query('SELECT count(*) AS n FROM timeline_entry_persons'))[0]?.n)).toBeGreaterThan(0);
    expect(json((await t.query("SELECT verses FROM departments WHERE slug = 'slk'"))[0]?.verses)).toHaveLength(3);
    expect(json((await t.query("SELECT value FROM settings WHERE `key` = 'site.book'"))[0]?.value).foreword.by).toBe('RAZAFIARIZAKA Roland');
  });
  it('laisse le seed compléter sans rien doubler, et l’API publique sert le tout avec ses photos', async () => {
    const config = testConfig({ STORAGE_LOCAL_DIR: folder });
    await seedReference(t.db, config, newId);
    await seedContent(t.db, newId);
    await seedPlaces(t.db, newId);
    await seedSite(t.db);
    await expect(seedExtras(t.db, newId, config)).resolves.toEqual({ blocks: 0, photos: 97 });
    expect(await counts()).toEqual(EXPECTED);
    const api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
    const department = await request(api.app).get('/api/v1/public/departments/sa');
    expect([department.status, department.body.data.photos.length, department.body.data.blocks.length]).toEqual([200, 4, 4]);
    const persons = await request(api.app).get('/api/v1/public/persons');
    expect(persons.body.data.flatMap((group: { persons: unknown[] }) => group.persons).length).toBeGreaterThan(20);
  }, 600_000);
  it('ne double rien sur une base déjà remplie, même avec d’autres identifiants', async () => {
    // Cas d'une base chargée par le seed avant l'arrivée de la migration : on rejoue ses instructions dessus.
    const sql = readFileSync(new URL('../../src/db/migrations/0004_content_data.sql', import.meta.url), 'utf8');
    await t.query("UPDATE departments SET title = 'Corrigé par l’équipe' WHERE slug = 'sa'");
    for (const statement of sql.split('--> statement-breakpoint')) await t.query(statement);
    expect(await counts()).toEqual(EXPECTED);
    expect((await t.query("SELECT title FROM departments WHERE slug = 'sa'"))[0]?.title).toBe('Corrigé par l’équipe');
  });
});
