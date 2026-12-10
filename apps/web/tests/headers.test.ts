import { describe, expect, it } from 'vitest';
import config from '../next.config';

const headers = async () => {
  const rules = (await config.headers?.()) ?? [];
  return { source: rules[0]?.source, values: Object.fromEntries(rules.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value]))) };
};

describe('en-têtes de sécurité (AUTHENTICATION & SECURITY §9.1)', () => {
  it('s’appliquent à toutes les adresses', async () => {
    expect((await headers()).source).toBe('/:path*');
  });
  it('portent les valeurs du document', async () => {
    expect((await headers()).values).toMatchObject({
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
    });
  });
  it('gardent une politique statique pour ce que le proxy ne voit pas (routes /api, fichiers, adresses à point)', async () => {
    expect((await headers()).values['Content-Security-Policy']).toBe("frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");
  });
});
