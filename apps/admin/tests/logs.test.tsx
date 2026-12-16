import { loadMessages } from '@fjkm/i18n';
import { Toaster } from '@fjkm/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { LogsPage } from '../src/features/logs/LogsPage';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.logs;
const server = setupServer();
const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };

let asked: URL[];
let resolved: unknown[];
let edit: boolean;
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  asked = [];
  resolved = [];
  edit = true;
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: { logs: { view: true, edit } }, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/logs/connections`, ({ request }) => {
      asked.push(new URL(request.url));
      return HttpResponse.json({ data: [{ id: '1', ts: '2026-12-09T08:00:00.000Z', email: 'rakoto@fjkm.test', userName: 'Rakoto', event: 'failed', ip: '10.0.0.2', country: null, city: null, userAgent: 'Firefox', reason: null }], meta });
    }),
    http.get(`${BASE}/logs/errors`, ({ request }) => {
      asked.push(new URL(request.url));
      return HttpResponse.json({ data: [{ id: '7', source: 'api', level: 'error', code: 500, path: '/persons/:id', message: 'Table ? missing', stack: '    at run (a.ts:1)', occurrences: 3, firstSeenAt: '2026-12-01T08:00:00.000Z', lastSeenAt: '2026-12-09T08:00:00.000Z', resolvedAt: null }], meta });
    }),
    http.get(`${BASE}/audit`, ({ request }) => {
      asked.push(new URL(request.url));
      return HttpResponse.json({
        data: [
          { id: '9', ts: '2026-12-10T09:00:00.000Z', userId: '2', userName: 'Rasoa', action: 'update', entity: 'persons', entityId: '7', changes: { roleLabel: ['Pasteur', 'Pasteur principal'] }, ip: null, requestId: null },
          { id: '8', ts: '2026-12-10T08:00:00.000Z', userId: null, userName: null, action: 'purge', entity: 'places', entityId: null, changes: { purged: 3 }, ip: null, requestId: null },
        ],
        meta: { ...meta, total: 2 },
      });
    }),
    http.patch(`${BASE}/logs/errors/7`, async ({ request }) => (resolved.push(await request.json()), HttpResponse.json({ data: { id: '7', resolvedAt: '2026-12-10T08:00:00.000Z' } }))),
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
      <AuthProvider api={api} channel={createSessionChannel('canal-logs')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <LogsPage />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};

describe('journaux', () => {
  it('montre les connexions des 30 derniers jours, filtre et propose l’export avec les mêmes filtres', async () => {
    open();
    expect(await screen.findByText('rakoto@fjkm.test')).toBeTruthy();
    expect(within(screen.getByRole('table')).getByText(l.event.failed)).toBeTruthy();
    expect(asked[0]?.searchParams.get('range')).toBe('30');
    fireEvent.change(screen.getByLabelText(l.search), { target: { value: 'rakoto' } });
    fireEvent.change(screen.getByLabelText(l.period), { target: { value: '7' } });
    await waitFor(() => expect(asked.at(-1)?.searchParams.get('q')).toBe('rakoto'));
    const link = screen.getByRole('link', { name: l.export }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/api/v1/logs/connections/export?range=7&q=rakoto');
    expect(link.hasAttribute('download')).toBe(true);
  });
  it('montre les erreurs avec leurs occurrences et les marque résolues', async () => {
    open();
    fireEvent.click(await screen.findByRole('tab', { name: l.errors }));
    expect(await screen.findByText('Table ? missing')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: l.resolve }));
    await waitFor(() => expect(resolved).toEqual([{ resolved: true }]));
  });
  it('ne montre pas les connexions sous les colonnes des erreurs pendant le chargement', async () => {
    server.use(http.get(`${BASE}/logs/errors`, () => new Promise<never>(() => {})));
    open();
    await screen.findByText('rakoto@fjkm.test');
    fireEvent.click(screen.getByRole('tab', { name: l.errors }));
    expect(screen.queryByRole('table')).toBeNull();
  });
  it('ne propose pas de résoudre sans logs:edit', async () => {
    edit = false;
    open();
    fireEvent.click(await screen.findByRole('tab', { name: l.errors }));
    await screen.findByText('Table ? missing');
    expect(screen.queryByRole('button', { name: l.resolve })).toBeNull();
  });
  describe('onglet audit', () => {
    const h = fr.admin.content.history;
    const openAudit = async () => {
      open();
      fireEvent.click(await screen.findByRole('tab', { name: l.audit }));
      await screen.findByText('Pasteur → Pasteur principal', { exact: false });
    };

    it('liste qui a fait quoi sur quelle fiche, avec avant et après, « Système » sans auteur et l’action telle quelle si inconnue', async () => {
      await openAudit();
      const table = screen.getByRole('table');
      expect(within(table).getByText('Rasoa')).toBeTruthy();
      expect(within(table).getByText(h.action.update)).toBeTruthy();
      expect(within(table).getByText('persons #7')).toBeTruthy();
      expect(within(table).getByText(h.change.replace('{field}', 'roleLabel').replace('{before}', 'Pasteur').replace('{after}', 'Pasteur principal'))).toBeTruthy();
      expect(within(table).getByText(h.system)).toBeTruthy();
      expect(within(table).getByText('purge')).toBeTruthy();
      expect(within(table).getByText('places')).toBeTruthy();
    });

    it('lit /audit sur 30 jours, sans export ni filtres de colonnes, et envoie la zone de recherche comme entité', async () => {
      await openAudit();
      expect(asked.at(-1)?.pathname).toBe('/api/v1/audit');
      expect(asked.at(-1)?.searchParams.get('range')).toBe('30');
      expect(screen.queryByRole('link', { name: l.export })).toBeNull();
      expect(screen.queryByLabelText(l.column.event)).toBeNull();
      fireEvent.change(screen.getByLabelText(l.entityFilter), { target: { value: 'persons' } });
      await waitFor(() => expect(asked.at(-1)?.searchParams.get('entity')).toBe('persons'));
      expect(asked.at(-1)?.searchParams.get('q')).toBeNull();
    });

    it('vide la recherche en changeant d’onglet : un mot cherché ailleurs ne devient pas un filtre d’entité', async () => {
      open();
      fireEvent.change(await screen.findByLabelText(l.search), { target: { value: 'rakoto' } });
      await waitFor(() => expect(asked.at(-1)?.searchParams.get('q')).toBe('rakoto'));
      fireEvent.click(screen.getByRole('tab', { name: l.audit }));
      await screen.findByText('Pasteur → Pasteur principal', { exact: false });
      expect(asked.at(-1)?.searchParams.get('entity')).toBeNull();
      expect((screen.getByLabelText(l.entityFilter) as HTMLInputElement).value).toBe('');
    });
  });
});
