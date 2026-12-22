import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isContentSeeded, markContentSeeded } from '../../src/db/seed/once.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

describe('chargement unique du contenu historique', () => {
  it('le repère est absent au départ, se pose une fois et reste posé', async () => {
    expect(await isContentSeeded(t.db)).toBe(false);
    await markContentSeeded(t.db);
    await markContentSeeded(t.db);
    expect(await isContentSeeded(t.db)).toBe(true);
  });
});
