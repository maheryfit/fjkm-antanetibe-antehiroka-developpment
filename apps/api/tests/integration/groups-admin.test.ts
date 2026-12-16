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

type Group = { id: string; slug: string; title: string };
const groups = async () => (await admin.call('get', '/groups').expect(200)).body.data as Group[];

describe('groupes de personnes', () => {
  it('crée un groupe avec une adresse lisible unique, à la suite des autres, et prévient la landing', async () => {
    const before = await groups();
    api.revalidations.calls.length = 0;
    const made = await admin.call('post', '/groups', { title: 'Mpanompo ny fiangonana' });
    expect(made.status).toBe(201);
    expect(made.body.data).toMatchObject({ slug: 'mpanompo-ny-fiangonana', title: 'Mpanompo ny fiangonana' });
    expect(api.revalidations.calls.flat()).toContain('persons');
    const twin = await admin.call('post', '/groups', { title: 'Mpanompo ny fiangonana' });
    expect(twin.body.data.slug).toBe('mpanompo-ny-fiangonana-2');
    expect((await groups()).slice(before.length).map((group) => group.title)).toEqual(['Mpanompo ny fiangonana', 'Mpanompo ny fiangonana']);
    expect(errorOn(await admin.call('post', '/groups', { title: '  ' }), 'title')).toBeDefined();
    const log = (await t.query("SELECT action FROM audit_log WHERE entity = 'person_groups' ORDER BY id")).map((row) => row.action);
    expect(log).toEqual(['create', 'create']);
  });

  it('renomme sans changer l’adresse lisible, et réordonne', async () => {
    const [first] = await groups();
    const renamed = await admin.call('patch', `/groups/${first?.id}`, { title: 'Nouveau titre' });
    expect(renamed.body.data).toMatchObject({ id: first?.id, slug: first?.slug, title: 'Nouveau titre' });
    await admin.call('patch', `/groups/${first?.id}`, { sortOrder: 50 }).expect(200);
    const order = await groups();
    expect(order[order.length - 1]?.id).toBe(first?.id);
    expect((await admin.call('patch', `/groups/${first?.id}`, {})).status).toBe(422);
    expect((await admin.call('patch', '/groups/999999', { title: 'X' })).status).toBe(404);
  });

  it('marque « périmée » la traduction d’un groupe renommé', async () => {
    const [first] = await groups();
    await t.query("INSERT INTO content_translations (entity_type, entity_id, locale, fields, source_hash) VALUES ('person_group', ?, 'fr', JSON_OBJECT('title','Ancien'), REPEAT('a', 64))", [first?.id]);
    await admin.call('patch', `/groups/${first?.id}`, { title: 'Autre nom' }).expect(200);
    expect((await t.query("SELECT is_outdated FROM content_translations WHERE entity_type = 'person_group'"))[0]?.is_outdated).toBe(1);
  });

  it('supprime un groupe libre avec ses traductions, refuse un groupe qui a des personnes', async () => {
    const made = (await admin.call('post', '/groups', { title: 'Provisoire' })).body.data as Group;
    await t.query("INSERT INTO content_translations (entity_type, entity_id, locale, fields, source_hash) VALUES ('person_group', ?, 'fr', JSON_OBJECT('title','Provisoire'), REPEAT('a', 64))", [made.id]);
    expect((await admin.call('delete', `/groups/${made.id}`)).status).toBe(204);
    expect((await groups()).some((group) => group.id === made.id)).toBe(false);
    expect(await t.query("SELECT id FROM content_translations WHERE entity_type = 'person_group'")).toHaveLength(0);

    const [used] = await groups();
    await admin.call('post', '/persons', { name: 'RAKOTO I', groupId: used?.id }).expect(201);
    const refused = await admin.call('delete', `/groups/${used?.id}`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('GROUP_IN_USE');
    expect((await groups()).some((group) => group.id === used?.id)).toBe(true);
  });

  it('exige le droit de modifier les olona ; lire la liste suffit à un lecteur', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('post', '/groups', { title: 'X' })).status).toBe(403);
    expect((await viewer.call('get', '/groups')).status).toBe(200);
    const editor = await actorWith(t, api, 'editor');
    expect((await editor.call('post', '/groups', { title: 'Par un éditeur' })).status).toBe(201);
  });
});
