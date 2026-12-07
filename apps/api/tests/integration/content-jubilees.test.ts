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
const jubilee = (extra: object = {}) => ({ n: 100, title: 'Jobily faha 100 taona', whenLabel: '1973', ...extra });

describe('jobily', () => {
  it('trie par numéro et garde les faits à l’identique', async () => {
    const facts = ['Io no fankalazana taon-jobily voalohany.', 'Tsy dia « maro » ny mpanatrika : 1 200 mahery.'];
    await admin.call('post', '/jubilees', jubilee({ n: 125, title: 'Jobily 125' })).expect(201);
    const created = await admin.call('post', '/jubilees', jubilee({ n: 100, facts }));
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ n: 100, facts, status: 'draft', version: 1 });
    const list = await admin.call('get', '/jubilees');
    expect(list.body.data.map((j: { n: number }) => j.n)).toEqual([100, 125]);
    expect((await admin.call('get', `/jubilees/${created.body.data.id}`)).body.data.facts).toEqual(facts);
  });
  it.each([0, 1000])('refuse n = %i', async (n) => {
    const res = await admin.call('post', '/jubilees', jubilee({ n }));
    expect([res.status, errorOn(res, 'n') !== undefined]).toEqual([422, true]);
  });
  it('refuse 1 000 faits et des faits trop longs sans erreur serveur', async () => {
    expect((await admin.call('post', '/jubilees', jubilee({ facts: Array.from({ length: 1000 }, () => 'a') }))).status).toBe(422);
    expect((await admin.call('post', '/jubilees', jubilee({ facts: ['a'.repeat(1001)] }))).status).toBe(422);
  });
  it('refuse un numéro en double, le libère à la suppression et refuse la restauration s’il est repris', async () => {
    const first = (await admin.call('post', '/jubilees', jubilee())).body.data;
    const duplicate = await admin.call('post', '/jubilees', jubilee({ title: 'Autre' }));
    expect([duplicate.status, duplicate.body.code, errorOn(duplicate, 'n')?.code]).toEqual([409, 'CONFLICT_UNIQUE', 'taken']);
    await admin.call('delete', `/jubilees/${first.id}`, undefined, 1).expect(204);
    await admin.call('post', '/jubilees', jubilee({ title: 'Repris' })).expect(201);
    const restored = await admin.call('post', `/jubilees/${first.id}/restore`);
    expect([restored.status, restored.body.code]).toEqual([409, 'CONFLICT_UNIQUE']);
    const trash = await admin.call('get', '/jubilees?deleted=true');
    expect(trash.body.data.map((j: { id: string }) => j.id)).toEqual([first.id]);
  });
  it('modifie les faits avec la version et l’audit', async () => {
    const { id } = (await admin.call('post', '/jubilees', jubilee({ facts: ['a'] }))).body.data;
    const res = await admin.call('patch', `/jubilees/${id}`, { facts: ['a', 'b'] }, 1);
    expect([res.status, res.body.data.version, res.body.data.facts]).toEqual([200, 2, ['a', 'b']]);
    expect((await admin.call('patch', `/jubilees/${id}`, { facts: ['a', 'b'] }, 2)).body.data.version).toBe(2);
  });
});
