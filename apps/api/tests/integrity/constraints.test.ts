import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let r: ReturnType<typeof rows>;
beforeAll(async () => {
  t = await startTestDb();
  r = rows(t);
});
beforeEach(async () => t.reset());
afterAll(async () => t?.stop());

const duplicate = (key: string) => ({ code: 'ER_DUP_ENTRY', message: expect.stringContaining(key) });
const checkViolated = { code: 'ER_CHECK_CONSTRAINT_VIOLATED' };
const referenced = { code: 'ER_ROW_IS_REFERENCED_2' };
const now = '2026-12-03 00:00:00.000';
const count = async (table: string) => Number((await t.query(`SELECT COUNT(*) AS n FROM \`${table}\``))[0]?.n);
const session = (userId: string, hash: string) =>
  r.insert('sessions', {
    user_id: userId,
    family_id: userId,
    refresh_token_hash: hash.repeat(64),
    idle_expires_at: now,
    absolute_expires_at: now,
  });

describe('unicité parmi les éléments actifs', () => {
  it('e-mail unique, réutilisable après suppression logique', async () => {
    const first = await r.user({ email: 'rasoa@example.test' });
    await expect(r.user({ email: 'rasoa@example.test' })).rejects.toMatchObject(duplicate('uq_users_active_email'));
    await t.query('UPDATE users SET deleted_at = ? WHERE id = ?', [now, first]);
    await expect(r.user({ email: 'rasoa@example.test' })).resolves.toBeTruthy();
  });
  it('refuse un e-mail avec majuscule', async () => {
    await expect(r.user({ email: 'Rasoa@example.test' })).rejects.toMatchObject(checkViolated);
  });
  it('un seul pasteur courant publié', async () => {
    const current = { name: 'Mpitandrina', is_current: 1, status: 'published' };
    await r.insert('pastors', current);
    await r.insert('pastors', { ...current, status: 'draft' });
    await r.insert('pastors', { ...current, deleted_at: now });
    await expect(r.insert('pastors', current)).rejects.toMatchObject(duplicate('uq_pastors_one_current'));
  });
  it('un seul lieu principal publié', async () => {
    const main = { name: 'Fiangonana', lat: -18.85, lng: 47.483, is_main: 1, status: 'published' };
    await r.insert('places', main);
    await r.insert('places', { ...main, status: 'draft' });
    await expect(r.insert('places', main)).rejects.toMatchObject(duplicate('uq_places_one_main'));
  });
  it('slug de personne et de sampana unique, libéré par la suppression logique', async () => {
    const first = await r.person({ slug: 'rakoto' });
    await expect(r.person({ slug: 'rakoto' })).rejects.toMatchObject(duplicate('uq_persons_slug'));
    await t.query('UPDATE persons SET deleted_at = ? WHERE id = ?', [now, first]);
    await expect(r.person({ slug: 'rakoto' })).resolves.toBeTruthy();
    const department = { slug: 'sa', code: 'SA', title: 'Sekoly Alahady' };
    await r.insert('departments', department);
    await expect(r.insert('departments', department)).rejects.toMatchObject(duplicate('uq_departments_slug'));
  });
  it('numéro de jubilé unique parmi les actifs', async () => {
    await r.insert('jubilees', { n: 150, title: 'Jobily' });
    await expect(r.insert('jubilees', { n: 150, title: 'Jobily' })).rejects.toMatchObject(duplicate('uq_jubilees_n'));
  });
  it('jeton de refresh unique', async () => {
    await session(await r.user(), 'a');
    await expect(session(await r.user(), 'a')).rejects.toMatchObject(duplicate('uq_sessions_refresh'));
  });
});

describe('CHECK et énumérations', () => {
  it.each([
    ['places', { name: 'x', lat: 91, lng: 0 }],
    ['places', { name: 'x', lat: 0, lng: 181 }],
    ['pastors', { name: 'x', start_year: 1900, end_year: 1899 }],
    ['jubilees', { n: 0, title: 'x' }],
    ['jubilees', { n: 1000, title: 'x' }],
    ['departments', { slug: 'x', code: 'x', title: 'x', founded_year: 1799 }],
  ])('rejette une valeur hors bornes dans %s : %o', async (table, values) => {
    await expect(r.insert(table, values)).rejects.toMatchObject(checkViolated);
  });
  it('rejette un statut inconnu', async () => {
    await expect(r.person({ status: 'archived' })).rejects.toMatchObject({ code: 'WARN_DATA_TRUNCATED' });
  });
});

describe('clés étrangères', () => {
  it('RESTRICT : rôle et groupe référencés', async () => {
    await r.user();
    await r.person();
    await expect(t.query('DELETE FROM roles')).rejects.toMatchObject(referenced);
    await expect(t.query('DELETE FROM person_groups')).rejects.toMatchObject(referenced);
  });
  it('CASCADE et SET NULL à la suppression d’un utilisateur', async () => {
    const user = await r.user();
    await session(user, 'b');
    await r.insert('user_tokens', { user_id: user, purpose: 'invite', token_hash: 'c'.repeat(64), expires_at: now });
    await r.insert('audit_log', { user_id: user, action: 'create', entity: 'persons' });
    await r.insert('connection_logs', { user_id: user, email: 'x@example.test', event: 'login' });
    await t.query('DELETE FROM users WHERE id = ?', [user]);
    expect(await count('sessions')).toBe(0);
    expect(await count('user_tokens')).toBe(0);
    expect((await t.query('SELECT user_id FROM audit_log'))[0]?.user_id).toBeNull();
    expect((await t.query('SELECT user_id FROM connection_logs'))[0]?.user_id).toBeNull();
  });
  it('CASCADE : liens de frise et catégories', async () => {
    const timeline = await r.timeline();
    const person = await r.person();
    const entry = await r.insert('timeline_entries', { timeline_id: timeline, label: '1873', body: 'Tantara' });
    await t.query('INSERT INTO timeline_entry_persons SET ?', [{ entry_id: entry, person_id: person }]);
    await t.query('DELETE FROM persons WHERE id = ?', [person]);
    expect(await count('timeline_entry_persons')).toBe(0);
    const other = await r.timeline();
    await r.insert('timeline_categories', { timeline_id: other, slug: 's0', label: 'Trano zozoro' });
    await t.query('DELETE FROM timelines WHERE id = ?', [other]);
    expect(await count('timeline_categories')).toBe(0);
  });
});
