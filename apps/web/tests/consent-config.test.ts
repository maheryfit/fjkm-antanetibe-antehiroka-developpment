import { describe, expect, it } from 'vitest';
import { parseWebEnv } from '../src/config/env';
import { contentSecurityPolicy } from '../src/lib/csp';

const valid = { API_INTERNAL_URL: 'http://api.test/api/v1', REVALIDATE_SECRET: 'test-only-secret', NEXT_PUBLIC_SITE_URL: 'http://web.test', NEXT_PUBLIC_DEFAULT_LOCALE: 'mg' };
const base = { nonce: 'abc', mediaHost: 'media.test', development: false };
const directive = (policy: string, name: string) => policy.split('; ').find((part) => part.startsWith(`${name} `)) ?? '';

describe('configuration de la mesure d’audience', () => {
  it('par défaut : aucune mesure, consentement exigé', () => {
    expect(parseWebEnv(valid).analytics).toEqual({
      measurementId: undefined,
      consentRequired: true,
      cookie: { name: 'fjkm_consent', days: 180 },
      buttonEvent: 'button_click',
      buttonParam: 'button_name',
    });
  });
  it('lit l’identifiant de mesure et le consentement', () => {
    expect(parseWebEnv({ ...valid, NEXT_PUBLIC_GA4_MEASUREMENT_ID: 'G-ABC123XYZ9', NEXT_PUBLIC_CONSENT_REQUIRED: 'false' }).analytics).toMatchObject({ measurementId: 'G-ABC123XYZ9', consentRequired: false });
  });
  it('lit le conteneur Google Tag Manager', () => {
    expect(parseWebEnv({ ...valid, NEXT_PUBLIC_GTM_CONTAINER_ID: 'GTM-NVTXL2NZ' }).analytics).toMatchObject({ gtmId: 'GTM-NVTXL2NZ' });
    expect(parseWebEnv(valid).analytics.gtmId).toBeUndefined();
  });
  it.each(['G-ABC123XYZ9', 'gtm-nvtxl2nz', 'GTM-', 'GTM-AB', 'GTM-NVTXL2NZ99999', 'GTM-NV TX', 'https://x.test'])('refuse le conteneur « %s »', (id) => {
    expect(() => parseWebEnv({ ...valid, NEXT_PUBLIC_GTM_CONTAINER_ID: id })).toThrow(/NEXT_PUBLIC_GTM_CONTAINER_ID/);
  });
  it.each(['UA-12345-1', 'G-', 'g-abc123', 'G-abc 123', 'https://x.test'])('refuse l’identifiant « %s »', (id) => {
    expect(() => parseWebEnv({ ...valid, NEXT_PUBLIC_GA4_MEASUREMENT_ID: id })).toThrow(/NEXT_PUBLIC_GA4_MEASUREMENT_ID/);
  });
  it('borne le cookie de choix', () => {
    expect(() => parseWebEnv({ ...valid, NEXT_PUBLIC_CONSENT_COOKIE_DAYS: '9999' })).toThrow(/NEXT_PUBLIC_CONSENT_COOKIE_DAYS/);
    expect(() => parseWebEnv({ ...valid, NEXT_PUBLIC_CONSENT_COOKIE_NAME: 'a b;' })).toThrow(/NEXT_PUBLIC_CONSENT_COOKIE_NAME/);
  });
  it('refuse un nom d’évènement invalide', () => {
    expect(() => parseWebEnv({ ...valid, NEXT_PUBLIC_ANALYTICS_BUTTON_EVENT_NAME: 'Clic Bouton' })).toThrow(/NEXT_PUBLIC_ANALYTICS_BUTTON_EVENT_NAME/);
  });
});

describe('politique de contenu et mesure', () => {
  it('un conteneur GTM ouvre les mêmes hôtes de Google qu’un identifiant GA4, sans « unsafe-inline » pour les scripts', () => {
    const policy = contentSecurityPolicy({ ...base, gtmId: 'GTM-NVTXL2NZ' });
    expect(directive(policy, 'script-src')).toContain('https://*.googletagmanager.com');
    expect(directive(policy, 'script-src')).toContain("'nonce-abc'");
    expect(directive(policy, 'connect-src')).toContain('https://*.google-analytics.com');
    expect(directive(policy, 'script-src')).not.toContain("'unsafe-inline'");
  });
  it('n’ouvre aucun hôte de Google sans identifiant de mesure', () => {
    expect(contentSecurityPolicy(base)).not.toMatch(/google-analytics|googletagmanager|analytics.google/);
  });
  it('avec un identifiant, n’ouvre que script, connexion et image vers Google, sans toucher au reste', () => {
    const policy = contentSecurityPolicy({ ...base, measurementId: 'G-ABC123XYZ9' });
    expect(directive(policy, 'script-src')).toContain('https://*.googletagmanager.com');
    expect(directive(policy, 'script-src')).toContain("'nonce-abc'");
    expect(directive(policy, 'connect-src')).toMatch(/google-analytics\.com.*analytics\.google\.com/);
    expect(directive(policy, 'img-src')).toContain('https://*.google-analytics.com');
    for (const name of ['default-src', 'style-src', 'font-src', 'frame-src', 'frame-ancestors', 'object-src']) expect(directive(policy, name)).not.toMatch(/google-analytics|googletagmanager/);
    expect(policy).not.toContain("'unsafe-inline' https://");
    expect(directive(policy, 'script-src')).not.toContain("'unsafe-inline'");
    expect(directive(policy, 'script-src')).not.toContain("'unsafe-eval'");
  });
});
