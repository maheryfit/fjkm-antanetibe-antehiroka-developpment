import { describe, expect, it } from 'vitest';
import { scrubTelemetry } from './observability.js';

describe('nettoyage des événements envoyés à Sentry', () => {
  it('ne laisse partir ni jeton d’URL, ni adresse e-mail, ni cookie, en-tête, corps ou personne', () => {
    const event = {
      message: "Duplicate entry 'rasoa@example.test' for key",
      user: { email: 'rasoa@example.test', ip_address: '10.0.0.1' },
      request: { url: 'https://admin.example.org/#/reset?token=abc123', headers: { cookie: 'x=1' }, cookies: { x: '1' }, data: { password: 'p' }, query_string: 'token=abc123' },
      breadcrumbs: [{ data: { from: '/#/invitation?token=abc123', to: '/#/login', url: '/api/v1/persons?q=Rakoto' } }],
      exception: { values: [{ value: 'refus pour token=abc123 de rasoa@example.test' }] },
      tags: { request_id: '01ABC' },
    };
    const clean = scrubTelemetry(event);
    const text = JSON.stringify(clean);
    expect(text).not.toMatch(/abc123|rasoa|Rakoto|10\.0\.0\.1|x=1|"password"/);
    expect(clean.request).toEqual({ url: 'https://admin.example.org/' });
    expect(clean.tags).toEqual({ request_id: '01ABC' });
    // L'événement d'origine n'est pas modifié.
    expect(event.request.query_string).toBe('token=abc123');
  });
});
