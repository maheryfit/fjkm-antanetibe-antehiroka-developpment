import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorWith, errorOn, freshApi, type ContentActor } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: Awaited<ReturnType<typeof freshApi>>;
let admin: ContentActor;

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  api = await freshApi(t);
  admin = await actorWith(t, api, 'admin');
});

const categories = async (key = 'town-church') => (await admin.call('get', `/timelines/${key}/categories`).expect(200)).body.data as { id: string; slug: string; label: string }[];
const entryBody = (categoryId: string) => ({ label: '1865', text: 'Tantara.', categoryId });

describe('frise : titre et nom des catégories', () => {
  it('modifie le titre et le nom des catégories, prévient la landing et trace le changement', async () => {
    api.revalidations.calls.length = 0;
    const updated = await admin.call('patch', '/timelines/town-church', { title: 'Ny fiainan’ny tanàna', categoryLabel: 'Sokajy' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ key: 'town-church', title: 'Ny fiainan’ny tanàna', categoryLabel: 'Sokajy' });
    expect(api.revalidations.calls.flat()).toContain('timeline:town-church');
    const log = (await t.query("SELECT action FROM audit_log WHERE entity = 'timelines'")).map((row) => row.action);
    expect(log).toEqual(['update']);
    // Un patch sans changement n'écrit rien dans le journal.
    expect((await admin.call('patch', '/timelines/town-church', { title: 'Ny fiainan’ny tanàna' })).status).toBe(200);
    expect(await t.query("SELECT id FROM audit_log WHERE entity = 'timelines'")).toHaveLength(1);
  });

  it('refuse un corps vide, trop long ou avec un champ inconnu ; il faut le droit de modifier', async () => {
    expect((await admin.call('patch', '/timelines/town-church', {})).status).toBe(422);
    expect((await admin.call('patch', '/timelines/town-church', { title: 'x'.repeat(161) })).status).toBe(422);
    expect((await admin.call('patch', '/timelines/town-church', { key: 'building' })).status).toBe(422);
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('patch', '/timelines/town-church', { title: 'X' })).status).toBe(403);
  });
});

describe('catégories d’une frise', () => {
  it('crée une catégorie avec une adresse lisible unique, à la suite des autres', async () => {
    const before = await categories();
    const made = await admin.call('post', '/timelines/town-church/categories', { label: 'Fianarana sy fampianarana' });
    expect(made.status).toBe(201);
    expect(made.body.data).toMatchObject({ slug: 'fianarana-sy-fampianarana', label: 'Fianarana sy fampianarana' });
    const twin = await admin.call('post', '/timelines/town-church/categories', { label: 'Fianarana sy fampianarana' });
    expect(twin.body.data.slug).toBe('fianarana-sy-fampianarana-2');
    expect((await categories()).map((category) => category.label).slice(before.length)).toEqual(['Fianarana sy fampianarana', 'Fianarana sy fampianarana']);
    expect(errorOn(await admin.call('post', '/timelines/town-church/categories', { label: '  ' }), 'label')).toBeDefined();
  });

  it('renomme et réordonne', async () => {
    const [first, second] = await categories();
    expect(first && second).toBeTruthy();
    const renamed = await admin.call('patch', `/timelines/town-church/categories/${first?.id}`, { label: 'Nom neuf' });
    expect(renamed.body.data).toMatchObject({ id: first?.id, label: 'Nom neuf' });
    await admin.call('patch', `/timelines/town-church/categories/${first?.id}`, { sortOrder: 50 }).expect(200);
    const order = (await categories()).map((category) => category.id);
    expect(order[order.length - 1]).toBe(first?.id);
    expect((await admin.call('patch', `/timelines/town-church/categories/${first?.id}`, {})).status).toBe(422);
  });

  it('ne touche pas une catégorie de l’autre frise', async () => {
    const [first] = await categories();
    expect((await admin.call('patch', `/timelines/building/categories/${first?.id}`, { label: 'X' })).status).toBe(404);
    expect((await admin.call('delete', `/timelines/building/categories/${first?.id}`)).status).toBe(404);
  });

  it('supprime une catégorie libre avec ses traductions, refuse une catégorie utilisée', async () => {
    const made = (await admin.call('post', '/timelines/town-church/categories', { label: 'Provisoire' })).body.data;
    await t.query("INSERT INTO content_translations (entity_type, entity_id, locale, fields, source_hash) VALUES ('timeline_category', ?, 'fr', JSON_OBJECT('label','Provisoire'), REPEAT('a', 64))", [made.id]);
    expect((await admin.call('delete', `/timelines/town-church/categories/${made.id}`)).status).toBe(204);
    expect((await categories()).some((category) => category.id === made.id)).toBe(false);
    expect(await t.query("SELECT id FROM content_translations WHERE entity_type = 'timeline_category'")).toHaveLength(0);

    const [used] = await categories();
    await admin.call('post', '/timelines/town-church/entries', entryBody(used?.id ?? '')).expect(201);
    const refused = await admin.call('delete', `/timelines/town-church/categories/${used?.id}`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('CATEGORY_IN_USE');
    expect((await categories()).some((category) => category.id === used?.id)).toBe(true);
  });

  it('marque « périmée » la traduction d’une catégorie renommée', async () => {
    const [first] = await categories();
    await t.query("INSERT INTO content_translations (entity_type, entity_id, locale, fields, source_hash) VALUES ('timeline_category', ?, 'fr', JSON_OBJECT('label','Ville'), REPEAT('a', 64))", [first?.id]);
    await admin.call('patch', `/timelines/town-church/categories/${first?.id}`, { label: 'Autre nom' }).expect(200);
    expect((await t.query("SELECT is_outdated FROM content_translations WHERE entity_type = 'timeline_category'"))[0]?.is_outdated).toBe(1);
  });

  it('exige le droit de modifier la frise', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('post', '/timelines/town-church/categories', { label: 'X' })).status).toBe(403);
    expect((await viewer.call('get', '/timelines/town-church/categories')).status).toBe(200);
  });
});
