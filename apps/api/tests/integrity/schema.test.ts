import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const TABLES = [
  'analytics_metrics', 'audit_log', 'connection_logs', 'content_translations', 'departments', 'error_logs',
  'glossary_terms', 'glossary_translations', 'job_runs', 'jubilees', 'languages', 'media',
  'monitor_checks', 'monitor_incidents', 'monitor_results', 'password_history', 'pastors', 'permissions', 'person_groups', 'persons',
  'places', 'role_permissions', 'roles', 'sessions', 'settings', 'timeline_categories', 'timeline_entries',
  'timeline_entry_persons', 'timelines', 'user_tokens', 'users',
];

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

describe('schéma migré', () => {
  it('contient les 31 tables de DATABASE.md', async () => {
    const found = await t.query(
      "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations'",
    );
    expect(found.map((row) => row.name).sort()).toEqual(TABLES);
  });
  it('stocke tous les ULID en ascii_bin', async () => {
    const columns = await t.query(
      "SELECT table_name AS t, column_name AS c, collation_name AS collation FROM information_schema.columns WHERE table_schema = DATABASE() AND column_type = 'char(26)'",
    );
    expect(columns.length).toBeGreaterThan(40);
    expect(columns.filter((column) => column.collation !== 'ascii_bin')).toEqual([]);
  });
  it('met à jour updated_at automatiquement', async () => {
    const columns = await t.query(
      "SELECT table_name AS t, extra AS extra FROM information_schema.columns WHERE table_schema = DATABASE() AND column_name = 'updated_at'",
    );
    expect(columns.length).toBeGreaterThan(8);
    expect(columns.filter((column) => !/on update CURRENT_TIMESTAMP\(3\)/i.test(column.extra))).toEqual([]);
  });
  it('indexe les personnes en plein texte', async () => {
    const index = await t.query(
      "SELECT column_name AS c FROM information_schema.statistics WHERE table_schema = DATABASE() AND index_name = 'ft_persons' AND index_type = 'FULLTEXT' ORDER BY seq_in_index",
    );
    expect(index.map((row) => row.c)).toEqual(['name', 'role_label', 'note']);
  });
});
