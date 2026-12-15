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
import { TimelinePanel } from '../src/features/content/TimelinePanel';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.timeline;
const server = setupServer();

let timeline: { key: string; title: string; categoryLabel: string; categories: { id: string; slug: string; label: string }[] };
let calls: { method: string; path: string; body: unknown }[];
let refuse: boolean;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  calls = [];
  refuse = false;
  timeline = {
    key: 'town-church',
    title: 'Ny fiainan’ny tanàna',
    categoryLabel: 'Sokajy',
    categories: [
      { id: 'c1', slug: 'tanana', label: 'Tànana' },
      { id: 'c2', slug: 'finoana', label: 'Finoana' },
    ],
  };
  const record = async (request: Request) => calls.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body: await request.clone().json().catch(() => undefined) });
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: { fiainana: { view: true, edit: true } }, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/timelines`, () => HttpResponse.json({ data: [timeline] })),
    http.patch(`${BASE}/timelines/town-church`, async ({ request }) => {
      await record(request);
      timeline = { ...timeline, ...((calls.at(-1)?.body as object) ?? {}) };
      return HttpResponse.json({ data: timeline });
    }),
    http.post(`${BASE}/timelines/town-church/categories`, async ({ request }) => {
      await record(request);
      const label = (calls.at(-1)?.body as { label: string }).label;
      timeline.categories = [...timeline.categories, { id: 'c9', slug: 'neuf', label }];
      return HttpResponse.json({ data: { id: 'c9', slug: 'neuf', label } }, { status: 201 });
    }),
    http.patch(`${BASE}/timelines/town-church/categories/:id`, async ({ request, params }) => {
      await record(request);
      return HttpResponse.json({ data: { id: params.id, slug: 'x', label: 'x' } });
    }),
    http.delete(`${BASE}/timelines/town-church/categories/:id`, async ({ request, params }) => {
      await record(request);
      if (refuse) return HttpResponse.json({ type: 'about:blank', title: 'Category in use.', status: 409, code: 'CATEGORY_IN_USE' }, { status: 409 });
      timeline.categories = timeline.categories.filter((category) => category.id !== params.id);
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
      <AuthProvider api={api} channel={createSessionChannel('canal-timeline')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <TimelinePanel timeline="town-church" canEdit={canEdit} />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const field = (label: string) => screen.findByLabelText(label);

describe('titre et catégories d’une frise', () => {
  it('montre le titre, le nom des catégories et chaque catégorie', async () => {
    open();
    expect(((await field(l.timelineTitle)) as HTMLInputElement).value).toBe('Ny fiainan’ny tanàna');
    expect(((await field(l.categoryLabel)) as HTMLInputElement).value).toBe('Sokajy');
    expect(((await field(l.categoryName.replace('{n}', '2'))) as HTMLInputElement).value).toBe('Finoana');
  });

  it('enregistre le titre seulement quand il a changé', async () => {
    open();
    await field(l.timelineTitle);
    expect(screen.queryByRole('button', { name: l.saveTitle })).toBeNull();
    fireEvent.change(await field(l.timelineTitle), { target: { value: 'Nouveau titre' } });
    fireEvent.click(screen.getByRole('button', { name: l.saveTitle }));
    expect(await screen.findByText(l.saved)).toBeTruthy();
    expect(calls[0]).toEqual({ method: 'PATCH', path: '/timelines/town-church', body: { title: 'Nouveau titre' } });
  });

  it('renomme une catégorie', async () => {
    open();
    fireEvent.change(await field(l.categoryName.replace('{n}', '1')), { target: { value: 'Ville' } });
    fireEvent.click(screen.getByRole('button', { name: `${l.save} 1` }));
    await screen.findByText(l.saved);
    expect(calls[0]).toEqual({ method: 'PATCH', path: '/timelines/town-church/categories/c1', body: { label: 'Ville' } });
  });

  it('ajoute une catégorie, et le bouton reste inactif sans nom', async () => {
    open();
    const add = (await screen.findByRole('button', { name: l.add })) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(await field(l.newCategory), { target: { value: ' Éducation ' } });
    fireEvent.click(add);
    expect(await screen.findByText(l.created)).toBeTruthy();
    expect(calls[0]).toEqual({ method: 'POST', path: '/timelines/town-church/categories', body: { label: 'Éducation' } });
    expect(await field(l.categoryName.replace('{n}', '3'))).toBeTruthy();
  });

  it('échange la place de deux catégories voisines', async () => {
    open();
    await field(l.categoryName.replace('{n}', '1'));
    expect((screen.getByRole('button', { name: `${l.moveUp} 1` }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: `${l.moveDown} 1` }));
    await screen.findByText(l.moved);
    expect(calls).toEqual([
      { method: 'PATCH', path: '/timelines/town-church/categories/c1', body: { sortOrder: 1 } },
      { method: 'PATCH', path: '/timelines/town-church/categories/c2', body: { sortOrder: 0 } },
    ]);
  });

  it('ne supprime qu’après confirmation, et dit pourquoi quand la catégorie est utilisée', async () => {
    open();
    await field(l.categoryName.replace('{n}', '2'));
    fireEvent.click(screen.getByRole('button', { name: `${l.remove} 2` }));
    expect(calls).toHaveLength(0);
    refuse = true;
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: l.remove }));
    expect(await screen.findByText(fr.common.errors.CATEGORY_IN_USE)).toBeTruthy();
    refuse = false;
    fireEvent.click(screen.getByRole('button', { name: `${l.remove} 2` }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: l.remove }));
    expect(await screen.findByText(l.removed)).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText(l.categoryName.replace('{n}', '2'))).toBeNull());
  });

  it('en lecture seule, le texte s’affiche sans aucune action', async () => {
    open(false);
    expect(await screen.findByText('Tànana')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByLabelText(l.timelineTitle)).toBeNull();
  });
});
