import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const TABLES = [
  'analytics_metrics',
  'audit_log',
  'connection_logs',
  'content_translations',
  'departments',
  'error_logs',
  'glossary_terms',
  'glossary_translations',
  'idempotency_keys',
  'job_runs',
  'jubilees',
  'languages',
  'media',
  'monitor_checks',
  'monitor_incidents',
  'monitor_results',
  'musicians',
  'password_history',
  'pastors',
  'permissions',
  'person_groups',
  'persons',
  'places',
  'role_permissions',
  'roles',
  'sessions',
  'settings',
  'timeline_categories',
  'timeline_entries',
  'timeline_entry_persons',
  'timelines',
  'user_tokens',
  'users',
];

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

describe('schéma migré', () => {
  it('contient les 33 tables de DATABASE.md', async () => {
    const found = await t.query(
      "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations'",
    );
    expect(found.map((row) => row.name).sort()).toEqual(TABLES);
  });
  it('numérote chaque ligne en entier auto_increment (bigint pour les mesures), et toute référence a le même type', async () => {
    const columns = await t.query(
      "SELECT table_name AS t, column_name AS c, column_type AS type, extra AS extra FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations' AND (column_name = 'id' OR column_name LIKE '%\\_id' OR column_name LIKE '%\\_by')",
    );
    const keys = columns.filter((column) => column.c === 'id');
    expect(keys.length).toBeGreaterThan(20);
    expect(
      keys.filter((column) => !/^(int|bigint) unsigned$/.test(column.type) || !/auto_increment/i.test(column.extra)),
    ).toEqual([]);
    // request_id corrèle des requêtes HTTP et sentry_event_id vient de Sentry : ce ne sont pas des identifiants de lignes.
    const references = columns.filter((column) => !['id', 'request_id', 'sentry_event_id'].includes(column.c));
    expect(references.length).toBeGreaterThan(30);
    expect(
      references.filter((column) => column.type !== 'int unsigned').map((column) => `${column.t}.${column.c}`),
    ).toEqual([]);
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
