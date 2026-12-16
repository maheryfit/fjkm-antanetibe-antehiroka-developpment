import { loadMessages } from '@fjkm/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { HISTORY_VALUE_MAX } from '../src/config/history';
import { HistoryPanel } from '../src/features/content/HistoryPanel';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.content.history;
const server = setupServer();

let permissions: Record<string, Record<string, boolean>>;
let requests: URL[];
let entries: unknown[];
let total: number;

const entry = (id: string, extra: object = {}) => ({ id, ts: '2026-12-10T08:30:00.000Z', userId: '2', userName: 'Rasoa', action: 'update', entity: 'persons', entityId: '7', changes: null, ip: null, requestId: null, ...extra });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  permissions = { logs: { view: true }, olona: { view: true } };
  requests = [];
  entries = [];
  total = 0;
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/audit`, ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json({ data: entries, meta: { page: 1, pageSize: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) } });
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const show = () => {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-history')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <HistoryPanel entity="persons" entityId="7" version={3} />
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const toggle = async () => fireEvent.click(await screen.findByText(l.title));

describe('historique d’une fiche', () => {
  it('ne lit rien tant qu’il est fermé, puis demande l’audit de cette fiche, sans limite de période', async () => {
    show();
    await screen.findByText(l.title);
    expect(requests).toHaveLength(0);
    await toggle();
    await waitFor(() => expect(requests).toHaveLength(1));
    const params = requests[0]?.searchParams;
    expect([params?.get('entity'), params?.get('entityId'), params?.get('range'), params?.get('page')]).toEqual(['persons', '7', '0', '1']);
    expect(await screen.findByText(l.none)).toBeTruthy();
  });

  it('montre qui a fait quoi, avec avant et après, « Système » sans auteur et les actions inconnues telles quelles', async () => {
    entries = [
      entry('3', { action: 'publish' }),
      entry('2', { changes: { roleLabel: ['Pasteur', 'Pasteur principal'], note: [null, 'Nouvelle'] } }),
      entry('1', { userName: null, action: 'archive', changes: { purged: 3 } }),
    ];
    total = 3;
    show();
    await toggle();
    expect(await screen.findByText(/Publication/)).toBeTruthy();
    expect(screen.getByText(l.change.replace('{field}', 'roleLabel').replace('{before}', 'Pasteur').replace('{after}', 'Pasteur principal'))).toBeTruthy();
    expect(screen.getByText(l.change.replace('{field}', 'note').replace('{before}', l.empty).replace('{after}', 'Nouvelle'))).toBeTruthy();
    expect(screen.getByText(new RegExp(`${l.system} · archive`))).toBeTruthy();
    expect(screen.getByText(l.changeValue.replace('{field}', 'purged').replace('{value}', '3'))).toBeTruthy();
    expect(screen.getAllByText(/Rasoa/)).toHaveLength(2);
  });

  it('coupe les valeurs trop longues', async () => {
    const long = 'x'.repeat(HISTORY_VALUE_MAX + 20);
    entries = [entry('1', { changes: { note: ['court', long] } })];
    total = 1;
    show();
    await toggle();
    expect(await screen.findByText(l.change.replace('{field}', 'note').replace('{before}', 'court').replace('{after}', `${'x'.repeat(HISTORY_VALUE_MAX)}…`))).toBeTruthy();
  });

  it('passe à la page suivante', async () => {
    entries = [entry('1')];
    total = 25;
    show();
    await toggle();
    await screen.findByText(/Rasoa/);
    fireEvent.click(screen.getByRole('button', { name: fr.admin.pagination.next }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('page')).toBe('2'));
  });

  it('n’apparaît pas sans le droit de lire les journaux', async () => {
    permissions = { olona: { view: true } };
    show();
    await waitFor(() => expect(screen.queryByText(l.title)).toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(l.title)).toBeNull();
    expect(requests).toHaveLength(0);
  });
});
