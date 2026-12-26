import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readSyncStatus, syncAnalytics } from '../../src/modules/analytics/sync.js';
import { testConfig } from '../helpers/config.js';
import { startFakeGa4, testServiceAccount } from '../helpers/fake-ga4.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let ga: Awaited<ReturnType<typeof startFakeGa4>>;
let keys: ReturnType<typeof testServiceAccount>;

const NOON = new Date('2026-12-09T09:00:00.000Z');
const config = (extra: Record<string, string> = {}) =>
  testConfig({
    GA4_PROPERTY_ID: '123456789',
    GA4_SERVICE_ACCOUNT_JSON_B64: Buffer.from(
      JSON.stringify({ ...keys.account, token_uri: `${ga.url}/token` }),
    ).toString('base64'),
    GA4_API_BASE_URL: ga.url,
    ...extra,
  });
const run = (at = NOON, extra: Record<string, string> = {}) =>
  syncAnalytics({ config: config(extra), db: t.db, clock: () => at });
const metrics = (metric?: string) =>
  t.query(
    'SELECT metric, metric_date AS date, dimension_key AS k, value, synced_at AS at FROM analytics_metrics' +
      (metric ? ' WHERE metric = ?' : '') +
      ' ORDER BY metric, metric_date, dimension_key',
    metric ? [metric] : [],
  );
const serveAll = (factor = 1) => {
  ga.clear();
  ga.serve(
    ['date'],
    [
      [['20261208'], 10 * factor],
      [['20261209'], 4 * factor],
    ],
  );
  ga.serve(
    ['date', 'countryId'],
    [
      [['20261208', 'MG'], 8 * factor],
      [['20261208', 'FR'], 2 * factor],
      [['20261209', 'MG'], 4 * factor],
    ],
  );
  ga.serve(
    ['date', 'pagePath'],
    [
      [['20261208', '/mg/olona'], 5 * factor],
      [['20261208', '/fr/olona'], 1 * factor],
      [['20261209', '/mg'], 3 * factor],
    ],
  );
  ga.serve(['date', 'customEvent:button_name'], [[['20261208', 'directions'], 6 * factor]]);
  // Durées d'engagement (secondes) : par jour, puis par page avec les utilisateurs actifs de la page.
  ga.serve(
    ['date'],
    [
      [['20261208'], 600 * factor],
      [['20261209'], 200 * factor],
    ],
    'userEngagementDuration',
  );
  ga.serve(
    ['date', 'pagePath'],
    [
      [['20261208', '/mg/olona'], 300 * factor],
      [['20261208', '/fr/olona'], 60 * factor],
      [['20261209', '/mg'], 90.4 * factor],
    ],
    'userEngagementDuration',
  );
  ga.serve(
    ['date', 'pagePath'],
    [
      [['20261208', '/mg/olona'], 4 * factor],
      [['20261208', '/fr/olona'], 1 * factor],
      [['20261209', '/mg'], 2 * factor],
    ],
    'activeUsers',
  );
};

beforeAll(async () => {
  t = await startTestDb();
  keys = testServiceAccount('replaced');
  ga = await startFakeGa4(keys.publicKey);
});
beforeEach(async () => {
  await t.reset();
  Object.assign(ga.state, {
    tokenStatus: 200,
    reportStatus: 200,
    expiresIn: 3600,
    delayMs: 0,
    pageSize: 10_000,
    garbage: false,
    failAfter: -1,
    noCustomDimension: false,
  });
  ga.requests.length = 0;
  serveAll();
});
afterAll(async () => {
  await ga?.stop();
  await t?.stop();
});

describe('première synchronisation', () => {
  it('une dimension personnalisée absente de GA4 ne bloque que les clics de boutons : les autres mesures sont mises à jour, les clics déjà là restent, l’échec est signalé', async () => {
    expect(await run()).toMatchObject({ status: 'ok', rows: 14 });
    ga.state.noCustomDimension = true;
    serveAll(2);
    const errors: unknown[] = [];
    const result = await syncAnalytics({
      config: config(),
      db: t.db,
      clock: () => NOON,
      onError: (error) => void errors.push(error),
    });
    expect(result).toMatchObject({ status: 'ok', rows: 13 });
    // Les clics enregistrés avant le refus ne sont ni supprimés ni réécrits.
    expect((await metrics('button_clicks')).map((row) => [row.k, Number(row.value)])).toEqual([['directions', 6]]);
    // Les autres mesures sont bien rafraîchies (valeurs doublées).
    expect(Number((await metrics('visitors'))[0]?.value)).toBe(20);
    expect(errors).toHaveLength(1);
    expect((await readSyncStatus({ config: config(), db: t.db })).status).toBe('ok');
  });
  it('écrit les sept mesures avec leurs clés, durées arrondies à la seconde', async () => {
    expect(await run()).toMatchObject({ status: 'ok', rows: 14 });
    const all = await metrics();
    expect(all.map((row) => [row.metric, row.date, row.k, Number(row.value)])).toEqual([
      ['visitors', '2026-12-08', '', 10],
      ['visitors', '2026-12-09', '', 4],
      ['visitors_country', '2026-12-08', 'FR', 2],
      ['visitors_country', '2026-12-08', 'MG', 8],
      ['visitors_country', '2026-12-09', 'MG', 4],
      ['page_views', '2026-12-08', '/olona', 6],
      ['page_views', '2026-12-09', '/', 3],
      ['button_clicks', '2026-12-08', 'directions', 6],
      ['engagement_seconds', '2026-12-08', '', 600],
      ['engagement_seconds', '2026-12-09', '', 200],
      // Deux langues d'une même page s'additionnent : 300 + 60 secondes, 4 + 1 utilisateurs.
      ['page_engagement_seconds', '2026-12-08', '/olona', 360],
      ['page_engagement_seconds', '2026-12-09', '/', 90],
      ['page_users', '2026-12-08', '/olona', 5],
      ['page_users', '2026-12-09', '/', 2],
    ]);
  });
  it('demande les sept derniers jours du fuseau d’affichage, aujourd’hui compris', async () => {
    await run(new Date('2026-12-09T22:00:00.000Z')); // 01 h le 10 décembre à Antananarivo
    const body = ga.requests.find((request) => request.path.endsWith(':runReport'))?.body as { dateRanges: unknown[] };
    expect(body.dateRanges).toEqual([{ startDate: '2026-12-04', endDate: '2026-12-10' }]);
  });
  it('suit la fenêtre configurée', async () => {
    await run(NOON, { ANALYTICS_SYNC_WINDOW_DAYS: '2' });
    const body = ga.requests.find((request) => request.path.endsWith(':runReport'))?.body as { dateRanges: unknown[] };
    expect(body.dateRanges).toEqual([{ startDate: '2026-12-08', endDate: '2026-12-09' }]);
  });
  it('note le succès dans l’état de la synchronisation', async () => {
    await run();
    expect(await readSyncStatus({ config: config(), db: t.db })).toEqual({
      configured: true,
      status: 'ok',
      syncedAt: NOON.toISOString(),
      attemptedAt: NOON.toISOString(),
    });
  });
});

describe('idempotence', () => {
  it('une seconde synchronisation ne double rien et rafraîchit synced_at', async () => {
    await run(NOON);
    const first = await metrics();
    await run(new Date(NOON.getTime() + 3_600_000));
    const second = await metrics();
    expect(second).toHaveLength(first.length);
    expect(second.map((row) => Number(row.value))).toEqual(first.map((row) => Number(row.value)));
    expect(new Date(`${String(second[0]?.at)}Z`).getTime()).toBeGreaterThan(
      new Date(`${String(first[0]?.at)}Z`).getTime(),
    );
  });
  it('une valeur corrigée par GA4 écrase l’ancienne', async () => {
    await run();
    serveAll(2);
    await run();
    expect((await metrics('visitors')).map((row) => Number(row.value))).toEqual([20, 8]);
  });
  it('une clé que GA4 ne renvoie plus disparaît de la fenêtre, pas des jours plus anciens', async () => {
    await t.query(
      "INSERT INTO analytics_metrics (metric, metric_date, dimension_key, value, synced_at) VALUES ('visitors_country', '2026-11-01', 'DE', 5, NOW(3)), ('visitors_country', '2026-12-08', 'JP', 9, NOW(3))",
    );
    await run();
    const countries = (await metrics('visitors_country')).map((row) => `${String(row.date)} ${String(row.k)}`);
    expect(countries).toContain('2026-11-01 DE');
    expect(countries).not.toContain('2026-12-08 JP');
  });
});

describe('pannes', () => {
  it('GA4 en panne garde les anciennes données et le dernier succès', async () => {
    await run();
    const before = await metrics();
    ga.state.reportStatus = 500;
    const result = await run(new Date(NOON.getTime() + 3_600_000));
    expect(result).toMatchObject({ status: 'failed', rows: 0, error: 'GA4_UNAVAILABLE' });
    expect(await metrics()).toEqual(before);
    expect(await readSyncStatus({ config: config(), db: t.db })).toEqual({
      configured: true,
      status: 'failed',
      syncedAt: NOON.toISOString(),
      attemptedAt: new Date(NOON.getTime() + 3_600_000).toISOString(),
      error: 'GA4_UNAVAILABLE',
    });
  });
  it('une panne au milieu des rapports n’écrit rien', async () => {
    ga.state.failAfter = 2; // visiteurs et pays répondent, les pages échouent
    expect(await run()).toMatchObject({ status: 'failed', error: 'GA4_UNAVAILABLE' });
    expect(await metrics()).toEqual([]);
  });
  it('sans configuration : rien d’écrit, aucune erreur, état « non configuré »', async () => {
    const bare = testConfig();
    expect(await syncAnalytics({ config: bare, db: t.db, clock: () => NOON })).toEqual({
      status: 'not_configured',
      rows: 0,
    });
    expect(await metrics()).toEqual([]);
    expect(await readSyncStatus({ config: bare, db: t.db })).toEqual({
      configured: false,
      status: 'not_configured',
      syncedAt: null,
    });
    expect(ga.requests).toHaveLength(0);
  });
  it('jamais synchronisé : état « never »', async () => {
    expect(await readSyncStatus({ config: config(), db: t.db })).toEqual({
      configured: true,
      status: 'never',
      syncedAt: null,
    });
  });
});

describe('échec qui n’est pas celui de GA4', () => {
  it('note l’échec, garde les anciennes lignes et rend le verrou', async () => {
    await run();
    const before = await metrics();
    ga.clear();
    ga.serve(['date'], [[['20261209'], 99]]);
    ga.serve(['date', 'countryId'], []);
    ga.serve(['date', 'pagePath'], []);
    // Un nom de bouton plus long que la colonne : la base refuse l'écriture, ce n'est pas une panne de GA4.
    ga.serve(['date', 'customEvent:button_name'], [[['20261209', 'x'.repeat(300)], 1]]);
    const later = new Date(NOON.getTime() + 3_600_000);
    expect(await run(later)).toMatchObject({ status: 'failed', rows: 0, error: 'SYNC_FAILED' });
    expect(await metrics()).toEqual(before);
    expect(await readSyncStatus({ config: config(), db: t.db })).toMatchObject({
      status: 'failed',
      syncedAt: NOON.toISOString(),
      attemptedAt: later.toISOString(),
      error: 'SYNC_FAILED',
    });
    serveAll();
    expect(await run(later)).toMatchObject({ status: 'ok' });
  });
});

describe('clés que la base juge identiques', () => {
  it('additionne au lieu d’écraser (casse et accents ne comptent pas dans la collation)', async () => {
    ga.clear();
    ga.serve(['date'], []);
    ga.serve(['date', 'countryId'], []);
    ga.serve(
      ['date', 'pagePath'],
      [
        [['20261209', '/mg/Olona'], 4],
        [['20261209', '/mg/olona'], 6],
      ],
    );
    ga.serve(
      ['date', 'customEvent:button_name'],
      [
        [['20261209', 'Itinéraire'], 3],
        [['20261209', 'itineraire'], 2],
      ],
    );
    await run();
    expect((await metrics('page_views')).map((row) => [String(row.k).toLowerCase(), Number(row.value)])).toEqual([
      ['/olona', 10],
    ]);
    expect((await metrics('button_clicks')).map((row) => Number(row.value))).toEqual([5]);
  });
});

describe('un seul passage à la fois', () => {
  it('deux synchronisations simultanées : une s’exécute, l’autre le dit', async () => {
    ga.state.delayMs = 300;
    const [a, b] = await Promise.all([run(), run()]);
    expect([a.status, b.status].sort()).toEqual(['busy', 'ok']);
    expect((await metrics('visitors')).map((row) => Number(row.value))).toEqual([10, 4]);
  });
  it('le verrou est rendu après chaque passage', async () => {
    await run();
    expect(await run()).toMatchObject({ status: 'ok' });
  });
});
