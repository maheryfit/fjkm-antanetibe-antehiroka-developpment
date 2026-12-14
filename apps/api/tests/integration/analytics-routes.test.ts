import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { ORIGIN, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startFakeGa4, testServiceAccount } from '../helpers/fake-ga4.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
let ga: Awaited<ReturnType<typeof startFakeGa4>>;
let keys: ReturnType<typeof testServiceAccount>;

type Session = Awaited<ReturnType<typeof login>>;
const asUser = (session: Session) => ({
  get: (path: string) => request(api.app).get(`/api/v1${path}`).set('Cookie', session.access),
  post: (path: string) => request(api.app).post(`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf),
});
const metric = (metric: string, date: string, key: string, value: number) =>
  t.query('INSERT INTO analytics_metrics (metric, metric_date, dimension_key, value, synced_at) VALUES (?, ?, ?, ?, NOW(3))', [metric, date, key, value]);
const incident = async (startedAt: string) => {
  await t.query("INSERT IGNORE INTO monitor_checks (`key`, name, kind, target, expected_status, timeout_ms) VALUES ('site', 'Site', 'http', 'https://example.test', 200, 1000)");
  const id = (await t.query("SELECT id FROM monitor_checks WHERE `key` = 'site'"))[0]?.id;
  await t.query("INSERT INTO monitor_incidents (check_id, started_at, severity, summary) VALUES (?, ?, 'down', 'Site hors ligne')", [id, startedAt.replace('T', ' ').replace('Z', '')]);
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

const ga4Env = () => ({
  GA4_PROPERTY_ID: '123456789',
  GA4_SERVICE_ACCOUNT_JSON_B64: Buffer.from(JSON.stringify({ ...keys.account, token_uri: `${ga.url}/token` })).toString('base64'),
  GA4_API_BASE_URL: ga.url,
  RATE_LIMIT_ACTIONS_MAX: '2',
});
let admin: ReturnType<typeof asUser>;
let viewer: ReturnType<typeof asUser>;
const sessions = async (env: Record<string, string> = {}) => {
  api = apiServer(t, env);
  admin = asUser(await login(api, (await createUser(t, api, { role: 'admin' })).email));
  viewer = asUser(await login(api, (await createUser(t, api, { role: 'viewer' })).email));
};
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  ga.clear();
  ga.requests.length = 0;
  Object.assign(ga.state, { tokenStatus: 200, reportStatus: 200, expiresIn: 3600, delayMs: 0, pageSize: 10_000, garbage: false, failAfter: -1 });
  await sessions();
});

async function seedMonth() {
  await metric('visitors', '2026-12-01', '', 40);
  await metric('visitors', '2026-12-07', '', 60);
  await metric('visitors', '2026-11-15', '', 80);
  await metric('visitors', '2026-10-10', '', 50);
  await metric('visitors', '2025-12-10', '', 30);
  await metric('button_clicks', '2026-12-01', 'directions', 20);
  await metric('button_clicks', '2026-12-07', 'jobily', 10);
  await metric('button_clicks', '2026-11-15', 'directions', 8);
  for (const [code, visits] of [['MG', 50], ['FR', 20], ['US', 10], ['DE', 5], ['CA', 4], ['IT', 3], ['(not set)', 2]] as const) await metric('visitors_country', '2026-12-07', code, visits);
  await metric('visitors_country', '2026-11-15', 'FR', 99);
  await metric('page_views', '2026-12-07', '/olona', 10);
  await metric('page_views', '2026-12-06', '/olona', 4);
  await metric('page_views', '2026-12-03', '/', 7);
  await metric('page_views', '2026-11-15', '/jobily', 500);
  await incident('2026-11-30T21:30:00.000Z');
  await incident('2026-12-02T10:00:00.000Z');
  await incident('2026-11-30T20:59:59.000Z');
}

describe('GET /analytics/overview', () => {
  it('donne les trois cartes avec mois précédent et six mois de série', async () => {
    await seedMonth();
    const res = await viewer.get('/analytics/overview?month=2026-12');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      month: '2026-12',
      previousMonth: '2026-11',
      visitors: { value: 100, prev: 80, series: [0, 0, 0, 50, 80, 100] },
      actions: {
        value: 30,
        prev: 8,
        perVisitor: 0.3,
        series: [0, 0, 0, 0, 8, 30],
        top: [{ id: 'directions', label: 'directions', clicks: 20 }, { id: 'jobily', label: 'jobily', clicks: 10 }],
      },
      incidents: { value: 2, prev: 1, series: [0, 0, 0, 0, 1, 2] },
      // Aucune durée synchronisée dans ce jeu de données : « pas de donnée », pas zéro seconde.
      engagement: { value: null, prev: null, series: [null, null, null, null, null, null] },
    });
  });
  it('lit les mois dans le fuseau d’affichage : minuit passé à Madagascar compte pour le mois suivant', async () => {
    await incident('2026-11-30T21:30:00.000Z'); // 00 h 30 le 1er décembre à Antananarivo
    const december = await viewer.get('/analytics/overview?month=2026-12');
    const november = await viewer.get('/analytics/overview?month=2026-11');
    expect(december.body.data.incidents.value).toBe(1);
    expect(november.body.data.incidents.value).toBe(0);
  });
  it('prend le mois courant par défaut', async () => {
    expect((await viewer.get('/analytics/overview')).body.data.month).toBe('2026-12');
  });
  it('rend des zéros, jamais NaN, pour un mois vide ou futur', async () => {
    for (const month of ['2026-12', '2031-01']) {
      const { data } = (await viewer.get(`/analytics/overview?month=${month}`)).body;
      expect(data.visitors).toEqual({ value: 0, prev: 0, series: [0, 0, 0, 0, 0, 0] });
      expect(data.actions).toMatchObject({ value: 0, perVisitor: 0, top: [] });
    }
  });
  it('passe l’année au mois précédent de janvier', async () => {
    await metric('visitors', '2025-12-10', '', 30);
    const { data } = (await viewer.get('/analytics/overview?month=2026-01')).body;
    expect(data.previousMonth).toBe('2025-12');
    expect(data.visitors.prev).toBe(30);
  });
  it.each(['2026-13', '2026-1', 'décembre', '2026-12-01'])('refuse le mois « %s »', async (month) => {
    expect((await viewer.get(`/analytics/overview?month=${month}`)).status).toBe(422);
  });
});

describe('GET /analytics/countries', () => {
  it('garde cinq pays et regroupe le reste, « (not set) » compris, sous « Hafa »', async () => {
    await seedMonth();
    const { data } = (await viewer.get('/analytics/countries?month=2026-12')).body as { data: { code: string; name: string; visits: number }[] };
    expect(data.map((row) => [row.code, row.visits])).toEqual([['MG', 50], ['FR', 20], ['US', 10], ['DE', 5], ['CA', 4], ['other', 5]]);
    expect(data.at(-1)?.name).toBe('Hafa');
    expect(data[0]?.name.length).toBeGreaterThan(1);
  });
  it('ne montre pas « Hafa » quand rien n’est regroupé', async () => {
    await metric('visitors_country', '2026-12-07', 'MG', 5);
    expect((await viewer.get('/analytics/countries?month=2026-12')).body.data.map((row: { code: string }) => row.code)).toEqual(['MG']);
  });
});

describe('GET /analytics/pages-heatmap', () => {
  it('compte les pages vues par jour de semaine, lundi en premier', async () => {
    await seedMonth();
    const { data } = (await viewer.get('/analytics/pages-heatmap?month=2026-12')).body;
    expect(data).toEqual([
      { pageId: '/olona', name: '/olona', days: [10, 0, 0, 0, 0, 0, 4] },
      { pageId: '/', name: '/', days: [0, 0, 0, 7, 0, 0, 0] },
    ]);
  });
  it('se limite aux huit pages les plus vues', async () => {
    for (let index = 1; index <= 10; index += 1) await metric('page_views', '2026-12-07', `/p${index}`, index);
    const { data } = (await viewer.get('/analytics/pages-heatmap?month=2026-12')).body as { data: { pageId: string }[] };
    expect(data).toHaveLength(8);
    expect(data[0]?.pageId).toBe('/p10');
  });
});

describe('GET /analytics/monthly et /analytics/buttons', () => {
  it('donne douze mois par année demandée', async () => {
    await seedMonth();
    const { data } = (await viewer.get('/analytics/monthly?years=2026,2025')).body;
    expect(data.years).toEqual([2025, 2026]);
    expect(data.values['2025']).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30]);
    expect(data.values['2026']).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 50, 80, 100]);
  });
  it('exige la liste des années', async () => {
    expect((await viewer.get('/analytics/monthly')).status).toBe(422);
    expect((await viewer.get('/analytics/monthly?years=abc')).status).toBe(422);
  });
  it('classe tous les boutons du mois', async () => {
    await seedMonth();
    expect((await viewer.get('/analytics/buttons?month=2026-12')).body.data).toEqual([
      { id: 'directions', label: 'directions', clicks: 20 },
      { id: 'jobily', label: 'jobily', clicks: 10 },
    ]);
  });
});

describe('accès', () => {
  it('refuse sans session', async () => {
    expect((await request(api.app).get('/api/v1/analytics/overview')).status).toBe(401);
  });
  it('sans GA4 configuré, tout répond avec des états vides', async () => {
    for (const path of ['overview', 'countries', 'pages-heatmap', 'monthly?years=2026', 'buttons', 'status']) {
      expect((await viewer.get(`/analytics/${path}`)).status, path).toBe(200);
    }
    expect((await viewer.get('/analytics/status')).body.data).toEqual({ configured: false, status: 'not_configured', syncedAt: null });
  });
});

describe('POST /analytics/sync', () => {
  const serveAll = () => {
    ga.serve(['date'], [[['20261203'], 11]]);
    ga.serve(['date', 'countryId'], [[['20261203', 'MG'], 11]]);
    ga.serve(['date', 'pagePath'], [[['20261203', '/mg'], 5]]);
    ga.serve(['date', 'customEvent:button_name'], [[['20261203', 'directions'], 2]]);
  };
  const settled = async (what: () => Promise<boolean>) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await what()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('synchronisation non terminée');
  };

  it('refuse un lecteur et exige le jeton CSRF', async () => {
    await sessions(ga4Env());
    expect((await viewer.post('/analytics/sync')).status).toBe(403);
    const session = await login(api, (await createUser(t, api, { role: 'admin' })).email);
    expect((await request(api.app).post('/api/v1/analytics/sync').set('Origin', ORIGIN).set('Cookie', session.access)).status).toBe(403);
  });
  it('répond 202 puis synchronise en arrière-plan, avec une ligne d’audit', async () => {
    await sessions(ga4Env());
    serveAll();
    const res = await admin.post('/analytics/sync');
    expect(res.status).toBe(202);
    expect(res.body.data).toEqual({ status: 'started' });
    await settled(async () => (await admin.get('/analytics/status')).body.data.status === 'ok');
    expect(Number((await t.query('SELECT COUNT(*) AS n FROM analytics_metrics'))[0]?.n)).toBe(4);
    expect((await t.query("SELECT action, entity FROM audit_log WHERE entity = 'analytics'")).map((row) => `${String(row.action)}:${String(row.entity)}`)).toEqual(['sync:analytics']);
  });
  it('sans GA4 configuré, répond 202 « not_configured » sans rien écrire', async () => {
    const res = await admin.post('/analytics/sync');
    expect(res.status).toBe(202);
    expect(res.body.data).toEqual({ status: 'not_configured' });
    expect(ga.requests).toHaveLength(0);
  });
  it('est limitée par utilisateur', async () => {
    await sessions(ga4Env());
    serveAll();
    expect((await admin.post('/analytics/sync')).status).toBe(202);
    expect((await admin.post('/analytics/sync')).status).toBe(202);
    const third = await admin.post('/analytics/sync');
    expect(third.status).toBe(429);
    expect(third.body.code).toBe('RATE_LIMITED');
  });
  it('un échec de GA4 n’est pas une erreur de l’API : l’état le dit', async () => {
    await sessions(ga4Env());
    ga.state.reportStatus = 500;
    expect((await admin.post('/analytics/sync')).status).toBe(202);
    await settled(async () => (await admin.get('/analytics/status')).body.data.status === 'failed');
    expect((await admin.get('/analytics/status')).body.data).toMatchObject({ configured: true, status: 'failed', error: 'GA4_UNAVAILABLE' });
  });
});
