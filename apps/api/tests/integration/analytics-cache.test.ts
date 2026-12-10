import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { ORIGIN, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startFakeGa4, testServiceAccount } from '../helpers/fake-ga4.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const HOUR = 3600;
let t: TestDb;
let api: ApiServer;
let ga: Awaited<ReturnType<typeof startFakeGa4>>;
let keys: ReturnType<typeof testServiceAccount>;
let cookie: string;
let csrf: string;
let adminEmail: string;

const get = async (path: string) => (await request(api.app).get(`/api/v1${path}`).set('Cookie', cookie)).body.data;
const post = (path: string) => request(api.app).post(`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', cookie).set('X-CSRF-Token', csrf);
const visitors = async (month = '2026-12') => (await get(`/analytics/overview?month=${month}`)).visitors.value as number;
const add = (date: string, value: number) => t.query("INSERT INTO analytics_metrics (metric, metric_date, dimension_key, value, synced_at) VALUES ('visitors', ?, '', ?, NOW(3))", [date, value]);
const reportCalls = () => ga.requests.filter((call) => call.path.endsWith(':runReport')).length;
const settled = async (what: () => Promise<boolean>) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await what()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('synchronisation non terminée');
};
const serveAll = () => {
  ga.clear();
  ga.serve(['date'], [[['20261203'], 11]]);
  ga.serve(['date', 'countryId'], [[['20261203', 'MG'], 11]]);
  ga.serve(['date', 'pagePath'], [[['20261203', '/mg'], 5]]);
  ga.serve(['date', 'customEvent:button_name'], [[['20261203', 'directions'], 2]]);
};
const boot = async (env: Record<string, string> = {}) => {
  api = apiServer(t, {
    GA4_PROPERTY_ID: '123456789',
    GA4_SERVICE_ACCOUNT_JSON_B64: Buffer.from(JSON.stringify({ ...keys.account, token_uri: `${ga.url}/token` })).toString('base64'),
    GA4_API_BASE_URL: ga.url,
    RATE_LIMIT_ACTIONS_MAX: '50',
    ...env,
  });
  adminEmail = (await createUser(t, api, { role: 'admin' })).email;
  await relog();
};
const relog = async () => {
  const session = await login(api, adminEmail);
  cookie = session.access;
  csrf = session.csrf;
};
/** Avance l'horloge ; la session d'accès dure moins longtemps que les délais testés, on se reconnecte. */
const later = async (seconds: number) => {
  api.advance(seconds);
  await relog();
};

beforeAll(async () => {
  t = await startTestDb();
  keys = testServiceAccount('replaced');
  ga = await startFakeGa4(keys.publicKey);
});
afterAll(async () => {
  await ga?.stop();
  await t?.stop();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  ga.requests.length = 0;
  Object.assign(ga.state, { tokenStatus: 200, reportStatus: 200, failAfter: -1 });
  serveAll();
  await boot();
});

describe('cache d’une heure des chiffres du tableau de bord', () => {
  it('vaut une heure par défaut', () => {
    expect(api.config.analytics.cacheSeconds).toBe(HOUR);
  });
  it('ne relit pas la base tant que l’heure n’est pas écoulée', async () => {
    await add('2026-12-01', 40);
    expect(await visitors()).toBe(40);
    await add('2026-12-02', 60);
    await later(HOUR - 1);
    expect(await visitors()).toBe(40);
    await later(2);
    expect(await visitors()).toBe(100);
  });
  it('couvre chaque lecture : pays, pages, boutons, années', async () => {
    await t.query("INSERT INTO analytics_metrics (metric, metric_date, dimension_key, value, synced_at) VALUES ('visitors_country', '2026-12-01', 'MG', 5, NOW(3)), ('page_views', '2026-12-01', '/', 5, NOW(3)), ('button_clicks', '2026-12-01', 'directions', 5, NOW(3)), ('visitors', '2026-12-01', '', 5, NOW(3))");
    const paths = ['/analytics/countries?month=2026-12', '/analytics/pages-heatmap?month=2026-12', '/analytics/buttons?month=2026-12', '/analytics/monthly?years=2026'];
    const before = await Promise.all(paths.map(get));
    await t.query('UPDATE analytics_metrics SET value = value + 100');
    expect(await Promise.all(paths.map(get))).toEqual(before);
    await later(HOUR + 1);
    expect(await Promise.all(paths.map(get))).not.toEqual(before);
  });
  it('garde séparés les mois et les années demandés', async () => {
    await add('2026-12-01', 40);
    await add('2026-11-01', 7);
    expect(await visitors('2026-12')).toBe(40);
    expect(await visitors('2026-11')).toBe(7);
    expect((await get('/analytics/monthly?years=2026')).values['2026'][10]).toBe(7);
    await add('2026-11-02', 3);
    expect(await visitors('2026-12')).toBe(40);
    expect(await visitors('2026-11')).toBe(7);
    expect((await get('/analytics/monthly?years=2026')).values['2026'][10]).toBe(7);
    // Une autre liste d'années est une autre entrée : elle lit la base à jour.
    expect((await get('/analytics/monthly?years=2025,2026')).values['2026'][10]).toBe(10);
  });
  it('suit la durée configurée', async () => {
    await boot({ ANALYTICS_CACHE_SECONDS: '60' });
    await add('2026-12-01', 40);
    expect(await visitors()).toBe(40);
    await add('2026-12-02', 60);
    await later(59);
    expect(await visitors()).toBe(40);
    await later(2);
    expect(await visitors()).toBe(100);
  });
  it('reste borné : au-delà du plafond, la plus ancienne entrée est évincée', async () => {
    await boot({ ANALYTICS_CACHE_MAX_ENTRIES: '3' });
    for (const month of ['2026-01', '2026-02', '2026-03', '2026-04']) await visitors(month);
    await add('2026-01-05', 9);
    await add('2026-04-05', 9);
    expect(await visitors('2026-04')).toBe(0); // encore en cache
    expect(await visitors('2026-01')).toBe(9); // évincée : relue
  });
  it('une rafale de demandes distinctes ne fait pas grossir la mémoire sans fin', async () => {
    await boot({ ANALYTICS_CACHE_MAX_ENTRIES: '5' });
    for (let year = 2000; year < 2030; year += 1) await visitors(`${year}-01`);
    await add('2000-01-05', 4);
    expect(await visitors('2000-01')).toBe(4);
  });
  it('ne met pas l’état de la synchronisation en cache', async () => {
    expect((await get('/analytics/status')).status).toBe('never');
    await post('/analytics/sync');
    await settled(async () => (await get('/analytics/status')).status === 'ok');
  });
  it('une synchronisation réussie vide le cache : les nouveaux chiffres se voient aussitôt', async () => {
    expect(await visitors()).toBe(0);
    expect((await post('/analytics/sync')).body.data.status).toBe('started');
    await settled(async () => (await get('/analytics/status')).status === 'ok');
    expect(await visitors()).toBe(11);
  });
  it('un échec de GA4 garde le cache et les anciens chiffres', async () => {
    await add('2026-12-01', 40);
    expect(await visitors()).toBe(40);
    ga.state.reportStatus = 500;
    await post('/analytics/sync');
    await settled(async () => (await get('/analytics/status')).status === 'failed');
    expect(await visitors()).toBe(40);
  });
});

describe('limiter les appels à GA4', () => {
  const synced = async () => {
    await post('/analytics/sync');
    await settled(async () => (await get('/analytics/status')).status === 'ok');
  };
  it('refuse de réinterroger GA4 moins d’une heure après un succès', async () => {
    await synced();
    const calls = reportCalls();
    const again = await post('/analytics/sync');
    expect(again.status).toBe(202);
    expect(again.body.data).toMatchObject({ status: 'fresh', syncedAt: expect.any(String) });
    expect(reportCalls()).toBe(calls);
  });
  it('reprend après une heure', async () => {
    await synced();
    const calls = reportCalls();
    await later(HOUR + 1);
    expect((await post('/analytics/sync')).body.data.status).toBe('started');
    await settled(async () => reportCalls() > calls);
  });
  it('autorise un nouvel essai tout de suite après un échec', async () => {
    ga.state.reportStatus = 500;
    await post('/analytics/sync');
    await settled(async () => (await get('/analytics/status')).status === 'failed');
    ga.state.reportStatus = 200;
    expect((await post('/analytics/sync')).body.data.status).toBe('started');
  });
  it('la commande nocturne n’est jamais freinée par ce délai', async () => {
    const { syncAnalytics } = await import('../../src/modules/analytics/sync.js');
    await synced();
    const calls = reportCalls();
    const result = await syncAnalytics({ config: api.config, db: t.db, clock: () => new Date() });
    expect(result.status).toBe('ok');
    expect(reportCalls()).toBeGreaterThan(calls);
  });
  it('ne rappelle pas GA4 pour un simple affichage du tableau de bord', async () => {
    await get('/analytics/overview');
    await get('/analytics/countries');
    await get('/analytics/status');
    expect(ga.requests).toHaveLength(0);
  });
});
