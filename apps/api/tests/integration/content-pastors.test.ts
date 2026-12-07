import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorWith, errorOn, freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
let admin: Awaited<ReturnType<typeof actorWith>>;
beforeEach(async () => {
  admin = await actorWith(t, await freshApi(t), 'admin');
});
const pastor = (extra: object = {}) => ({ name: 'RAINIZAFIMANANA', yearsLabel: '1873 – 1885', startYear: 1873, endYear: 1885, ...extra });

describe('mpitandrina', () => {
  it('crée un brouillon, trie par année de début et cherche sans accents', async () => {
    await admin.call('post', '/pastors', pastor({ name: 'Rainizafimanana', startYear: 1873 })).expect(201);
    await admin.call('post', '/pastors', pastor({ name: 'Ravelojaona', startYear: 1850, endYear: 1860 })).expect(201);
    const sorted = await admin.call('get', '/pastors?sort=startYear');
    expect(sorted.body.data.map((p: { name: string }) => p.name)).toEqual(['Ravelojaona', 'Rainizafimanana']);
    expect(sorted.body.data[0]).toMatchObject({ status: 'draft', isCurrent: false, version: 1 });
    expect((await admin.call('get', '/pastors?q=RAVELOJAÓNA')).body.meta.total).toBe(1);
    expect((await admin.call('get', '/pastors?sort=passwordHash')).status).toBe(400);
  });
  it('refuse une fin avant le début, à la création comme en modification partielle', async () => {
    expect(errorOn(await admin.call('post', '/pastors', pastor({ startYear: 1900, endYear: 1899 })), 'endYear')).toBeDefined();
    const { id } = (await admin.call('post', '/pastors', pastor())).body.data;
    const res = await admin.call('patch', `/pastors/${id}`, { endYear: 1800 }, 1);
    expect([res.status, errorOn(res, 'endYear')?.code]).toEqual([422, 'invalid']);
    expect((await admin.call('patch', `/pastors/${id}`, { endYear: 1890 }, 1)).status).toBe(200);
  });
  it('n’autorise qu’un seul « ankehitriny » publié ; un brouillon ne compte pas', async () => {
    const first = (await admin.call('post', '/pastors', pastor({ name: 'Premier', isCurrent: true }))).body.data;
    const second = (await admin.call('post', '/pastors', pastor({ name: 'Second', isCurrent: true }))).body.data;
    expect((await admin.call('post', `/pastors/${first.id}/publish`)).status).toBe(200);
    const refused = await admin.call('post', `/pastors/${second.id}/publish`);
    expect([refused.status, refused.body.code, errorOn(refused, 'isCurrent')?.code]).toEqual([409, 'CONFLICT_UNIQUE', 'taken']);
    expect((await admin.call('get', `/pastors/${second.id}`)).body.data.status).toBe('draft');
    await admin.call('post', `/pastors/${first.id}/unpublish`).expect(200);
    expect((await admin.call('post', `/pastors/${second.id}/publish`)).status).toBe(200);
  });
  it('refuse de rendre « ankehitriny » un pasteur publié quand un autre l’est déjà', async () => {
    const first = (await admin.call('post', '/pastors', pastor({ name: 'Premier', isCurrent: true }))).body.data;
    const other = (await admin.call('post', '/pastors', pastor({ name: 'Autre' }))).body.data;
    await admin.call('post', `/pastors/${first.id}/publish`).expect(200);
    await admin.call('post', `/pastors/${other.id}/publish`).expect(200);
    const res = await admin.call('patch', `/pastors/${other.id}`, { isCurrent: true }, 2);
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_UNIQUE']);
  });
  it('un pasteur supprimé libère « ankehitriny »', async () => {
    const first = (await admin.call('post', '/pastors', pastor({ name: 'Premier', isCurrent: true }))).body.data;
    const second = (await admin.call('post', '/pastors', pastor({ name: 'Second', isCurrent: true }))).body.data;
    await admin.call('post', `/pastors/${first.id}/publish`).expect(200);
    await admin.call('delete', `/pastors/${first.id}`, undefined, 2).expect(204);
    expect((await admin.call('post', `/pastors/${second.id}/publish`)).status).toBe(200);
    // Restaurer un pasteur publié « ankehitriny » quand un autre l'est devenu : refusé, il reste dans la corbeille.
    const restored = await admin.call('post', `/pastors/${first.id}/restore`);
    expect([restored.status, restored.body.code]).toEqual([409, 'CONFLICT_UNIQUE']);
    expect((await admin.call('get', '/pastors?deleted=true')).body.meta.total).toBe(1);
  });
});
