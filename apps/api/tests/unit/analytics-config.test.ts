import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ConfigError } from '../../src/config/env.js';
import { testConfig } from '../helpers/config.js';

const PRIVATE_KEY = '-----BEGIN PRIVATE KEY-----\nTEST-ONLY-NOT-A-REAL-KEY\n-----END PRIVATE KEY-----\n';
const account = { client_email: 'sync@project.iam.test', private_key: PRIVATE_KEY, token_uri: 'http://127.0.0.1:1/token' };
const encode = (value: unknown) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64');
const withGa4 = (extra: Record<string, string> = {}) => ({ GA4_PROPERTY_ID: '123456789', GA4_SERVICE_ACCOUNT_JSON_B64: encode(account), ...extra });

describe('configuration de la mesure d’audience', () => {
  it('sans propriété ni clé, la mesure n’est pas configurée et les valeurs par défaut s’appliquent', () => {
    const { analytics } = testConfig();
    expect(analytics).toMatchObject({ configured: false, timeoutMs: 15_000, syncWindowDays: 7, buttonEvent: 'button_click', buttonParam: 'button_name' });
    expect(analytics.propertyId).toBeUndefined();
    expect(analytics.credentials).toBeUndefined();
  });
  it('lit la propriété et la clé du compte de service', () => {
    const { analytics } = testConfig(withGa4({ ANALYTICS_TIMEOUT_MS: '5000', ANALYTICS_SYNC_WINDOW_DAYS: '3' }));
    expect(analytics).toMatchObject({ configured: true, propertyId: '123456789', timeoutMs: 5000, syncWindowDays: 3 });
    expect(analytics.credentials).toMatchObject({ clientEmail: account.client_email, privateKey: PRIVATE_KEY, tokenUri: account.token_uri });
  });
  it('garde la clé hors de toute sérialisation de la configuration', () => {
    const config = testConfig(withGa4());
    expect(JSON.stringify(config)).not.toContain('TEST-ONLY-NOT-A-REAL-KEY');
    expect(JSON.stringify(config.analytics)).not.toContain(account.client_email);
    expect(Object.keys(config.analytics)).not.toContain('credentials');
  });
  it.each([
    ['base64 illisible', { GA4_SERVICE_ACCOUNT_JSON_B64: '%%%pas-du-base64%%%' }],
    ['JSON invalide', { GA4_SERVICE_ACCOUNT_JSON_B64: encode('{pas du json') }],
    ['clé sans client_email', { GA4_SERVICE_ACCOUNT_JSON_B64: encode({ private_key: PRIVATE_KEY }) }],
    ['clé sans private_key', { GA4_SERVICE_ACCOUNT_JSON_B64: encode({ client_email: account.client_email }) }],
  ])('refuse %s sans répéter la valeur', (_name, override) => {
    const value = Object.values(override)[0] ?? '';
    const attempt = () => testConfig(withGa4(override));
    expect(attempt).toThrow(ConfigError);
    try {
      attempt();
    } catch (error) {
      const message = String((error as Error).message);
      expect(message).toContain('GA4_SERVICE_ACCOUNT_JSON_B64');
      expect(message).not.toContain(value);
      expect(message).not.toContain('TEST-ONLY-NOT-A-REAL-KEY');
    }
  });
  it('exige la propriété et la clé ensemble, et un numéro de propriété', () => {
    expect(() => testConfig({ GA4_PROPERTY_ID: '123456789' })).toThrow(/GA4_PROPERTY_ID.*GA4_SERVICE_ACCOUNT_JSON_B64/);
    expect(() => testConfig({ GA4_SERVICE_ACCOUNT_JSON_B64: encode(account) })).toThrow(/GA4_PROPERTY_ID.*GA4_SERVICE_ACCOUNT_JSON_B64/);
    expect(() => testConfig(withGa4({ GA4_PROPERTY_ID: 'properties/12' }))).toThrow(/GA4_PROPERTY_ID/);
  });
  it('accepte la valeur de .env.example pour la synchronisation nocturne', () => {
    const text = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8');
    const value = (/^ANALYTICS_SYNC_CRON=(.*)$/m.exec(text)?.[1] ?? '').trim().replaceAll('"', '');
    expect(value).not.toBe('');
    expect(testConfig({ ANALYTICS_SYNC_CRON: value }).analytics.syncCron).toBe(value);
    expect(() => testConfig({ ANALYTICS_SYNC_CRON: 'pas un cron' })).toThrow(/ANALYTICS_SYNC_CRON/);
  });
  it('borne la fenêtre de synchronisation et les noms d’évènement', () => {
    expect(() => testConfig({ ANALYTICS_SYNC_WINDOW_DAYS: '0' })).toThrow(/ANALYTICS_SYNC_WINDOW_DAYS/);
    expect(() => testConfig({ ANALYTICS_SYNC_WINDOW_DAYS: '400' })).toThrow(/ANALYTICS_SYNC_WINDOW_DAYS/);
    expect(() => testConfig({ ANALYTICS_BUTTON_EVENT_NAME: 'Bouton Clic!' })).toThrow(/ANALYTICS_BUTTON_EVENT_NAME/);
  });
  it('laisse les adresses de Google se remplacer (tests) mais garde celles de Google par défaut', () => {
    expect(testConfig().analytics.apiBaseUrl).toBe('https://analyticsdata.googleapis.com');
    expect(testConfig({ GA4_API_BASE_URL: 'http://127.0.0.1:9' }).analytics.apiBaseUrl).toBe('http://127.0.0.1:9');
  });
});
