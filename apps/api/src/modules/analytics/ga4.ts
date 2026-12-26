import { MS_PER_SECOND } from '@fjkm/contracts';
import { SignJWT, importPKCS8 } from 'jose';
import { z } from 'zod';
import { defaults } from '../../config/defaults.js';
import type { Config } from '../../config/env.js';
import { DIMENSION_KEY_MAX_LENGTH } from '../../db/schema/analytics-metrics.js';
import { HTTP_STATUS } from '../../lib/http-status.js';

export type Ga4Code =
  'GA4_NOT_CONFIGURED' | 'GA4_AUTH' | 'GA4_QUOTA' | 'GA4_TIMEOUT' | 'GA4_UNAVAILABLE' | 'GA4_BAD_RESPONSE';

const MESSAGES: Record<Ga4Code, string> = {
  GA4_NOT_CONFIGURED: 'GA4 is not configured',
  GA4_AUTH: 'GA4 refused the service account',
  GA4_QUOTA: 'GA4 quota exceeded',
  GA4_TIMEOUT: 'GA4 did not answer in time',
  GA4_UNAVAILABLE: 'GA4 is unavailable',
  GA4_BAD_RESPONSE: 'GA4 returned an unreadable answer',
};

/** Message fixe par code : jamais le corps de GA4, le jeton ni la clé. */
export class Ga4Error extends Error {
  /** `status` : le code HTTP de GA4 quand l'erreur vient de sa réponse (jamais son corps). */
  constructor(
    readonly code: Ga4Code,
    readonly status?: number,
  ) {
    super(MESSAGES[code]);
    this.name = 'Ga4Error';
  }
}

export interface DateRange {
  from: string;
  to: string;
}
export interface Ga4Row {
  /** `YYYY-MM-DD`, jour de la propriété GA4. */
  date: string;
  key: string;
  value: number;
}
export interface AnalyticsSource {
  visitors(range: DateRange): Promise<Ga4Row[]>;
  visitorsByCountry(range: DateRange): Promise<Ga4Row[]>;
  pageViews(range: DateRange): Promise<Ga4Row[]>;
  buttonClicks(range: DateRange): Promise<Ga4Row[]>;
  /** Secondes d'engagement de tous les visiteurs, par jour (clé vide). */
  engagement(range: DateRange): Promise<Ga4Row[]>;
  /** Secondes d'engagement par page et par jour. */
  pageEngagement(range: DateRange): Promise<Ga4Row[]>;
  /** Utilisateurs actifs par page et par jour : le diviseur du temps moyen d'une page. */
  pageUsers(range: DateRange): Promise<Ga4Row[]>;
}

const reportSchema = z.object({
  rows: z
    .array(
      z.object({
        dimensionValues: z.array(z.object({ value: z.string() })),
        metricValues: z.array(z.object({ value: z.string() })).min(1),
      }),
    )
    .optional(),
  rowCount: z.number().int().optional(),
});
const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() });

/** `/mg/olona?x=1` et `/fr/olona/` comptent pour la même page : `/olona`. */
export function pageKey(path: string): string {
  const bare = (path.split(/[?#]/)[0] ?? '').replace(/^\/[a-z]{2,3}(-[A-Za-z0-9]+)?(?=\/|$)/, '').replace(/\/+$/, '');
  return (bare.startsWith('/') ? bare : `/${bare}`).slice(0, DIMENSION_KEY_MAX_LENGTH);
}

const isoDay = (raw: string): string => {
  if (!/^[0-9]{8}$/.test(raw)) throw new Ga4Error('GA4_BAD_RESPONSE');
  return raw.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
};

const failureOf = (status: number): Ga4Code => {
  if (status === HTTP_STATUS.unauthorized || status === HTTP_STATUS.forbidden) return 'GA4_AUTH';
  if (status === HTTP_STATUS.tooManyRequests) return 'GA4_QUOTA';
  return status >= HTTP_STATUS.serverError ? 'GA4_UNAVAILABLE' : 'GA4_BAD_RESPONSE';
};

/** Lecture de la Data API de GA4 en REST, avec l'assertion JWT d'un compte de service (aucun SDK). */
export function createGa4Source(
  config: Config['analytics'],
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
): AnalyticsSource {
  let token: { value: string; renewAt: number } | undefined;

  const call = async (url: string, init: RequestInit): Promise<Response> => {
    try {
      return await fetcher(url, { ...init, signal: AbortSignal.timeout(config.timeoutMs) });
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      throw new Ga4Error(timedOut ? 'GA4_TIMEOUT' : 'GA4_UNAVAILABLE');
    }
  };

  const accessToken = async (): Promise<string> => {
    if (token && now() < token.renewAt) return token.value;
    const credentials = config.credentials;
    if (!credentials) throw new Ga4Error('GA4_NOT_CONFIGURED');
    let assertion: string;
    try {
      assertion = await new SignJWT({ scope: defaults.GA4_SCOPE })
        .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
        .setIssuer(credentials.clientEmail)
        .setSubject(credentials.clientEmail)
        .setAudience(credentials.tokenUri)
        .setIssuedAt()
        .setExpirationTime(`${config.assertionTtlSeconds}s`)
        .sign(await importPKCS8(credentials.privateKey, 'RS256'));
    } catch {
      throw new Ga4Error('GA4_AUTH');
    }
    const response = await call(credentials.tokenUri, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    if (!response.ok) throw new Ga4Error(response.status >= HTTP_STATUS.serverError ? 'GA4_UNAVAILABLE' : 'GA4_AUTH');
    const parsed = tokenSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new Ga4Error('GA4_BAD_RESPONSE');
    token = {
      value: parsed.data.access_token,
      renewAt: now() + (parsed.data.expires_in - config.tokenRenewMarginSeconds) * MS_PER_SECOND,
    };
    return token.value;
  };

  const report = async (
    range: DateRange,
    dimensions: string[],
    metric: string,
    extra: Record<string, unknown> = {},
  ): Promise<Ga4Row[]> => {
    if (!config.propertyId) throw new Ga4Error('GA4_NOT_CONFIGURED');
    const url = `${config.apiBaseUrl}/v1beta/properties/${config.propertyId}:runReport`;
    const rows: Ga4Row[] = [];
    for (let page = 0, offset = 0; page < config.reportMaxPages; page += 1) {
      const response = await call(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          dateRanges: [{ startDate: range.from, endDate: range.to }],
          dimensions: dimensions.map((name) => ({ name })),
          metrics: [{ name: metric }],
          limit: config.reportPageSize,
          offset,
          ...extra,
        }),
      });
      if (!response.ok) throw new Ga4Error(failureOf(response.status), response.status);
      const parsed = reportSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new Ga4Error('GA4_BAD_RESPONSE');
      for (const row of parsed.data.rows ?? []) {
        const value = Number(row.metricValues[0]?.value);
        if (!Number.isFinite(value)) throw new Ga4Error('GA4_BAD_RESPONSE');
        rows.push({
          date: isoDay(row.dimensionValues[0]?.value ?? ''),
          key: row.dimensionValues[1]?.value ?? '',
          value,
        });
      }
      offset += parsed.data.rows?.length ?? 0;
      if (!parsed.data.rows?.length || offset >= (parsed.data.rowCount ?? 0)) break;
    }
    return rows;
  };

  /** Une métrique par page : `/mg/olona` et `/fr/olona` s'additionnent sous `/olona`. */
  const byPage = async (range: DateRange, metric: string, round = false): Promise<Ga4Row[]> => {
    const totals = new Map<string, Ga4Row>();
    for (const row of await report(range, ['date', 'pagePath'], metric)) {
      const key = pageKey(row.key);
      const id = `${row.date}|${key}`;
      totals.set(id, { date: row.date, key, value: (totals.get(id)?.value ?? 0) + row.value });
    }
    // GA4 donne les durées en secondes décimales ; la base garde des entiers (arrondi après l'addition des langues).
    return [...totals.values()]
      .map((row) => (round ? { ...row, value: Math.round(row.value) } : row))
      .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  };

  return {
    visitors: (range) => report(range, ['date'], 'activeUsers'),
    visitorsByCountry: (range) => report(range, ['date', 'countryId'], 'activeUsers'),
    pageViews: (range) => byPage(range, 'screenPageViews'),
    async engagement(range) {
      return (await report(range, ['date'], 'userEngagementDuration')).map((row) => ({
        ...row,
        value: Math.round(row.value),
      }));
    },
    pageEngagement: (range) => byPage(range, 'userEngagementDuration', true),
    pageUsers: (range) => byPage(range, 'activeUsers'),
    buttonClicks: (range) =>
      report(range, ['date', `customEvent:${config.buttonParam}`], 'eventCount', {
        dimensionFilter: {
          filter: { fieldName: 'eventName', stringFilter: { matchType: 'EXACT', value: config.buttonEvent } },
        },
      }),
  };
}
