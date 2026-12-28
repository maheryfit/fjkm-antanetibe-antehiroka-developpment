import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorWith, errorOn, freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
let admin: Awaited<ReturnType<typeof actorWith>>;
let viewer: Awaited<ReturnType<typeof actorWith>>;
beforeEach(async () => {
  const api = await freshApi(t);
  admin = await actorWith(t, api, 'admin');
  viewer = await actorWith(t, api, 'viewer');
});
const musician = (extra: object = {}) => ({ name: 'RAZANAKOTO Rado', startYear: 2000, ...extra });

describe('mpitendry zava-maneno (musiciens)', () => {
  it('crée un brouillon, trie par année de début, cherche sans accents et filtre par nom', async () => {
    await admin.call('post', '/musicians', musician({ name: 'RABARY André', startYear: 1990 })).expect(201);
    await admin.call('post', '/musicians', musician({ name: 'CAROL Fabien', startYear: 1992 })).expect(201);
    const sorted = await admin.call('get', '/musicians?sort=startYear');
    expect(sorted.body.data.map((m: { name: string }) => m.name)).toEqual(['RABARY André', 'CAROL Fabien']);
    expect(sorted.body.data[0]).toMatchObject({ status: 'draft', startYear: 1990, yearsLabel: null, version: 1 });
    expect((await admin.call('get', '/musicians?q=ANDRÉ')).body.meta.total).toBe(1);
    expect((await admin.call('get', '/musicians?filter[name]=carol')).body.meta.total).toBe(1);
    expect((await admin.call('get', '/musicians?sort=passwordHash')).status).toBe(400);
  });

  it('modifie avec If-Match et refuse une année ou un champ inconnu', async () => {
    const { id } = (await admin.call('post', '/musicians', musician())).body.data;
    expect(
      (await admin.call('patch', `/musicians/${id}`, { name: 'RAZANAKOTO Rado Jean' }, 1)).body.data,
    ).toMatchObject({ name: 'RAZANAKOTO Rado Jean', version: 2 });
    expect(errorOn(await admin.call('post', '/musicians', musician({ startYear: 1200 })), 'startYear')).toBeDefined();
    expect((await admin.call('post', '/musicians', { ...musician(), isCurrent: true })).status).toBe(422);
    expect((await admin.call('patch', `/musicians/${id}`, {}, 2)).status).toBe(422);
  });

  it('publie, dépublie, supprime et restaure', async () => {
    const { id } = (await admin.call('post', '/musicians', musician())).body.data;
    expect((await admin.call('post', `/musicians/${id}/publish`)).body.data.status).toBe('published');
    expect((await admin.call('post', `/musicians/${id}/unpublish`)).body.data.status).toBe('draft');
    await admin.call('delete', `/musicians/${id}`, undefined, 3).expect(204);
    expect((await admin.call('get', '/musicians?deleted=true')).body.meta.total).toBe(1);
    await admin.call('post', `/musicians/${id}/restore`).expect(200);
  });

  it('suit les droits du module olona : un lecteur voit, mais ne crée pas', async () => {
    expect((await viewer.call('get', '/musicians')).status).toBe(200);
    expect((await viewer.call('post', '/musicians', musician())).status).toBe(403);
  });
});
