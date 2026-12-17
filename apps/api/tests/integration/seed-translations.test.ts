import { TRANSLATABLE_FIELDS, type TranslationEntityType } from '@fjkm/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedContent } from '../../src/db/seed/content.js';
import { seedExtras } from '../../src/db/seed/extras.js';
import { seedPlaces } from '../../src/db/seed/places.js';
import { seedSite } from '../../src/db/seed/site.js';
import { translateBlocks } from '../../src/db/seed/translations-data/departments.js';
import { seedTranslations, type SeededTranslations } from '../../src/db/seed/translations.js';
import { newId } from '../../src/lib/ids.js';
import { readSource, sourceHash } from '../../src/modules/translations/sources.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apiServer } from '../helpers/api.js';
import { freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

/** 113 fiches traduites : 5 groupes, 2 frises, 10 catégories, 26 personnes, 49 fiches de frise, 12 sampana, 7 jobily, 2 lieux. */
const SHEETS = 113;
const LOCALES = 2;

let t: TestDb;
let folder: string;
let first: SeededTranslations;

beforeAll(async () => {
  t = await startTestDb();
  folder = mkdtempSync(join(tmpdir(), 'fjkm-translations-'));
  await freshApi(t);
  const api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
  await seedContent(t.db);
  await seedPlaces(t.db);
  await seedSite(t.db);
  await seedExtras(t.db, newId, api.config);
  first = await seedTranslations(t.db);
}, 600_000);
afterAll(async () => {
  await t?.stop();
  if (folder) rmSync(folder, { recursive: true, force: true });
});

const json = (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value);
const filled = (value: unknown): boolean =>
  typeof value === 'string' ? value.trim() !== '' : Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

describe('traductions du contenu historique', () => {
  it('charge une traduction par fiche et par langue cible, sans fiche manquante', () => {
    expect(first).toEqual({ created: SHEETS * LOCALES, existing: 0, missing: 0 });
  });

  it('ne publie rien : tout est « machine », à relire', async () => {
    const rows = await t.query('SELECT review_status, origin, count(*) AS n FROM content_translations GROUP BY review_status, origin');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ review_status: 'machine', origin: 'machine' });
    const approved = await t.query("SELECT count(*) AS n FROM content_translations WHERE review_status = 'approved' OR approved_at IS NOT NULL");
    expect(Number(approved[0]?.n)).toBe(0);
  });

  it('est rejouable sans rien réécrire', async () => {
    expect(await seedTranslations(t.db)).toEqual({ created: 0, existing: SHEETS * LOCALES, missing: 0 });
  });

  it('couvre tous les champs remplis de la source (sauf les versets, saisis par une personne) avec une empreinte à jour', async () => {
    const rows = await t.query('SELECT entity_type, entity_id, locale, fields, source_hash, is_outdated FROM content_translations');
    const gaps: string[] = [];
    for (const row of rows) {
      const type = row.entity_type as TranslationEntityType;
      const source = await readSource(t.db, type, String(row.entity_id));
      expect(source, `${type} ${row.entity_id}`).toBeDefined();
      const translated = json(row.fields) as Record<string, unknown>;
      for (const field of TRANSLATABLE_FIELDS[type]) {
        if (field === 'verses') continue;
        if (filled(source?.fields[field]) && !filled(translated[field])) gaps.push(`${type} ${source?.title} ${row.locale} : ${field}`);
      }
      expect(row.source_hash).toBe(sourceHash(source?.fields ?? {}));
      expect(Number(row.is_outdated)).toBe(0);
    }
    expect(gaps).toEqual([]);
  });

  it('garde la structure des blocs des sampana et ne laisse pas de malgache dans les textes longs', async () => {
    const departments = await t.query('SELECT id, slug, blocks FROM departments');
    for (const department of departments) {
      const source = json(department.blocks) as Record<string, unknown>[];
      for (const row of await t.query("SELECT locale, fields FROM content_translations WHERE entity_type = 'department' AND entity_id = ?", [department.id])) {
        const blocks = (json(row.fields) as { blocks: Record<string, unknown>[] }).blocks;
        expect(blocks, `${department.slug} ${row.locale}`).toHaveLength(source.length);
        blocks.forEach((block, index) => {
          expect(Object.keys(block).sort()).toEqual(Object.keys(source[index] ?? {}).sort());
          for (const key of ['ul', 'kv'] as const) expect(block[key] === undefined ? 0 : (block[key] as unknown[]).length).toBe(((source[index]?.[key] as unknown[] | undefined) ?? []).length);
        });
      }
    }
    const MALAGASY = /\b(dia|ary|izay|ireo|nandritra|ankehitriny|fiangonana)\b/i;
    const all = await t.query('SELECT fields FROM content_translations');
    const leftovers = all.flatMap((row) => strings(json(row.fields)).filter((text) => MALAGASY.test(text)));
    expect(leftovers).toEqual([]);
  });

  it('refuse un titre de bloc sans traduction plutôt que de laisser du malgache', () => {
    expect(() => translateBlocks([{ h: 'Titre inconnu' }], 'fr')).toThrow(/manquante/);
  });
});
