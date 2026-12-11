import { loadMessages } from '@fjkm/i18n';
import { Toaster } from '@fjkm/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('chart.js', () => {
  class Chart {
    static register = vi.fn();
    destroy = vi.fn();
  }
  const element = vi.fn();
  return { Chart, ArcElement: element, BarElement: element, LineElement: element, PointElement: element, CategoryScale: element, LinearScale: element, PieController: element, BarController: element, LineController: element, Tooltip: element, Legend: element, Filler: element };
});

import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { MonitoringPage } from '../src/features/monitoring/MonitoringPage';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const m = fr.admin.monitor;
const server = setupServer();
const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
const settings = { thresholds: { slowMs: 1000, uptimeMin: 99.5, sslDays: 14 }, alerts: { enabled: false, emails: [] as string[] } };
const check = {
  key: 'web',
  name: 'Pejy fandraisana',
  kind: 'http',
  target: 'https://example.test/',
  enabled: true,
  uptime30d: 99.1,
  last: { ts: '2026-12-10T08:00:00.000Z', status: 'degraded', responseMs: 1400, httpStatus: 200, sslDaysLeft: 40, error: 'slow:1400' },
};

let asked: string[];
let saved: { body: unknown; ifMatch: string | null }[];
let edit: boolean;
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  asked = [];
  saved = [];
  edit = true;
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: { monitor: { view: true, edit } }, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/monitoring/summary`, () =>
      HttpResponse.json({ data: { status: 'degraded', uptime30d: 99.1, previousUptime30d: 99.9, avgMs: 420, previousAvgMs: 400, p95Ms: 900, sslDaysLeft: 40, downMinutes: 15, lastCheckedAt: '2026-12-10T08:00:00.000Z' } }),
    ),
    http.get(`${BASE}/monitoring/days`, () => HttpResponse.json({ data: [{ date: '2026-12-10', status: 'down', downMinutes: 15, avgMs: 420 }] })),
    http.get(`${BASE}/monitoring/response-times`, ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json({ data: { slowMs: 1000, points: [{ ts: '2026-12-10T08:00:00.000Z', ms: 420 }] } });
    }),
    http.get(`${BASE}/monitoring/checks`, () => HttpResponse.json({ data: [check] })),
    http.get(`${BASE}/monitoring/incidents`, () =>
      HttpResponse.json({ data: [{ id: '1', checkKey: 'web', checkName: 'Pejy fandraisana', severity: 'down', summary: 'status:500', startedAt: '2026-12-09T08:00:00.000Z', endedAt: '2026-12-09T08:20:00.000Z', alertedAt: null }], meta }),
    ),
    http.get(`${BASE}/monitoring/settings`, () => HttpResponse.json({ data: settings, meta: { version: 5 } })),
    http.put(`${BASE}/monitoring/settings`, async ({ request }) => {
      saved.push({ body: await request.json(), ifMatch: request.headers.get('if-match') });
      return HttpResponse.json({ data: settings, meta: { version: 6 } });
    }),
    http.post(`${BASE}/monitoring/checks/web/run`, () => (asked.push('run'), HttpResponse.json({ data: check }))),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const open = () => {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-monitor')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <MonitoringPage />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};

describe('supervision', () => {
  it('annonce l’état, montre les cibles et les incidents, et relance une vérification', async () => {
    open();
    expect(await screen.findByText(m.banner.degraded)).toBeTruthy();
    const checks = await screen.findByRole('table', { name: m.checks });
    expect(within(checks).getByText(m.status.degraded)).toBeTruthy();
    const incidents = await screen.findByRole('table', { name: m.incidents });
    expect(within(incidents).getByText('réponse HTTP 500')).toBeTruthy();
    fireEvent.click(within(checks).getByRole('button', { name: m.run }));
    await waitFor(() => expect(asked).toContain('run'));
  });

  it('change la période de la courbe', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: m.range['7d'] }));
    await waitFor(() => expect(asked).toContain('?range=7d'));
  });

  it('refuse un seuil hors bornes, puis enregistre avec la version lue', async () => {
    open();
    const slow = await screen.findByLabelText(m.slowMs);
    fireEvent.change(slow, { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: m.save }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(saved).toHaveLength(0);
    fireEvent.change(slow, { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText(m.emails), { target: { value: 'garde@example.test' } });
    fireEvent.click(screen.getByLabelText(m.enabled));
    fireEvent.click(screen.getByRole('button', { name: m.save }));
    await waitFor(() =>
      expect(saved).toEqual([{ ifMatch: '"5"', body: { thresholds: { ...settings.thresholds, slowMs: 800 }, alerts: { enabled: true, emails: ['garde@example.test'] } } }]),
    );
  });

  it('en lecture seule sans monitor:edit', async () => {
    edit = false;
    open();
    await screen.findByRole('table', { name: m.checks });
    expect(screen.queryByRole('button', { name: m.run })).toBeNull();
    expect(screen.queryByRole('button', { name: m.save })).toBeNull();
  });
});
