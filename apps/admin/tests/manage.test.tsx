import { DEFAULT_ROLES, MODULES } from '@fjkm/contracts';
import { loadMessages } from '@fjkm/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const t = fr.admin;
const server = setupServer();

const roles = DEFAULT_ROLES.map((role) => ({
  id: role.key,
  key: role.key,
  name: role.name,
  description: null,
  isLocked: role.locked,
  userCount: 1,
  permissions: role.permissions,
}));
const user = (id: string, name: string, extra: object = {}) => ({
  id, name, email: `${id}@example.test`, status: 'active', role: { id: 'viewer', key: 'viewer', name: 'Mpamaky' },
  uiLocale: null, invitationPending: false, lastLoginAt: null, version: 4, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...extra,
});

let rights: object;
let list: ReturnType<typeof user>[];
let calls: { method: string; url: URL; body: unknown; ifMatch: string | null }[];
const log = async (request: Request) =>
  void calls.push({ method: request.method, url: new URL(request.url), body: await request.json().catch(() => null), ifMatch: request.headers.get('if-match') });
const refuse = (status: number, code: string, extra: object = {}) => HttpResponse.json({ status, code, requestId: 'r', ...extra }, { status });
const writes = () => calls.filter((call) => call.method !== 'GET');
const on = (method: 'post' | 'patch' | 'put' | 'delete', path: string, answer: () => Response) =>
  server.use(http[method](`${BASE}${path}`, async ({ request }) => (await log(request), answer())));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  rights = { mpampiasa: { view: true, create: true, edit: true, delete: true } };
  list = [user('u1', 'Hery'), user('u2', 'Vola', { status: 'disabled' })];
  calls = [];
  server.use(
    http.get(`${BASE}/auth/me`, () =>
      HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: rights, csrfToken: 'c', session: {} } }),
    ),
    http.get(`${BASE}/roles`, () => HttpResponse.json({ data: roles })),
    http.get(`${BASE}/users`, async ({ request }) => {
      await log(request);
      return HttpResponse.json({ data: list, meta: { page: 1, pageSize: 25, total: 30, totalPages: 2 } });
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function open(path: string) {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-manage')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
const click = (name: string | RegExp, scope: { getByRole: typeof screen.getByRole } = screen) => fireEvent.click(scope.getByRole('button', { name }));
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const row = async (name: string) => within((await screen.findByRole('cell', { name })).closest('tr') as HTMLElement);
const dialog = () => within(screen.getByRole('dialog'));
const lastQuery = () => calls.at(-1)?.url.searchParams;

describe('utilisateurs', () => {
  it('liste les comptes avec leur statut en toutes lettres', async () => {
    open('/users');
    expect((await row('Vola')).getByText(t.users.statusValues.disabled)).toBeDefined();
    expect((await row('Hery')).getByText(t.users.statusValues.active)).toBeDefined();
  });
  it('cherche, filtre, trie et change de page', async () => {
    open('/users');
    await row('Hery');
    fill(t.users.search, 'rak');
    await waitFor(() => expect(lastQuery()?.get('q')).toBe('rak'));
    fill(t.users.role, 'editor');
    await waitFor(() => expect(lastQuery()?.get('filter[role]')).toBe('editor'));
    fill(t.users.status, 'disabled');
    await waitFor(() => expect(lastQuery()?.get('status')).toBe('disabled'));
    click(t.users.email);
    await waitFor(() => expect(lastQuery()?.get('sort')).toBe('email'));
    await row('Hery');
    click(t.pagination.next);
    await waitFor(() => expect(lastQuery()?.get('page')).toBe('2'));
  });
  it('montre un état vide, puis une erreur avec un nouvel essai', async () => {
    list = [];
    open('/users');
    expect(await screen.findByText(t.users.empty)).toBeDefined();
    server.use(http.get(`${BASE}/users`, () => refuse(500, 'INTERNAL_ERROR')));
    fill(t.users.search, 'x');
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.errors.INTERNAL_ERROR);
    expect(screen.getByRole('button', { name: fr.common.error.retry })).toBeDefined();
  });
  it('invite une nouvelle personne et montre le champ refusé', async () => {
    on('post', '/users', () => refuse(409, 'CONFLICT_UNIQUE', { errors: [{ field: 'email', code: 'taken' }] }));
    open('/users');
    await row('Hery');
    click(t.users.add);
    fireEvent.change(dialog().getByLabelText(t.users.name), { target: { value: 'Naina' } });
    fireEvent.change(dialog().getByLabelText(t.users.email), { target: { value: 'naina@example.test' } });
    fireEvent.change(dialog().getByLabelText(t.users.role), { target: { value: 'editor' } });
    click(t.form.save, dialog());
    expect(await screen.findByText(fr.common.fieldErrors.taken)).toBeDefined();
    expect(writes()[0]?.body).toEqual({ name: 'Naina', email: 'naina@example.test', roleId: 'editor' });
  });
  it('n’envoie que les champs modifiés avec la version, et signale un conflit', async () => {
    on('patch', '/users/u1', () => refuse(412, 'CONFLICT_VERSION'));
    open('/users');
    click(t.users.edit, await row('Hery'));
    fireEvent.change(dialog().getByLabelText(t.users.name), { target: { value: 'Heriniaina' } });
    click(t.form.save, dialog());
    expect((await dialog().findByRole('alert')).textContent).toContain(fr.common.errors.CONFLICT_VERSION);
    expect(dialog().getByRole('button', { name: t.form.reload })).toBeDefined();
    expect(writes()[0]).toMatchObject({ ifMatch: '"4"', body: { name: 'Heriniaina' } });
  });
  it('explique le refus du dernier administrateur', async () => {
    on('patch', '/users/u1', () => refuse(409, 'LAST_ADMIN_PROTECTED'));
    open('/users');
    click(t.users.edit, await row('Hery'));
    fireEvent.change(dialog().getByLabelText(t.users.status), { target: { value: 'disabled' } });
    click(t.form.save, dialog());
    expect((await dialog().findByRole('alert')).textContent).toContain(fr.common.errors.LAST_ADMIN_PROTECTED);
  });
  it('demande confirmation avant de supprimer, puis permet d’annuler', async () => {
    on('delete', '/users/u1', () => new HttpResponse(null, { status: 204 }));
    on('post', '/users/u1/restore', () => HttpResponse.json({ data: list[0] }));
    open('/users');
    click(t.users.delete, await row('Hery'));
    expect(document.activeElement?.textContent).toBe(t.form.cancel);
    expect(writes()).toEqual([]);
    click(t.users.delete, dialog());
    expect(await screen.findByText(t.users.deleted)).toBeDefined();
    click(t.users.undo);
    await waitFor(() => expect(writes().map((call) => call.url.pathname)).toEqual(['/api/v1/users/u1', '/api/v1/users/u1/restore']));
    expect(writes()[0]?.ifMatch).toBe('"4"');
  });
  it('demande avant d’abandonner une saisie', async () => {
    open('/users');
    await row('Hery');
    click(t.users.add);
    fireEvent.change(dialog().getByLabelText(t.users.name), { target: { value: 'Naina' } });
    click(t.form.close);
    expect(screen.getByText(t.form.discardText)).toBeDefined();
    click(t.form.discard);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('ne propose que ce que les droits permettent', async () => {
    rights = { mpampiasa: { view: true } };
    open('/users');
    const found = await row('Hery');
    expect(screen.queryByRole('button', { name: t.users.add })).toBeNull();
    expect(found.queryByRole('button')).toBeNull();
  });
});

describe('matrice des droits', () => {
  const box = (module: (typeof MODULES)[number], action: 'view' | 'create' | 'edit') =>
    screen.getByRole('checkbox', { name: `${t.modules[module]} — ${t.actions[action]}` }) as HTMLInputElement;
  const choose = async (id: string) => {
    await screen.findByRole('option', { name: 'Mpanova' });
    fill(t.roles.choose, id);
  };

  it('garde « voir » cohérent avec les autres actions', async () => {
    on('put', '/roles/viewer/permissions', () => HttpResponse.json({ data: roles[3] }));
    open('/roles');
    await choose('viewer');
    fireEvent.click(box('logs', 'edit'));
    expect(box('logs', 'view').checked).toBe(true);
    fireEvent.click(box('olona', 'view'));
    fireEvent.click(box('olona', 'create'));
    expect(box('olona', 'view').checked).toBe(true);
    fireEvent.click(box('olona', 'view'));
    expect(box('olona', 'create').checked).toBe(false);
    click(t.roles.saveRights);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]?.body).toMatchObject({ permissions: { logs: { view: true, edit: true }, olona: { view: false, create: false } } });
  });
  it('montre le rôle administrateur en lecture seule', async () => {
    open('/roles');
    await choose('admin');
    expect(box('olona', 'view').disabled).toBe(true);
    expect(screen.getByText(t.roles.locked)).toBeDefined();
    expect(screen.queryByRole('button', { name: t.roles.delete })).toBeNull();
  });
  it('crée un rôle copié, le renomme et explique un refus de suppression', async () => {
    on('post', '/roles', () => HttpResponse.json({ data: roles[3] }, { status: 201 }));
    on('patch', '/roles/editor', () => HttpResponse.json({ data: roles[1] }));
    on('delete', '/roles/editor', () => refuse(409, 'ROLE_IN_USE'));
    open('/roles');
    await choose('editor');
    click(t.roles.add);
    fill(t.roles.name, 'Mpanampy');
    fill(t.roles.copyFrom, 'viewer');
    click(t.form.save, dialog());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await choose('editor');
    click(t.roles.rename);
    fill(t.roles.name, 'Mpitantana');
    click(t.form.save, dialog());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click(t.roles.delete);
    click(t.roles.delete, dialog());
    expect(await screen.findByText(fr.common.errors.ROLE_IN_USE)).toBeDefined();
    expect(writes().map((call) => call.body)).toEqual([{ name: 'Mpanampy', copyFromRoleId: 'viewer' }, { name: 'Mpitantana' }, null]);
  });
});
