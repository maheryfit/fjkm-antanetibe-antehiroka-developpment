// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type Report = (metric: { name: string; value: number; id: string; rating?: string }) => void;
let report: Report;
vi.mock('next/web-vitals', () => ({ useReportWebVitals: (callback: Report) => void (report = callback) }));

import { WebVitals } from '../src/consent/WebVitals';
import { contentSecurityPolicy } from '../src/lib/csp';
import { bindTracker } from '../src/lib/track';

const base = { nonce: 'abc', mediaHost: 'media.test', development: false };
const connect = (policy: string) => policy.split('; ').find((part) => part.startsWith('connect-src')) ?? '';

afterEach(() => {
  bindTracker(null);
  cleanup();
});

describe('politique de contenu et suivi des erreurs', () => {
  it('n’ouvre que l’hôte du DSN configuré, sans sa clé', () => {
    expect(connect(contentSecurityPolicy(base))).toBe("connect-src 'self'");
    expect(connect(contentSecurityPolicy({ ...base, sentryDsn: 'https://cle@sentry.example.org/7' }))).toBe("connect-src 'self' https://sentry.example.org");
  });
});

describe('mesure des performances réelles', () => {
  it('envoie les indicateurs web à la mesure d’audience, pas les chronos internes de Next', () => {
    const sent: unknown[] = [];
    render(<WebVitals />);
    report({ name: 'LCP', value: 1200.4, id: 'a', rating: 'good' });
    // Sans accord, aucun envoyeur n'est branché : rien ne part.
    bindTracker((name, params) => void sent.push([name, params]));
    report({ name: 'Next.js-hydration', value: 10, id: 'b' });
    report({ name: 'CLS', value: 0.123, id: 'c', rating: 'poor' });
    expect(sent).toEqual([['web_vitals', { metric_name: 'CLS', value: 123, metric_id: 'c', metric_rating: 'poor' }]]);
  });
});
