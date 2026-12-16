import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { apiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { actorWith, type ContentActor } from '../helpers/content.js';
import { startFakeTranslate } from '../helpers/fake-translate.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let fake: Awaited<ReturnType<typeof startFakeTranslate>>;
let api: ReturnType<typeof apiServer>;
let admin: ContentActor;
let translator: ContentActor;
let group: string;

beforeAll(async () => {
  t = await startTestDb();
  fake = await startFakeTranslate();
});
afterAll(async () => {
  await fake?.stop();
  await t?.stop();
});

async function boot(env: Record<string, string> = {}) {
  await t.reset();
  await seedReference(t.db, testConfig());
  fake.reset();
  api = apiServer(t, { TRANSLATION_PROVIDER: 'google-web', TRANSLATION_ENDPOINT: fake.url, TRANSLATION_MIN_INTERVAL_MS: '0', ...env });
  admin = await actorWith(t, api, 'admin');
  translator = await actorWith(t, api, 'translator');
  group = await rows(t).group();
}
beforeEach(() => boot());

async function person(name: string, extra: object = {}, publish = true) {
  const made = (await admin.call('post', '/persons', { name, groupId: group, roleLabel: `Mpitandrina ${name}`, note: 'Tantara fohy.', ...extra }).expect(201)).body.data;
  if (publish) await admin.call('post', `/persons/${made.id}/publish`).expect(200);
  return made.id as string;
}
const states = async (locale = 'fr') => ((await t.query('SELECT entity_id, review_status, origin FROM content_translations WHERE locale = ? ORDER BY entity_id', [locale])) as { entity_id: number; review_status: string; origin: string }[]).map((row) => ({ ...row, entity_id: String(row.entity_id) }));
const status = async (actor: ContentActor = admin) => (await actor.call('get', '/translations/batch-suggest').expect(200)).body.data;
/** Le lot tourne en arrière-plan : on attend sa fin en l'interrogeant, comme le back office. */
const finished = async () => {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const current = await status();
    if (!current.running) return current;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('lot non terminé');
};
const start = (body: object = { locale: 'fr', entityType: 'person' }, actor: ContentActor = translator) => actor.call('post', '/translations/batch-suggest', body);

describe('lot « suggérer les manquantes »', () => {
  it('propose les fiches publiées sans traduction, à l’état Machine, et rend 202 tout de suite', async () => {
    const ids = [await person('A'), await person('B'), await person('C')];
    await person('Brouillon', {}, false); // non publiée : hors lot
    const started = await start();
    expect(started.status).toBe(202);
    expect(started.body.data).toMatchObject({ running: true, locale: 'fr', total: 3 });
    expect(await finished()).toMatchObject({ running: false, done: 3, skipped: 0, failed: 0, stoppedBecause: null, total: 3 });
    expect((await states()).map((row) => [row.entity_id, row.review_status, row.origin])).toEqual(ids.map((id) => [id, 'machine', 'machine']));
    expect(await states('en')).toHaveLength(0);
  });

  it('ne reprend pas une fiche déjà traduite, même par une personne', async () => {
    const done = await person('Déjà');
    await translator.call('put', `/translations/person/${done}/fr`, { fields: { roleLabel: 'Pasteur', note: 'Histoire.' } }).expect(200);
    await person('Reste');
    const started = await start();
    expect(started.body.data.total).toBe(1);
    expect(await finished()).toMatchObject({ done: 1 });
    expect((await states()).find((row) => row.entity_id === done)).toMatchObject({ origin: 'human', review_status: 'draft' });
  });

  it('respecte le plafond de fiches du lot, puis reprend aux fiches restantes', async () => {
    await boot({ TRANSLATION_BATCH_MAX: '2' });
    for (const name of ['A', 'B', 'C']) await person(name);
    expect((await start({ locale: 'fr', entityType: 'person', limit: 100 })).body.data.total).toBe(2);
    await finished();
    expect((await start()).body.data.total).toBe(1);
    expect(await finished()).toMatchObject({ done: 1 });
    expect(await states()).toHaveLength(3);
    expect((await start()).body.data.total).toBe(0);
  });

  it('deux lancements simultanés ne démarrent qu’un seul lot', async () => {
    for (const name of ['A', 'B', 'C']) await person(name);
    const both = await Promise.all([start(), start()]);
    expect(both.map((response) => response.status)).toEqual([202, 202]);
    expect(await finished()).toMatchObject({ done: 3, failed: 0, total: 3 });
    expect(await states()).toHaveLength(3);
  });

  it('laisse de côté une fiche sans texte à traduire', async () => {
    await person('Vide', { roleLabel: '', note: '' });
    await person('Pleine');
    expect((await start()).body.data.total).toBe(2);
    expect(await finished()).toMatchObject({ done: 1, skipped: 1 });
  });

  it('s’arrête au premier refus du fournisseur, sans insister', async () => {
    for (const name of ['A', 'B', 'C']) await person(name);
    fake.state.status = 429;
    await start();
    expect(await finished()).toMatchObject({ done: 0, stoppedBecause: 'TRANSLATION_PROVIDER_UNAVAILABLE' });
    expect(fake.requests).toHaveLength(1);
    expect(await states()).toHaveLength(0);
  });

  it('s’arrête quand le plafond quotidien est atteint, en gardant ce qui est fait', async () => {
    await boot({ TRANSLATION_DAILY_CHAR_LIMIT: '60' });
    for (const name of ['A', 'B', 'C']) await person(name);
    await start();
    const result = await finished();
    expect(result.stoppedBecause).toBe('TRANSLATION_QUOTA_EXCEEDED');
    expect(result.done).toBeGreaterThan(0);
    expect(result.done).toBeLessThan(3);
    expect(await states()).toHaveLength(result.done);
  });

  it('sans fournisseur configuré, le lot est refusé', async () => {
    await boot({ TRANSLATION_PROVIDER: 'none' });
    await person('A');
    const refused = await start();
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('TRANSLATION_PROVIDER_DISABLED');
  });

  it('refuse la langue source, une langue inconnue et un corps invalide', async () => {
    expect((await start({ locale: 'mg' })).body.code).toBe('LOCALE_IS_SOURCE');
    expect((await start({ locale: 'xx' })).body.code).toBe('LOCALE_NOT_ENABLED');
    expect((await start({ locale: 'fr', entityType: 'person', limit: 0 })).status).toBe(422);
    expect((await start({ locale: 'fr', extra: true })).status).toBe(422);
    expect((await start({})).status).toBe(422);
  });

  it('exige le droit de traduire ; la lecture de l’avancement suffit à un lecteur', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await start({ locale: 'fr' }, viewer)).status).toBe(403);
    expect((await status(viewer)).running).toBe(false);
  });
});
