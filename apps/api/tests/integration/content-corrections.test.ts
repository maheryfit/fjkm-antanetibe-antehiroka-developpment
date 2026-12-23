import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

// Corrections demandées par le référent (migration 0005) : appliquées dès la création d'une base neuve.
describe('corrections de contenu (migration 0005)', () => {
  it('le verset « Misaora an’i Jehovah ry fanahiko » est de Salamo 103:1', async () => {
    const [row] = await t.query(
      "SELECT JSON_UNQUOTE(JSON_EXTRACT(`value`, '$.foreword.verses[0].ref')) AS verse FROM settings WHERE `key` = 'site.book'",
    );
    expect(row?.verse).toBe('Salamo 103:1');
  });

  it('les années de RAZANAJANDRY Victoire sont 1922 – 2000, sans « 20002 »', async () => {
    const [row] = await t.query("SELECT CAST(`value` AS CHAR) AS text FROM settings WHERE `key` = 'site.book'");
    expect(row?.text).toContain('1922 – 2000');
    expect(row?.text).not.toContain('20002');
  });

  it('l’entrée du règne de Ranavalona II est datée de 1869 (et non 1829)', async () => {
    const rows = await t.query(
      "SELECT label, sort_year FROM timeline_entries WHERE body LIKE '%Ranavalona II%' AND deleted_at IS NULL",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: '1869', sort_year: 1869 });
    expect(await t.query("SELECT id FROM timeline_entries WHERE label = '1829'")).toHaveLength(0);
  });
});
