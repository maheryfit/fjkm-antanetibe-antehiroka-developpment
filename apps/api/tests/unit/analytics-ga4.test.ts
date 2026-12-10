import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Ga4Error, createGa4Source, pageKey } from '../../src/modules/analytics/ga4.js';
import { testConfig } from '../helpers/config.js';
import { startFakeGa4, testServiceAccount } from '../helpers/fake-ga4.js';

const RANGE = { from: '2026-12-01', to: '2026-12-07' };
let ga: Awaited<ReturnType<typeof startFakeGa4>>;
let keys: ReturnType<typeof testServiceAccount>;

const sourceWith = (extra: Record<string, string> = {}) => {
  const config = testConfig({
    GA4_PROPERTY_ID: '123456789',
    GA4_SERVICE_ACCOUNT_JSON_B64: Buffer.from(JSON.stringify({ ...keys.account, token_uri: `${ga.url}/token` })).toString('base64'),
    GA4_API_BASE_URL: ga.url,
    GA4_TOKEN_URL: `${ga.url}/token`,
    ...extra,
  });
  return createGa4Source(config.analytics);
};

beforeAll(async () => {
  keys = testServiceAccount('replaced');
  ga = await startFakeGa4(keys.publicKey);
});
afterAll(async () => ga?.stop());
beforeEach(() => {
  ga.requests.length = 0;
  ga.tokens.length = 0;
  ga.clear();
  Object.assign(ga.state, { tokenStatus: 200, reportStatus: 200, expiresIn: 3600, delayMs: 0, pageSize: 10_000, garbage: false });
});

describe('rapports', () => {
  it('lit les visiteurs par jour avec un jeton signé par le compte de service', async () => {
    ga.serve(['date'], [[['20261201'], 12], [['20261202'], 7]]);
    const rows = await sourceWith().visitors(RANGE);
    expect(rows).toEqual([
      { date: '2026-12-01', key: '', value: 12 },
      { date: '2026-12-02', key: '', value: 7 },
    ]);
    const [, report] = ga.requests;
    expect(report?.path).toBe('/v1beta/properties/123456789:runReport');
    expect(report?.authorization).toBe(`Bearer ${ga.tokens[0]}`);
    expect(report?.body).toMatchObject({ dateRanges: [{ startDate: '2026-12-01', endDate: '2026-12-07' }], dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }] });
  });
  it('lit les visiteurs par pays', async () => {
    ga.serve(['date', 'countryId'], [[['20261201', 'MG'], 9], [['20261201', 'FR'], 3]]);
    expect(await sourceWith().visitorsByCountry(RANGE)).toEqual([
      { date: '2026-12-01', key: 'MG', value: 9 },
      { date: '2026-12-01', key: 'FR', value: 3 },
    ]);
  });
  it('lit les pages vues sans langue ni paramètres, et regroupe celles qui n’en font qu’une', async () => {
    ga.serve(['date', 'pagePath'], [[['20261201', '/mg/olona'], 4], [['20261201', '/fr/olona?utm=x'], 2], [['20261201', '/mg'], 5], [['20261201', '/en/sampana/sa/'], 1]]);
    const rows = await sourceWith().pageViews(RANGE);
    expect(rows).toEqual([
      { date: '2026-12-01', key: '/', value: 5 },
      { date: '2026-12-01', key: '/olona', value: 6 },
      { date: '2026-12-01', key: '/sampana/sa', value: 1 },
    ]);
  });
  it('lit les clics par bouton pour l’évènement et le paramètre configurés', async () => {
    ga.serve(['date', 'customEvent:button_name'], [[['20261201', 'directions'], 8]]);
    const rows = await sourceWith().buttonClicks(RANGE);
    expect(rows).toEqual([{ date: '2026-12-01', key: 'directions', value: 8 }]);
    const body = ga.requests.at(-1)?.body as { metrics: { name: string }[]; dimensionFilter: unknown };
    expect(body.metrics).toEqual([{ name: 'eventCount' }]);
    expect(JSON.stringify(body.dimensionFilter)).toContain('button_click');
  });
  it('suit les paramètres configurés pour le nom d’évènement', async () => {
    ga.serve(['date', 'customEvent:clic_nom'], []);
    await sourceWith({ ANALYTICS_BUTTON_EVENT_NAME: 'clic', ANALYTICS_BUTTON_PARAM: 'clic_nom' }).buttonClicks(RANGE);
    expect(JSON.stringify(ga.requests.at(-1)?.body)).toContain('"clic"');
  });
  it('lit toutes les pages d’un rapport long', async () => {
    ga.state.pageSize = 2;
    ga.serve(['date'], Array.from({ length: 5 }, (_, index) => [[`2026120${index + 1}`], index + 1] as [string[], number]));
    const rows = await sourceWith().visitors(RANGE);
    expect(rows.map((row) => row.value)).toEqual([1, 2, 3, 4, 5]);
    expect(ga.requests.filter((request) => request.path.endsWith(':runReport'))).toHaveLength(3);
  });
  it('rend une liste vide quand GA4 n’a rien', async () => {
    ga.serve(['date'], []);
    expect(await sourceWith().visitors(RANGE)).toEqual([]);
  });
});

describe('jeton', () => {
  it('est réclamé une fois puis réutilisé', async () => {
    ga.serve(['date'], []);
    const source = sourceWith();
    await source.visitors(RANGE);
    await source.visitors(RANGE);
    expect(ga.tokens).toHaveLength(1);
  });
  it('est renouvelé avant son expiration', async () => {
    ga.state.expiresIn = 30;
    ga.serve(['date'], []);
    const source = sourceWith();
    await source.visitors(RANGE);
    await source.visitors(RANGE);
    expect(ga.tokens).toHaveLength(2);
  });
});

describe('pannes', () => {
  const code = async (action: Promise<unknown>) => action.then(() => 'ok', (error: unknown) => (error instanceof Ga4Error ? error.code : `autre:${String(error)}`));

  it.each([
    [401, 'GA4_AUTH'],
    [403, 'GA4_AUTH'],
    [429, 'GA4_QUOTA'],
    [500, 'GA4_UNAVAILABLE'],
    [503, 'GA4_UNAVAILABLE'],
  ])('un %i de GA4 donne %s', async (status, expected) => {
    ga.serve(['date'], []);
    ga.state.reportStatus = status;
    expect(await code(sourceWith().visitors(RANGE))).toBe(expected);
  });
  it('un jeton refusé donne GA4_AUTH', async () => {
    ga.state.tokenStatus = 400;
    expect(await code(sourceWith().visitors(RANGE))).toBe('GA4_AUTH');
  });
  it('une clé qui ne signe pas donne GA4_AUTH', async () => {
    const other = testServiceAccount(`${ga.url}/token`);
    const config = testConfig({
      GA4_PROPERTY_ID: '1',
      GA4_SERVICE_ACCOUNT_JSON_B64: Buffer.from(JSON.stringify({ ...other.account, private_key: 'pas-une-cle-pkcs8-valide-du-tout' })).toString('base64'),
      GA4_API_BASE_URL: ga.url,
    });
    expect(await code(createGa4Source(config.analytics).visitors(RANGE))).toBe('GA4_AUTH');
  });
  it('un délai dépassé donne GA4_TIMEOUT', async () => {
    ga.serve(['date'], []);
    ga.state.delayMs = 400;
    expect(await code(sourceWith({ ANALYTICS_TIMEOUT_MS: '100' }).visitors(RANGE))).toBe('GA4_TIMEOUT');
  });
  it('un serveur injoignable donne GA4_UNAVAILABLE', async () => {
    expect(await code(sourceWith({ GA4_API_BASE_URL: 'http://127.0.0.1:9' }).visitors(RANGE))).toBe('GA4_UNAVAILABLE');
  });
  it('une réponse qui n’est pas du JSON donne GA4_BAD_RESPONSE', async () => {
    ga.serve(['date'], []);
    ga.state.garbage = true;
    expect(await code(sourceWith().visitors(RANGE))).toBe('GA4_BAD_RESPONSE');
  });
  it('ne laisse la clé, le jeton ni le corps de GA4 dans aucune erreur', async () => {
    ga.serve(['date'], []);
    ga.state.reportStatus = 500;
    const error = await sourceWith().visitors(RANGE).then(() => new Error('no failure'), (caught: unknown) => caught as Error);
    expect(error.message).toBe('GA4 is unavailable');
    const everything = `${error.message}\n${String(error)}\n${error.stack}\n${JSON.stringify(error)}`;
    expect(everything).not.toContain('PRIVATE KEY');
    expect(everything).not.toContain('token-1');
    expect(everything).not.toContain('do-not-echo');
    ga.state.reportStatus = 200;
    ga.state.tokenStatus = 400;
    const refused = await sourceWith().visitors(RANGE).then(() => new Error('no failure'), (caught: unknown) => caught as Error);
    expect(`${refused.message}${refused.stack}`).not.toContain('do-not-echo');
  });
});

describe('clé de page', () => {
  it.each([
    ['/mg', '/'],
    ['/mg/', '/'],
    ['/fr/olona', '/olona'],
    ['/en/sampana/sa?x=1#y', '/sampana/sa'],
    ['/olona', '/olona'],
    ['/pt-BR/jobily', '/jobily'],
    ['/', '/'],
    ['', '/'],
  ])('« %s » devient « %s »', (path, key) => expect(pageKey(path)).toBe(key));
  it('borne la longueur', () => expect(pageKey(`/mg/${'a'.repeat(300)}`).length).toBeLessThanOrEqual(120));
});
