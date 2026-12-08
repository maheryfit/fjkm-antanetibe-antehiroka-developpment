// Outil à usage unique : écrit la migration de données `0004_content_data.sql` à partir du contenu du seed.
// Il charge le seed dans un MySQL jetable (Docker), puis recopie les lignes en SQL. Les photos n'y sont pas :
// leurs fichiers sont produits par `db:seed`. Lancer : npx tsx scripts/generate-content-migration.ts
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2';
import { seedContent } from '../src/db/seed/content.js';
import { seedExtras } from '../src/db/seed/extras.js';
import { seedPlaces } from '../src/db/seed/places.js';
import { seedReference } from '../src/db/seed/reference.js';
import { seedSite } from '../src/db/seed/site.js';
import { newId } from '../src/lib/ids.js';
import { testConfig } from '../tests/helpers/config.js';
import { startTestDb } from '../tests/helpers/mysql.js';

const BREAK = '\n--> statement-breakpoint\n';
const CONTENT = ['persons', 'pastors', 'timeline_entries', 'departments', 'jubilees', 'places'];
const folder = mkdtempSync(join(tmpdir(), 'fjkm-generate-'));
const t = await startTestDb();
try {
  await t.reset();
  const config = testConfig({ STORAGE_LOCAL_DIR: folder });
  await seedReference(t.db, config, newId);
  await seedContent(t.db, newId);
  await seedPlaces(t.db, newId);
  await seedSite(t.db);
  await seedExtras(t.db, newId, config);

  const literal = (value: unknown): string => mysql.escape(value !== null && typeof value === 'object' ? JSON.stringify(value) : value);
  const rows = async (table: string, order: string, where = '') => {
    const columns = (
      await t.query("SELECT column_name AS name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND extra NOT LIKE '%VIRTUAL%' AND extra NOT LIKE '%STORED%' ORDER BY ordinal_position", [table])
    ).map((column) => String(column.name));
    return { columns, values: await t.query(`SELECT ${columns.map((c) => `\`${c}\``).join(', ')} FROM ${table} ${where} ORDER BY ${order}`) };
  };
  const names = (columns: string[]) => columns.map((c) => `\`${c}\``).join(', ');

  // Clés naturelles des lignes de référence : leurs identifiants diffèrent d'une base à l'autre.
  const byId = async (statement: string) => new Map((await t.query(statement)).map((row) => [String(row.id), row]));
  const groups = await byId('SELECT id, slug FROM person_groups');
  const timelines = await byId('SELECT id, `key` FROM timelines');
  const categories = await byId('SELECT c.id, c.slug, tl.`key` FROM timeline_categories c JOIN timelines tl ON tl.id = c.timeline_id');
  const timelineRef = (id: unknown) => `(SELECT id FROM timelines WHERE \`key\` = ${literal(timelines.get(String(id))?.key)})`;
  const references: Record<string, (value: unknown) => string> = {
    'persons.group_id': (id) => `(SELECT id FROM person_groups WHERE slug = ${literal(groups.get(String(id))?.slug)})`,
    'timeline_categories.timeline_id': timelineRef,
    'timeline_entries.timeline_id': timelineRef,
    'timeline_entries.category_id': (id) => {
      const category = categories.get(String(id));
      return category ? `(SELECT c.id FROM timeline_categories c JOIN timelines tl ON tl.id = c.timeline_id WHERE tl.\`key\` = ${literal(category.key)} AND c.slug = ${literal(category.slug)})` : 'NULL';
    },
  };
  const cell = (table: string, column: string, value: unknown) => {
    const reference = references[`${table}.${column}`];
    return value !== null && reference ? reference(value) : literal(value);
  };

  const statements: string[] = [
    // Le contenu n'est inséré que dans une base qui n'en a aucun : une base déjà remplie n'est jamais doublée.
    `SET @fjkm_empty := ${CONTENT.map((table) => `(SELECT COUNT(*) FROM ${table}) = 0`).join(' AND ')};`,
  ];
  for (const [table, order] of [['person_groups', 'sort_order'], ['timelines', '`key`'], ['timeline_categories', 'timeline_id, sort_order']] as const) {
    const { columns, values } = await rows(table, order);
    for (const row of values) statements.push(`INSERT IGNORE INTO ${table} (${names(columns)}) VALUES (${columns.map((c) => cell(table, c, row[c])).join(', ')});`);
  }
  for (const [table, order] of [['persons', 'id'], ['pastors', 'id'], ['timeline_entries', 'id'], ['departments', 'id'], ['jubilees', 'n'], ['places', 'id'], ['timeline_entry_persons', 'entry_id, sort_order']] as const) {
    const { columns, values } = await rows(table, order);
    for (const row of values) statements.push(`INSERT INTO ${table} (${names(columns)}) SELECT ${columns.map((c) => cell(table, c, row[c])).join(', ')} FROM DUAL WHERE @fjkm_empty;`);
  }
  const settings = await rows('settings', '`key`', "WHERE `key` LIKE 'site.%'");
  for (const row of settings.values) statements.push(`INSERT IGNORE INTO settings (${names(settings.columns)}) VALUES (${settings.columns.map((c) => literal(row[c])).join(', ')});`);

  const header = `-- Contenu historique de la FJKM Antanetibe Fitiavana (livre « Tantara » 1873–2023 et prototypes), en malgache.
-- Généré par scripts/generate-content-migration.ts : ne pas éditer. Les photos sont ajoutées par \`db:seed\`.
`;
  writeFileSync(fileURLToPath(new URL('../src/db/migrations/0004_content_data.sql', import.meta.url)), `${header}${statements.join(BREAK)}\n`);
  console.log(`${statements.length} instructions`);
} finally {
  await t.stop();
  rmSync(folder, { recursive: true, force: true });
}
