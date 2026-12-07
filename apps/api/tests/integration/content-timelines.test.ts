import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog } from '../../src/db/schema/index.js';
import { newId } from '../../src/lib/ids.js';
import { type ApiServer } from '../helpers/api.js';
import { actorWith, errorOn, freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let admin: Awaited<ReturnType<typeof actorWith>>;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  api = await freshApi(t);
  admin = await actorWith(t, api, 'admin');
});

const TOWN = '/timelines/town-church';
const BUILDING = '/timelines/building';
const categories = async (path: string) => (await admin.call('get', `${path}/categories`)).body.data as { id: string; slug: string }[];
const entry = (extra: object = {}) => ({ label: '1865', text: 'Teny Andranoro ny vahoaka Kristiana.', ...extra });

describe('frises', () => {
  it('liste les deux frises avec leurs catégories, aux personnes qui lisent l’une ou l’autre', async () => {
    const res = await admin.call('get', '/timelines');
    expect(res.body.data.map((tl: { key: string }) => tl.key).sort()).toEqual(['building', 'town-church']);
    expect(res.body.data.find((tl: { key: string }) => tl.key === 'town-church').categories.map((c: { slug: string }) => c.slug)).toEqual(['tanana', 'finoana', 'mpitandrina', 'fiainam-piangonana']);
    expect((await (await actorWith(t, api, 'viewer')).call('get', '/timelines')).status).toBe(200);
  });
  it('exige une catégorie pour la ville-église et la prend dans la bonne frise', async () => {
    const [town] = await categories(TOWN);
    const [stage] = await categories(BUILDING);
    expect(errorOn(await admin.call('post', `${TOWN}/entries`, entry()), 'categoryId')).toMatchObject({ code: 'required' });
    expect(errorOn(await admin.call('post', `${TOWN}/entries`, entry({ categoryId: stage?.id })), 'categoryId')).toMatchObject({ code: 'invalid' });
    const ok = await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id }));
    expect(ok.status).toBe(201);
    const noCategory = await admin.call('patch', `${TOWN}/entries/${ok.body.data.id}`, { categoryId: null }, 1);
    expect(errorOn(noCategory, 'categoryId')).toBeDefined();
  });
  it('laisse l’étape facultative pour le bâtiment', async () => {
    const res = await admin.call('post', `${BUILDING}/entries`, entry({ label: '1900' }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ timeline: 'building', categoryId: null, sortYear: 1900 });
  });
  it('extrait l’année du libellé et la recalcule', async () => {
    const [town] = await categories(TOWN);
    const dated = (await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id }))).body.data;
    const undated = (await admin.call('post', `${TOWN}/entries`, entry({ label: 'Fanjakan’Andrianampoinimerina', categoryId: town?.id }))).body.data;
    expect([dated.sortYear, undated.sortYear]).toEqual([1865, null]);
    const moved = await admin.call('patch', `${TOWN}/entries/${dated.id}`, { label: '1900 – 1910' }, 1);
    expect(moved.body.data.sortYear).toBe(1900);
    const sorted = await admin.call('get', `${TOWN}/entries?sort=sortYear`);
    // Sans année, l'entrée passe en premier : « Fanjakan’Andrianampoinimerina » précède 1865 dans l'histoire racontée.
    expect(sorted.body.data.map((e: { id: string }) => e.id)).toEqual([undated.id, dated.id]);
  });
  it('prévient la landing avec l’étiquette de la frise concernée', async () => {
    const [town] = await categories(TOWN);
    const inTown = (await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id }))).body.data;
    const inBuilding = (await admin.call('post', `${BUILDING}/entries`, entry())).body.data;
    await admin.call('post', `${TOWN}/entries/${inTown.id}/publish`).expect(200);
    await admin.call('post', `${BUILDING}/entries/${inBuilding.id}/publish`).expect(200);
    expect(api.revalidations.calls).toEqual([['timeline:town-church'], ['timeline:building']]);
  });
  it('garde un texte de 2 000 caractères et refuse au-delà', async () => {
    expect((await admin.call('post', `${BUILDING}/entries`, entry({ text: 'a'.repeat(2000) }))).status).toBe(201);
    expect((await admin.call('post', `${BUILDING}/entries`, entry({ text: 'a'.repeat(2001) }))).status).toBe(422);
  });
  it('lie des personnes dans l’ordre, audite le changement et ignore les personnes supprimées', async () => {
    const [town] = await categories(TOWN);
    const [a, b, c] = [await rows(t).person(), await rows(t).person(), await rows(t).person()];
    const created = (await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id, personIds: [b, a] }))).body.data;
    expect(created.personIds).toEqual([b, a]);
    const changed = await admin.call('patch', `${TOWN}/entries/${created.id}`, { personIds: [a, b, c] }, 1);
    expect([changed.status, changed.body.data.version, changed.body.data.personIds]).toEqual([200, 2, [a, b, c]]);
    const [audit] = await t.db.select().from(auditLog).where(eq(auditLog.action, 'update'));
    expect(audit?.changes).toEqual({ personIds: [[b, a], [a, b, c]] });
    await t.query('UPDATE persons SET deleted_at = NOW(3) WHERE id = ?', [b]);
    expect((await admin.call('get', `${TOWN}/entries/${created.id}`)).body.data.personIds).toEqual([a, c]);
    await t.query('DELETE FROM persons WHERE id = ?', [a]);
    expect((await admin.call('get', `${TOWN}/entries/${created.id}`)).body.data.personIds).toEqual([c]);
    expect(await t.query('SELECT person_id FROM timeline_entry_persons WHERE entry_id = ?', [created.id])).toHaveLength(2);
  });
  it('refuse une personne inconnue ou en double', async () => {
    const [town] = await categories(TOWN);
    const person = await rows(t).person();
    expect(errorOn(await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id, personIds: [newId()] })), 'personIds')).toMatchObject({ code: 'invalid' });
    expect((await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id, personIds: [person, person] }))).status).toBe(422);
  });
  it('sépare les deux frises et leurs droits', async () => {
    const [town] = await categories(TOWN);
    const inTown = (await admin.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id }))).body.data;
    expect((await admin.call('get', `${BUILDING}/entries/${inTown.id}`)).status).toBe(404);
    expect((await admin.call('get', `${BUILDING}/entries`)).body.meta.total).toBe(0);
    // Les droits d'écriture sur le bâtiment seul : la frise de la ville-église reste fermée.
    const role = (await admin.call('post', '/roles', { name: 'Fiangonana' })).body.data;
    await admin.call('put', `/roles/${role.id}/permissions`, { permissions: { fiangonana: { create: true, edit: true }, fiainana: { view: true } } }).expect(200);
    const builder = await actorWith(t, api, role.key);
    expect((await builder.call('post', `${BUILDING}/entries`, entry())).status).toBe(201);
    expect((await builder.call('post', `${TOWN}/entries`, entry({ categoryId: town?.id }))).body.code).toBe('FORBIDDEN');
    expect((await builder.call('get', `${TOWN}/entries`)).status).toBe(200);
  });
});
