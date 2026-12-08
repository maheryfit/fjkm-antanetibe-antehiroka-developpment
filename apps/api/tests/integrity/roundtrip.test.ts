import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditLog, persons } from '../../src/db/schema/index.js';
import { insertedId } from '../../src/db/client.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());

describe('aller-retour', () => {
  it('conserve le texte malgache et typographique à l’identique', async () => {
    const text = '’ « » à ô Rakótomanga — fiainam-piangonana';
    const id = await rows(t).person({ name: text });
    const [found] = await t.db.select({ name: persons.name }).from(persons).where(eq(persons.id, id));
    expect(found?.name).toBe(text);
  });
  it('cherche sans tenir compte de la casse ni des accents', async () => {
    const id = await rows(t).person({ name: 'Rakótomanga' });
    const found = await t.db.select({ id: persons.id }).from(persons).where(eq(persons.name, 'rakotomanga'));
    expect(found.map((row) => row.id)).toContain(id);
  });
  it('garde les dates en UTC avec les millisecondes, quel que soit le fuseau du processus', async () => {
    const previous = process.env.TZ;
    process.env.TZ = 'Indian/Antananarivo';
    try {
      const ts = new Date('2026-12-03T00:30:00.123Z');
      const id = insertedId(await t.db.insert(auditLog).values({ ts, action: 'create', entity: 'persons' }));
      const [found] = await t.db.select({ ts: auditLog.ts }).from(auditLog).where(eq(auditLog.id, id));
      expect(found?.ts.toISOString()).toBe(ts.toISOString());
      expect((await t.query('SELECT ts FROM audit_log WHERE id = ?', [id]))[0]?.ts).toBe('2026-12-03 00:30:00.123');
    } finally {
      process.env.TZ = previous;
    }
  });
});
