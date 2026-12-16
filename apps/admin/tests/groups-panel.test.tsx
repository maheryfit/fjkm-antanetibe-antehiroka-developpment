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
import { GroupsPanel } from '../src/features/content/GroupsPanel';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.groups;
const server = setupServer();

let groups: { id: string; slug: string; title: string }[];
let calls: { method: string; path: string; body: unknown }[];
let refuse: boolean;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  calls = [];
  refuse = false;
  groups = [
    { id: 'g1', slug: 'mpitantara', title: 'Mpitantara' },
    { id: 'g2', slug: 'komity', title: 'Komity' },
  ];
  const record = async (request: Request) => calls.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body: await request.clone().json().catch(() => undefined) });
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: { olona: { view: true, edit: true } }, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/groups`, () => HttpResponse.json({ data: groups })),
    http.post(`${BASE}/groups`, async ({ request }) => {
      await record(request);
      const title = (calls.at(-1)?.body as { title: string }).title;
      groups = [...groups, { id: 'g9', slug: 'neuf', title }];
      return HttpResponse.json({ data: { id: 'g9', slug: 'neuf', title } }, { status: 201 });
    }),
    http.patch(`${BASE}/groups/:id`, async ({ request, params }) => {
      await record(request);
      return HttpResponse.json({ data: { id: params.id, slug: 'x', title: 'x' } });
    }),
    http.delete(`${BASE}/groups/:id`, async ({ request, params }) => {
      await record(request);
      if (refuse) return HttpResponse.json({ type: 'about:blank', title: 'Group in use.', status: 409, code: 'GROUP_IN_USE' }, { status: 409 });
      groups = groups.filter((group) => group.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const open = (canEdit = true) => {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-groups')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <GroupsPanel canEdit={canEdit} />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const field = (label: string) => screen.findByLabelText(label);

describe('groupes de personnes', () => {
  it('montre chaque groupe', async () => {
    open();
    expect(((await field(l.name.replace('{n}', '1'))) as HTMLInputElement).value).toBe('Mpitantara');
    expect(((await field(l.name.replace('{n}', '2'))) as HTMLInputElement).value).toBe('Komity');
  });

  it('renomme un groupe, le bouton n’apparaît qu’après une saisie', async () => {
    open();
    await field(l.name.replace('{n}', '1'));
    expect(screen.queryByRole('button', { name: `${l.save} 1` })).toBeNull();
    fireEvent.change(await field(l.name.replace('{n}', '1')), { target: { value: 'Mpanompo' } });
    fireEvent.click(screen.getByRole('button', { name: `${l.save} 1` }));
    expect(await screen.findByText(l.saved)).toBeTruthy();
    expect(calls[0]).toEqual({ method: 'PATCH', path: '/groups/g1', body: { title: 'Mpanompo' } });
  });

  it('ajoute un groupe, et le bouton reste inactif sans nom', async () => {
    open();
    const add = (await screen.findByRole('button', { name: l.add })) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(await field(l.newGroup), { target: { value: ' Zatovo ' } });
    fireEvent.click(add);
    expect(await screen.findByText(l.created)).toBeTruthy();
    expect(calls[0]).toEqual({ method: 'POST', path: '/groups', body: { title: 'Zatovo' } });
    expect(await field(l.name.replace('{n}', '3'))).toBeTruthy();
  });

  it('échange la place de deux groupes voisins', async () => {
    open();
    await field(l.name.replace('{n}', '1'));
    expect((screen.getByRole('button', { name: `${l.moveUp} 1` }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: `${l.moveDown} 1` }));
    await screen.findByText(l.moved);
    expect(calls).toEqual([
      { method: 'PATCH', path: '/groups/g1', body: { sortOrder: 1 } },
      { method: 'PATCH', path: '/groups/g2', body: { sortOrder: 0 } },
    ]);
  });

  it('ne supprime qu’après confirmation, et dit pourquoi quand le groupe a des personnes', async () => {
    open();
    await field(l.name.replace('{n}', '2'));
    fireEvent.click(screen.getByRole('button', { name: `${l.remove} 2` }));
    expect(calls).toHaveLength(0);
    refuse = true;
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: l.remove }));
    expect(await screen.findByText(fr.common.errors.GROUP_IN_USE)).toBeTruthy();
    refuse = false;
    fireEvent.click(screen.getByRole('button', { name: `${l.remove} 2` }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: l.remove }));
    expect(await screen.findByText(l.removed)).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText(l.name.replace('{n}', '2'))).toBeNull());
  });

  it('en lecture seule, le texte s’affiche sans aucune action', async () => {
    open(false);
    expect(await screen.findByText('Komity')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
