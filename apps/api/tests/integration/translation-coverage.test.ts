import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let cookie: string;

type Row = { locale: string; entityType: string; total: number; approved: number; machine: number; draft: number; missing: number; outdated: number };
const coverage = async (): Promise<Row[]> => (await request(api.app).get('/api/v1/translations/coverage').set('Cookie', cookie)).body.data;
const of = (all: Row[], locale: string, entityType: string) => all.find((row) => row.locale === locale && row.entityType === entityType);

const HASH = 'a'.repeat(64);
const translate = (entityType: string, entityId: string, locale: string, state: 'approved' | 'machine' | 'draft', outdated = false) =>
  rows(t).insert('content_translations', {
    entity_type: entityType,
    entity_id: entityId,
    locale,
    fields: '{}',
    review_status: state,
    origin: state === 'machine' ? 'machine' : 'human',
    ...(state === 'machine' && { mt_provider: 'test' }),
    ...(state === 'approved' && { approved_at: '2026-12-01 10:00:00.000' }),
    source_hash: HASH,
    is_outdated: outdated,
  });

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  api = apiServer(t);
  cookie = (await login(api, (await createUser(t, api, { role: 'admin' })).email)).access;
});

describe('GET /translations/coverage', () => {
  it('compte, par langue et type, les fiches publiées selon l’état de leur traduction', async () => {
    const group = await rows(t).group();
    const [a, b, c] = [await rows(t).person({ group_id: group, status: 'published' }), await rows(t).person({ group_id: group, status: 'published' }), await rows(t).person({ group_id: group, status: 'published' })];
    await translate('person', a, 'fr', 'approved');
    await translate('person', b, 'fr', 'machine');
    await translate('person', c, 'fr', 'draft', true);
    await translate('person', a, 'en', 'approved');
    const all = await coverage();
    expect(of(all, 'fr', 'person')).toEqual({ locale: 'fr', entityType: 'person', total: 3, approved: 1, machine: 1, draft: 1, missing: 0, outdated: 1 });
    expect(of(all, 'en', 'person')).toEqual({ locale: 'en', entityType: 'person', total: 3, approved: 1, machine: 0, draft: 0, missing: 2, outdated: 0 });
  });
  it('ignore les fiches brouillon ou supprimées, même traduites', async () => {
    const group = await rows(t).group();
    await rows(t).person({ group_id: group, status: 'published' });
    const draft = await rows(t).person({ group_id: group, status: 'draft' });
    const gone = await rows(t).person({ group_id: group, status: 'published', deleted_at: '2026-12-01 10:00:00.000' });
    await translate('person', draft, 'fr', 'approved');
    await translate('person', gone, 'fr', 'approved');
    expect(of(await coverage(), 'fr', 'person')).toMatchObject({ total: 1, approved: 0, missing: 1 });
  });
  it('ne mélange pas les types : les identifiants se répètent d’une table à l’autre', async () => {
    const group = await rows(t).group();
    const person = await rows(t).person({ group_id: group, status: 'published' });
    await translate('department', person, 'fr', 'approved');
    const all = await coverage();
    expect(of(all, 'fr', 'person')).toMatchObject({ approved: 0, missing: 1 });
    expect(of(all, 'fr', 'department')).toMatchObject({ total: 0, approved: 0, missing: 0 });
  });
  it('compte les données de référence sans statut (groupes, frises) et les traduit comme les autres', async () => {
    const before = of(await coverage(), 'fr', 'person_group')?.total ?? 0;
    expect(before).toBeGreaterThan(0);
    await translate('person_group', (await t.query('SELECT id FROM person_groups ORDER BY id LIMIT 1'))[0]?.id, 'fr', 'approved');
    expect(of(await coverage(), 'fr', 'person_group')).toMatchObject({ total: before, approved: 1, missing: before - 1 });
  });
  it('suit la table des langues : une langue de plus apparaît, une langue sans traduction ou la source jamais', async () => {
    await rows(t).insert('languages', { code: 'xx', name_native: 'Xxx', name_en: 'Xxx', translation_enabled: true });
    await rows(t).insert('languages', { code: 'yy', name_native: 'Yyy', name_en: 'Yyy', translation_enabled: false });
    const locales = [...new Set((await coverage()).map((row) => row.locale))].sort();
    expect(locales).toEqual(['en', 'fr', 'xx']);
  });
  it('donne une ligne par langue et type, avec des zéros pour les types sans fiche publiée', async () => {
    const all = await coverage();
    expect(all).toHaveLength(2 * 8);
    for (const type of ['person', 'timeline_entry', 'department', 'jubilee', 'place']) {
      expect(of(all, 'fr', type)).toEqual({ locale: 'fr', entityType: type, total: 0, approved: 0, machine: 0, draft: 0, missing: 0, outdated: 0 });
    }
  });
  it('exige une session', async () => {
    expect((await request(api.app).get('/api/v1/translations/coverage')).status).toBe(401);
  });
});
