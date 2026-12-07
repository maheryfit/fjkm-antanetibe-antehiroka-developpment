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
const department = (extra: object = {}) => ({ code: 'SA', name: 'Sekoly Alahady', title: 'Sekoly Alahady', foundedYear: 1877, ...extra });

describe('sampana', () => {
  it('crée avec un identifiant d’URL tiré du code et garde versets et blocs à l’identique', async () => {
    const verses = [{ text: 'Mampahery antsika rehetra : « hafana fo » ’', ref: 'Lioka 15:15' }];
    const blocks = [{ h: 'Tantara', p: 'Nasaina tamin’ny 1877', kv: [['Mpikambana', '400']], ul: ['Zaza', 'Tanora'] }];
    const res = await admin.call('post', '/departments', department({ verses, blocks }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ slug: 'sa', code: 'SA', foundedYear: 1877, status: 'draft', version: 1 });
    const found = await admin.call('get', `/departments/${res.body.data.id}`);
    expect([found.body.data.verses, found.body.data.blocks]).toEqual([verses, blocks]);
  });
  it.each([
    [1799, 422],
    [1800, 201],
    [2100, 201],
    [2101, 422],
  ])('année de fondation %i ⇒ %i', async (foundedYear, status) => {
    expect((await admin.call('post', '/departments', department({ foundedYear }))).status).toBe(status);
  });
  it('refuse un code en double et un verset trop long, trie par année puis code', async () => {
    await admin.call('post', '/departments', department()).expect(201);
    const duplicate = await admin.call('post', '/departments', department({ name: 'Autre' }));
    expect([duplicate.status, errorOn(duplicate, 'code')?.code]).toEqual([409, 'taken']);
    expect((await admin.call('post', '/departments', department({ code: 'X', verses: [{ text: 'a'.repeat(601), ref: 'r' }] }))).status).toBe(422);
    await admin.call('post', '/departments', department({ code: 'FF', name: 'Fikambanana', title: 'Fikambanana', foundedYear: 1860 })).expect(201);
    expect((await admin.call('get', '/departments?sort=foundedYear')).body.data.map((d: { code: string }) => d.code)).toEqual(['FF', 'SA']);
    expect((await admin.call('get', '/departments?q=ALAHADY')).body.meta.total).toBe(1);
  });
});
