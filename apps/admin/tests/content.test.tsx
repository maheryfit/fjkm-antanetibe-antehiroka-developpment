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
import { ResourcePage } from '../src/features/content/ResourcePage';
import type { Dto, ResourceConfig } from '../src/features/content/config';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const c = fr.admin.content;
const server = setupServer();

const CONFIG: ResourceConfig = {
  path: '/persons',
  module: 'olona',
  nameOf: (dto) => String(dto.name),
  defaultSort: 'name',
  columns: [
    { key: 'name', sortKey: 'name' },
    { key: 'yearsLabel' },
  ],
  fields: [
    { key: 'name', kind: 'text', max: 80, required: true },
    { key: 'groupId', kind: 'select', required: true, options: { key: 'groups', load: async () => [{ value: 'g1', label: 'Mpitantara' }, { value: 'g2', label: 'Komity' }] } },
    { key: 'yearsLabel', kind: 'text', max: 40 },
    { key: 'note', kind: 'textarea', max: 300 },
  ],
};

const person = (id: string, name: string, extra: Partial<Dto> = {}): Dto => ({
  id, name, groupId: 'g1', yearsLabel: '1886 – 1964', note: null, status: 'draft', version: 3, publishedAt: null, deletedAt: null, createdBy: null, ...extra,
});
let rights: object;
let rowsNow: Dto[];
let calls: { method: string; url: URL; body: unknown; ifMatch: string | null }[];
const log = async (request: Request) =>
  void calls.push({ method: request.method, url: new URL(request.url), body: await request.json().catch(() => null), ifMatch: request.headers.get('if-match') });
const refuse = (status: number, code: string, extra: object = {}) => HttpResponse.json({ status, code, requestId: 'r', ...extra }, { status });
const writes = () => calls.filter((call) => call.method !== 'GET');
const lastQuery = () => calls.filter((call) => call.method === 'GET' && call.url.pathname.endsWith('/persons')).at(-1)?.url.searchParams;
const on = (method: 'post' | 'patch' | 'delete', path: string, answer: () => Response) =>
  server.use(http[method](`${BASE}${path}`, async ({ request }) => (await log(request), answer())));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  rights = { olona: { view: true, create: true, edit: true, delete: true, publish: true } };
  rowsNow = [person('p1', 'RAKOTOMANGA I'), person('p2', 'Zafy', { status: 'published', version: 5 })];
  calls = [];
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: rights, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/persons`, async ({ request }) => {
      await log(request);
      const trash = new URL(request.url).searchParams.get('deleted') === 'true';
      return HttpResponse.json({ data: trash ? [person('p9', 'Ancien', { deletedAt: '2026-12-01T00:00:00.000Z', version: 2 })] : rowsNow, meta: { page: 1, pageSize: 20, total: 40, totalPages: 2 } });
    }),
    http.get(`${BASE}/persons/p1`, async ({ request }) => (await log(request), HttpResponse.json({ data: person('p1', 'RAKOTOMANGA I', { note: 'neuf', version: 4 }) }))),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function open() {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-content')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <ResourcePage config={CONFIG} />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
const row = async (name: string) => within((await screen.findByRole('cell', { name })).closest('tr') as HTMLElement);
const click = (name: string | RegExp, scope: { getByRole: typeof screen.getByRole } = screen) => fireEvent.click(scope.getByRole('button', { name }));
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const dialog = () => within(screen.getByRole('dialog'));

describe('liste', () => {
  it('affiche les fiches avec leur statut en texte et en icône', async () => {
    open();
    expect((await row('Zafy')).getByText(c.status.published)).toBeDefined();
    expect((await row('RAKOTOMANGA I')).getByText(c.status.draft)).toBeDefined();
    expect(screen.getByRole('columnheader', { name: c.field.name })).toBeDefined();
    expect(screen.getByRole('columnheader', { name: c.field.yearsLabel })).toBeDefined();
  });
  it('cherche, filtre par statut, trie et pagine', async () => {
    open();
    await row('Zafy');
    fill(c.search, 'rak');
    await waitFor(() => expect(lastQuery()?.get('q')).toBe('rak'));
    fill(c.statusFilter, 'published');
    await waitFor(() => expect(lastQuery()?.get('status')).toBe('published'));
    click(c.field.name);
    await waitFor(() => expect(lastQuery()?.get('sort')).toBe('-name'));
    await row('Zafy');
    click(fr.admin.pagination.next);
    await waitFor(() => expect(lastQuery()?.get('page')).toBe('2'));
  });
  it('montre un état vide, puis une erreur avec un nouvel essai', async () => {
    rowsNow = [];
    open();
    expect(await screen.findByText(c.empty)).toBeDefined();
    server.use(http.get(`${BASE}/persons`, () => refuse(500, 'INTERNAL_ERROR')));
    fill(c.search, 'x');
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.errors.INTERNAL_ERROR);
    expect(screen.getByRole('button', { name: fr.common.error.retry })).toBeDefined();
  });
});

describe('création et modification', () => {
  it('signale les champs requis puis n’envoie que les champs remplis', async () => {
    on('post', '/persons', () => HttpResponse.json({ data: person('p3', 'Neuf') }, { status: 201 }));
    open();
    await row('Zafy');
    click(c.add);
    click(fr.admin.form.save, dialog());
    expect(screen.getAllByText(fr.common.fieldErrors.required)).toHaveLength(2);
    expect(writes()).toEqual([]);
    fireEvent.change(dialog().getByLabelText(c.field.name), { target: { value: 'Neuf' } });
    fireEvent.change(dialog().getByLabelText(c.field.groupId), { target: { value: 'g2' } });
    click(fr.admin.form.save, dialog());
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]?.body).toEqual({ name: 'Neuf', groupId: 'g2' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText(c.created)).toBeDefined();
  });
  it('montre l’erreur de champ renvoyée par le serveur', async () => {
    on('post', '/persons', () => refuse(409, 'CONFLICT_UNIQUE', { errors: [{ field: 'name', code: 'taken' }] }));
    open();
    await row('Zafy');
    click(c.add);
    fireEvent.change(dialog().getByLabelText(c.field.name), { target: { value: 'Zafy' } });
    fireEvent.change(dialog().getByLabelText(c.field.groupId), { target: { value: 'g1' } });
    click(fr.admin.form.save, dialog());
    expect(await screen.findByText(fr.common.fieldErrors.taken)).toBeDefined();
  });
  it('n’envoie que les champs modifiés avec la version, vide un champ par null', async () => {
    on('patch', '/persons/p1', () => HttpResponse.json({ data: person('p1', 'Autre') }));
    open();
    click(c.actions.edit, await row('RAKOTOMANGA I'));
    fireEvent.change(dialog().getByLabelText(c.field.name), { target: { value: 'Autre' } });
    fireEvent.change(dialog().getByLabelText(c.field.yearsLabel), { target: { value: '' } });
    click(fr.admin.form.save, dialog());
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ ifMatch: '"3"', body: { name: 'Autre', yearsLabel: null } });
  });
  it('signale un conflit de version et recharge la fiche', async () => {
    on('patch', '/persons/p1', () => refuse(412, 'CONFLICT_VERSION'));
    open();
    click(c.actions.edit, await row('RAKOTOMANGA I'));
    fireEvent.change(dialog().getByLabelText(c.field.name), { target: { value: 'Autre' } });
    click(fr.admin.form.save, dialog());
    expect((await dialog().findByRole('alert')).textContent).toContain(fr.common.errors.CONFLICT_VERSION);
    click(fr.admin.form.reload, dialog());
    await waitFor(() => expect((dialog().getByLabelText(c.field.note) as HTMLTextAreaElement).value).toBe('neuf'));
    expect(dialog().queryByRole('alert')).toBeNull();
  });
  it('demande avant d’abandonner une saisie', async () => {
    open();
    await row('Zafy');
    click(c.add);
    fireEvent.change(dialog().getByLabelText(c.field.name), { target: { value: 'Neuf' } });
    click(fr.admin.form.close, dialog());
    expect(screen.getByText(fr.admin.form.discardText)).toBeDefined();
    click(fr.admin.form.discard);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('suppression, publication et corbeille', () => {
  it('confirme la suppression, puis permet de l’annuler', async () => {
    on('delete', '/persons/p1', () => new HttpResponse(null, { status: 204 }));
    on('post', '/persons/p1/restore', () => HttpResponse.json({ data: person('p1', 'RAKOTOMANGA I') }));
    open();
    click(c.actions.delete, await row('RAKOTOMANGA I'));
    expect(document.activeElement?.textContent).toBe(fr.admin.form.cancel);
    expect(writes()).toEqual([]);
    click(c.actions.delete, dialog());
    expect(await screen.findByText(c.deleted)).toBeDefined();
    click(c.undo);
    await waitFor(() => expect(writes().map((call) => call.url.pathname)).toEqual(['/api/v1/persons/p1', '/api/v1/persons/p1/restore']));
    expect(writes()[0]?.ifMatch).toBe('"3"');
  });
  it('publie et dépublie', async () => {
    on('post', '/persons/p1/publish', () => HttpResponse.json({ data: person('p1', 'RAKOTOMANGA I', { status: 'published' }) }));
    on('post', '/persons/p2/unpublish', () => HttpResponse.json({ data: person('p2', 'Zafy') }));
    open();
    click(c.actions.publish, await row('RAKOTOMANGA I'));
    expect(await screen.findByText(c.published)).toBeDefined();
    click(c.actions.unpublish, await row('Zafy'));
    expect(await screen.findByText(c.unpublished)).toBeDefined();
    expect(writes().map((call) => call.url.pathname)).toEqual(['/api/v1/persons/p1/publish', '/api/v1/persons/p2/unpublish']);
  });
  it('liste la corbeille et restaure', async () => {
    on('post', '/persons/p9/restore', () => HttpResponse.json({ data: person('p9', 'Ancien') }));
    open();
    await row('Zafy');
    fireEvent.click(screen.getByRole('tab', { name: c.tabs.trash }));
    await waitFor(() => expect(lastQuery()?.get('deleted')).toBe('true'));
    click(c.actions.restore, await row('Ancien'));
    expect(await screen.findByText(c.restored)).toBeDefined();
    expect(writes()[0]?.url.pathname).toBe('/api/v1/persons/p9/restore');
  });
  it('affiche l’erreur d’une publication refusée', async () => {
    on('post', '/persons/p1/publish', () => refuse(409, 'CONFLICT_UNIQUE'));
    open();
    click(c.actions.publish, await row('RAKOTOMANGA I'));
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.errors.CONFLICT_UNIQUE);
  });
});

describe('droits', () => {
  it('ne propose que ce que les droits permettent', async () => {
    rights = { olona: { view: true, edit: true } };
    open();
    const found = await row('Zafy');
    expect(screen.queryByRole('button', { name: c.add })).toBeNull();
    expect(found.getByRole('button', { name: c.actions.edit })).toBeDefined();
    expect(found.queryByRole('button', { name: c.actions.unpublish })).toBeNull();
    expect(found.queryByRole('button', { name: c.actions.delete })).toBeNull();
    expect(screen.queryByRole('tab', { name: c.tabs.trash })).toBeNull();
  });
});
