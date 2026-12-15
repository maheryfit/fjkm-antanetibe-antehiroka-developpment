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

const SOURCE = { roleLabel: 'Mpitandrina eto Antanetibe Fitiavana', note: 'Tantara fohy, taona 1865.' };
async function publishedPerson(extra: object = {}) {
  const made = (await admin.call('post', '/persons', { name: 'RAKOTO I', groupId: group, ...SOURCE, ...extra }).expect(201)).body.data;
  await admin.call('post', `/persons/${made.id}/publish`).expect(200);
  return made.id as string;
}
const suggest = (id: string, locale: string, body: object = {}, ifMatch?: number, actor: ContentActor = translator) =>
  actor.call('post', `/translations/person/${id}/${locale}/suggest`, body, ifMatch);

describe('suggestion de traduction automatique', () => {
  it('propose le français et l’anglais, sans jamais envoyer le nom propre au fournisseur', async () => {
    const id = await publishedPerson();
    const fr = await suggest(id, 'fr');
    expect(fr.status).toBe(200);
    expect(fr.body.data).toMatchObject({ locale: 'fr', provider: { name: 'google-web' }, skipped: [], warnings: [] });
    expect(fr.body.data.fields).toEqual({ roleLabel: `fr: ${SOURCE.roleLabel}`, note: `fr: ${SOURCE.note}` });
    const en = await suggest(id, 'en');
    expect(en.body.data.fields.note).toBe(`en: ${SOURCE.note}`);

    // Le nom propre est masqué à l'envoi et rétabli au retour.
    expect(fake.requests.map((request) => request.to)).toEqual(['fr', 'fr', 'en', 'en']);
    expect(fake.requests.every((request) => request.from === 'mg')).toBe(true);
    expect(fake.requests.some((request) => request.text.includes('Antanetibe'))).toBe(false);
    expect(fr.body.data.fields.roleLabel).toContain('Antanetibe Fitiavana');
  });

  it('ne propose que les champs demandés, et seulement ceux de la fiche', async () => {
    const id = await publishedPerson();
    const only = await suggest(id, 'fr', { fields: ['note'] });
    expect(Object.keys(only.body.data.fields)).toEqual(['note']);
    expect(only.body.data.skipped).toEqual([]);
    const unknown = await suggest(id, 'fr', { fields: ['name'] });
    expect(unknown.body.code).toBe('TRANSLATION_FIELD_UNKNOWN');
  });

  it('enregistre à l’état « Machine » avec le fournisseur et les avertissements, jamais approuvé', async () => {
    const id = await publishedPerson();
    const saved = await suggest(id, 'fr', { save: true });
    expect(saved.body.data.entry).toMatchObject({ locale: 'fr', reviewStatus: 'machine', origin: 'machine', isOutdated: false, version: 1, approvedAt: null });
    const row = (await t.query("SELECT mt_provider, mt_at, review_status FROM content_translations WHERE locale = 'fr'"))[0];
    expect(row).toMatchObject({ mt_provider: 'google-web', review_status: 'machine' });
    expect(row?.mt_at).toBeTruthy();
    // Une personne relit puis approuve : le texte reste le sien à vérifier.
    expect((await admin.call('post', `/translations/person/${id}/fr/approve`)).body.data.reviewStatus).toBe('approved');
  });

  it('ne remplace jamais le travail d’une personne ni une traduction approuvée', async () => {
    const id = await publishedPerson();
    await translator.call('put', `/translations/person/${id}/fr`, { fields: { roleLabel: 'Pasteur', note: 'Histoire.' } });
    expect((await suggest(id, 'fr', { save: true }, 1)).status).toBe(412);
    const stored = (await t.query("SELECT origin, review_status FROM content_translations WHERE locale = 'fr'"))[0];
    expect(stored).toMatchObject({ origin: 'human', review_status: 'draft' });
  });

  it('signale un terme protégé altéré et des nombres modifiés', async () => {
    const id = await publishedPerson();
    // Le fournisseur « avale » les marqueurs et change l'année.
    fake.state.translate = (text) => text.replace(/ZXQ\d+ZX/g, 'Internet').replace('1865', '1866');
    const result = await suggest(id, 'fr');
    const codes = result.body.data.warnings.map((warning: { code: string; field: string }) => `${warning.code}:${warning.field}`);
    expect(codes).toEqual(expect.arrayContaining(['GLOSSARY_TERM_ALTERED:roleLabel', 'NUMBERS_CHANGED:note']));
    expect(result.body.data.warnings.find((warning: { code: string }) => warning.code === 'GLOSSARY_TERM_ALTERED')).toMatchObject({ term: 'Antanetibe Fitiavana' });
  });

  it('exige le droit de traduire', async () => {
    const id = await publishedPerson();
    const viewer = await actorWith(t, api, 'viewer');
    expect((await suggest(id, 'fr', {}, undefined, viewer)).status).toBe(403);
    expect(fake.requests).toHaveLength(0);
  });
});

describe('fournisseur indisponible ou limité', () => {
  it('sans fournisseur configuré, la saisie manuelle reste le seul mode', async () => {
    await boot({ TRANSLATION_PROVIDER: 'none' });
    const id = await publishedPerson();
    const refused = await suggest(id, 'fr');
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('TRANSLATION_PROVIDER_DISABLED');
    expect((await admin.call('get', '/translations/provider')).body.data).toMatchObject({ provider: 'none', enabled: false, lengthTolerance: 1.25 });
  });

  it('un refus de Google (429) met le fournisseur en pause : plus aucune requête, avec un délai d’attente indiqué', async () => {
    const id = await publishedPerson();
    fake.state.status = 429;
    const refused = await suggest(id, 'fr');
    expect(refused.status).toBe(503);
    expect(refused.body.code).toBe('TRANSLATION_PROVIDER_UNAVAILABLE');
    const sent = fake.requests.length;
    fake.state.status = 200;
    const paused = await suggest(id, 'fr');
    expect(paused.status).toBe(503);
    expect(Number(paused.headers['retry-after'])).toBeGreaterThan(0);
    expect(fake.requests).toHaveLength(sent);
  });

  it('respecte le plafond quotidien de caractères, et le fait voir', async () => {
    await boot({ TRANSLATION_DAILY_CHAR_LIMIT: '60' });
    const id = await publishedPerson();
    expect((await suggest(id, 'fr', { fields: ['note'] })).status).toBe(200);
    const status = (await admin.call('get', '/translations/provider')).body.data;
    expect(status).toMatchObject({ provider: 'google-web', enabled: true, dailyCharLimit: 60 });
    expect(status.usedToday).toBeGreaterThan(0);
    const blocked = await suggest(id, 'fr');
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('TRANSLATION_QUOTA_EXCEEDED');
  });

  it('des demandes simultanées ne dépassent jamais le plafond (réservation avant l’appel)', async () => {
    await boot({ TRANSLATION_DAILY_CHAR_LIMIT: '60' });
    const id = await publishedPerson();
    // 25 caractères chacune : deux tiennent dans 60, la troisième non.
    const answers = await Promise.all([1, 2, 3].map(() => suggest(id, 'fr', { fields: ['note'] })));
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 200, 429]);
    expect(fake.requests).toHaveLength(2);
    expect((await admin.call('get', '/translations/provider')).body.data.usedToday).toBe(50);
  });

  it('garde la réservation quand le fournisseur échoue : une panne ne rouvre pas le quota', async () => {
    await boot({ TRANSLATION_DAILY_CHAR_LIMIT: '60' });
    const id = await publishedPerson();
    fake.state.status = 500;
    expect((await suggest(id, 'fr', { fields: ['note'] })).status).toBe(503);
    expect((await admin.call('get', '/translations/provider')).body.data.usedToday).toBe(25);
  });

  it('un fournisseur qui répond une erreur n’écrit rien et ne fait pas planter l’API', async () => {
    const id = await publishedPerson();
    fake.state.status = 500;
    expect((await suggest(id, 'fr', { save: true })).status).toBe(503);
    expect(await t.query('SELECT id FROM content_translations')).toHaveLength(0);
  });
});
