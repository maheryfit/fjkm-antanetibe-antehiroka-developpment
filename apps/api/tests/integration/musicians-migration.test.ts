import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

// Migration 0006 : les musiciens cités dans le livre sont repris dans la table, publiés, du plus ancien au plus récent.
describe('reprise des mpitendry existants (migration 0006)', () => {
  it('reprend les quinze musiciens du livre, publiés, avec leur année', async () => {
    const rows = await t.query(
      'SELECT name, years_label, start_year, status FROM musicians WHERE deleted_at IS NULL ORDER BY start_year, name',
    );
    expect(rows).toHaveLength(15);
    expect(rows.every((row) => row.status === 'published')).toBe(true);
    expect(rows[0]).toMatchObject({ name: 'RAINISOANALY', start_year: 1890 });
    expect(rows.at(-1)).toMatchObject({ name: 'ANDRIANANTENAINA Jean Jacques', start_year: 2022 });
    expect(rows.filter((row) => row.start_year === 1983)).toHaveLength(3);
  });
});
