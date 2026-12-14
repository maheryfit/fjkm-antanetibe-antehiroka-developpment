import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
let cookie: string;

const get = async (path: string) => (await request(api.app).get(`/api/v1${path}`).set('Cookie', cookie)).body.data;
const put = (metric: string, date: string, key: string, value: number) =>
  t.query('INSERT INTO analytics_metrics (metric, metric_date, dimension_key, value, synced_at) VALUES (?, ?, ?, ?, NOW(3))', [metric, date, key, value]);
const engagement = async (month = '2026-12') => (await get(`/analytics/overview?month=${month}`)).engagement;

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t?.stop();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  api = apiServer(t);
  cookie = (await login(api, (await createUser(t, api, { role: 'admin' })).email)).access;
});

describe('temps moyen d’un visiteur (carte du tableau de bord)', () => {
  it('divise les secondes du mois par les visiteurs du mois, et compare au mois précédent', async () => {
    await put('visitors', '2026-12-01', '', 6);
    await put('visitors', '2026-12-02', '', 4);
    await put('engagement_seconds', '2026-12-01', '', 400);
    await put('engagement_seconds', '2026-12-02', '', 250);
    await put('visitors', '2026-11-05', '', 4);
    await put('engagement_seconds', '2026-11-05', '', 200);
    expect(await engagement()).toEqual({ value: 65, prev: 50, series: [null, null, null, null, 50, 65] });
  });

  it('dit « pas de donnée » (null), jamais zéro, quand GA4 n’a rien mesuré', async () => {
    // Des visiteurs sans aucune durée : synchronisation d'avant l'ajout de la mesure, ou propriété sans consentement.
    await put('visitors', '2026-12-01', '', 10);
    expect(await engagement()).toEqual({ value: null, prev: null, series: [null, null, null, null, null, null] });
  });

  it('ne divise pas par zéro quand le mois n’a pas de visiteur', async () => {
    await put('engagement_seconds', '2026-12-01', '', 300);
    expect((await engagement()).value).toBeNull();
  });

  it('arrondit à la seconde', async () => {
    await put('visitors', '2026-12-01', '', 3);
    await put('engagement_seconds', '2026-12-01', '', 100);
    expect((await engagement()).value).toBe(33);
  });
});

describe('temps moyen par page', () => {
  const pages = async (month = '2026-12') => get(`/analytics/pages-engagement?month=${month}`);

  it('donne les secondes par utilisateur de la page, la plus longue d’abord', async () => {
    await put('page_engagement_seconds', '2026-12-01', '/olona', 300);
    await put('page_engagement_seconds', '2026-12-02', '/olona', 60);
    await put('page_users', '2026-12-01', '/olona', 4);
    await put('page_users', '2026-12-02', '/olona', 1);
    await put('page_engagement_seconds', '2026-12-01', '/', 90);
    await put('page_users', '2026-12-01', '/', 2);
    await put('page_engagement_seconds', '2026-12-01', '/jobily', 500);
    await put('page_users', '2026-12-01', '/jobily', 5);
    expect(await pages()).toEqual([
      { pageId: '/jobily', name: '/jobily', seconds: 100 },
      { pageId: '/olona', name: '/olona', seconds: 72 },
      { pageId: '/', name: '/', seconds: 45 },
    ]);
  });

  it('écarte une page sans utilisateur et ne regarde que le mois demandé', async () => {
    await put('page_engagement_seconds', '2026-12-01', '/orphelin', 300);
    await put('page_engagement_seconds', '2026-11-01', '/olona', 300);
    await put('page_users', '2026-11-01', '/olona', 3);
    expect(await pages()).toEqual([]);
    expect(await pages('2026-11')).toEqual([{ pageId: '/olona', name: '/olona', seconds: 100 }]);
  });

  it('se limite au nombre de pages configuré', async () => {
    api = apiServer(t, { ANALYTICS_HEATMAP_PAGES: '2' });
    cookie = (await login(api, (await createUser(t, api, { role: 'admin' })).email)).access;
    for (const [page, seconds] of [['/a', 30], ['/b', 20], ['/c', 10]] as const) {
      await put('page_engagement_seconds', '2026-12-01', page, seconds);
      await put('page_users', '2026-12-01', page, 1);
    }
    expect((await pages()).map((row: { pageId: string }) => row.pageId)).toEqual(['/a', '/b']);
  });

  it('exige d’être connecté', async () => {
    await request(api.app).get('/api/v1/analytics/pages-engagement').expect(401);
  });
});
