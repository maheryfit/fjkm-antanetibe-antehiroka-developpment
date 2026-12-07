import { loadMessages } from '@fjkm/i18n';
import { Toaster } from '@fjkm/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { safeNext } from '../src/auth/next-path';
import { createSessionChannel } from '../src/auth/session-channel';
import { DEPARTMENTS, FIAINANA, FIANGONANA, JUBILEES, PASTORS, PERSONS } from '../src/features/content/configs';
import { ResourcePage } from '../src/features/content/ResourcePage';
import type { ResourceConfig } from '../src/features/content/config';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const c = fr.admin.content;
const server = setupServer();
const ALL = Object.fromEntries(['olona', 'mpitandrina', 'fiainana', 'fiangonana', 'sampana', 'jobily'].map((m) => [m, { view: true, create: true, edit: true, delete: true, publish: true }]));

let rights: object;
let sent: { method: string; path: string; body: unknown }[];
const empty = () => HttpResponse.json({ data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 } });
const accept = (path: string) =>
  server.use(http.post(`${BASE}${path}`, async ({ request }) => (sent.push({ method: 'POST', path, body: await request.json() }), HttpResponse.json({ data: { id: 'n', version: 1, status: 'draft', deletedAt: null } }, { status: 201 }))));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  rights = ALL;
  sent = [];
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: rights, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/groups`, () => HttpResponse.json({ data: [{ id: 'g1', slug: 'mpitantara', title: 'Mpitantara' }, { id: 'g2', slug: 'komity', title: 'Komity' }] })),
    http.get(`${BASE}/persons`, () => HttpResponse.json({ data: [{ id: 'p1', name: 'Rakoto' }, { id: 'p2', name: 'Zafy' }, { id: 'p3', name: 'Naina' }], meta: { page: 1, pageSize: 100, total: 3, totalPages: 1 } })),
    http.get(`${BASE}/timelines/town-church/categories`, () => HttpResponse.json({ data: [{ id: 'c1', slug: 'tanana', label: 'Tànana' }, { id: 'c2', slug: 'finoana', label: 'Finoana' }] })),
    http.get(`${BASE}/timelines/building/entries`, empty),
    http.get(`${BASE}/timelines/town-church/entries`, empty),
    http.get(`${BASE}/pastors`, empty),
    http.get(`${BASE}/departments`, empty),
    http.get(`${BASE}/jubilees`, empty),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function openPage(config: ResourceConfig) {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-screens')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <ResourcePage config={config} />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
const dialog = () => within(screen.getByRole('dialog'));
const addNew = async () => {
  fireEvent.click(await screen.findByRole('button', { name: c.add }));
  await dialog().findByRole('button', { name: fr.admin.form.save });
};
const fill = (label: string, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } });
const save = () => fireEvent.click(dialog().getByRole('button', { name: fr.admin.form.save }));
const sentBody = async () => (await waitFor(() => expect(sent).toHaveLength(1)), sent[0]?.body);

describe('olona', () => {
  it('propose les groupes de l’API et les limites de la spécification', async () => {
    openPage(PERSONS);
    await addNew();
    await waitFor(() => expect(within(dialog().getByLabelText(c.field.groupId)).getAllByRole('option').map((o) => o.textContent)).toEqual([c.noneChosen, 'Mpitantara', 'Komity']));
    expect(dialog().getByLabelText(c.field.name).getAttribute('maxlength')).toBe('80');
    expect(dialog().getByLabelText(c.field.roleLabel).getAttribute('maxlength')).toBe('255');
    expect(dialog().getByLabelText(c.field.note).getAttribute('maxlength')).toBe('300');
  });
  it('crée avec le groupe choisi', async () => {
    accept('/persons');
    openPage(PERSONS);
    await addNew();
    await waitFor(() => expect(within(dialog().getByLabelText(c.field.groupId)).getAllByRole('option')).toHaveLength(3));
    fill(c.field.name, 'RAKOTOMANGA I');
    fill(c.field.groupId, 'g2');
    save();
    expect(await sentBody()).toEqual({ name: 'RAKOTOMANGA I', groupId: 'g2' });
  });
});

describe('mpitandrina', () => {
  it('coche « ankehitriny » et envoie les années en nombres', async () => {
    accept('/pastors');
    openPage(PASTORS);
    await addNew();
    fill(c.field.name, 'RAINIZAFIMANANA');
    fill(c.field.startYear, '1873');
    fireEvent.click(dialog().getByRole('checkbox', { name: c.field.isCurrent }));
    save();
    expect(await sentBody()).toEqual({ name: 'RAINIZAFIMANANA', startYear: 1873, isCurrent: true });
  });
  it('refuse une année qui n’est pas un nombre', async () => {
    openPage(PASTORS);
    await addNew();
    fill(c.field.name, 'A');
    fill(c.field.endYear, 'abc');
    save();
    expect(screen.getByText(fr.common.fieldErrors.invalid)).toBeDefined();
    expect(sent).toEqual([]);
  });
});

describe('frises', () => {
  it('fiainana : catégorie requise, personnes liées dans l’ordre du choix, faits', async () => {
    accept('/timelines/town-church/entries');
    openPage(FIAINANA);
    await addNew();
    await waitFor(() => expect(dialog().getByRole('checkbox', { name: 'Zafy' })).toBeDefined());
    fill(c.field.label, '1865');
    fill(c.field.text, 'Teny Andranoro…');
    save();
    expect(dialog().getAllByText(fr.common.fieldErrors.required)).toHaveLength(1);
    fill(c.field.categoryId, 'c2');
    fireEvent.click(dialog().getByRole('checkbox', { name: 'Zafy' }));
    fireEvent.click(dialog().getByRole('checkbox', { name: 'Rakoto' }));
    fireEvent.click(dialog().getByRole('button', { name: c.addLine }));
    fireEvent.change(dialog().getByLabelText(c.line.replace('{n}', '1')), { target: { value: 'Zava-misy' } });
    save();
    expect(await sentBody()).toEqual({ label: '1865', categoryId: 'c2', text: 'Teny Andranoro…', personIds: ['p2', 'p1'], facts: ['Zava-misy'] });
  });
  it('fiangonana : l’étape est facultative', async () => {
    accept('/timelines/building/entries');
    openPage(FIANGONANA);
    await addNew();
    fill(c.field.label, '1900');
    fill(c.field.text, 'Tantara');
    save();
    expect(await sentBody()).toEqual({ label: '1900', text: 'Tantara', personIds: [], facts: [] });
  });
});

describe('sampana et jobily', () => {
  it('sampana : versets avec référence facultative', async () => {
    accept('/departments');
    openPage(DEPARTMENTS);
    await addNew();
    fill(c.field.code, 'SA');
    fill(c.field.title, 'Sekoly Alahady');
    fill(c.field.foundedYear, '1877');
    fireEvent.click(dialog().getByRole('button', { name: c.addVerse }));
    fireEvent.click(dialog().getByRole('button', { name: c.addVerse }));
    fill(c.verseText.replace('{n}', '1'), 'Mampahery antsika');
    fill(c.verseRef.replace('{n}', '1'), 'Lioka 15:15');
    fill(c.verseText.replace('{n}', '2'), 'Andininy faharoa');
    save();
    expect(await sentBody()).toEqual({ code: 'SA', title: 'Sekoly Alahady', foundedYear: 1877, verses: [{ text: 'Mampahery antsika', ref: 'Lioka 15:15' }, { text: 'Andininy faharoa' }] });
  });
  it('jobily : numéro requis et faits en lignes', async () => {
    accept('/jubilees');
    openPage(JUBILEES);
    await addNew();
    fill(c.field.title, 'Jobily faha 100 taona');
    save();
    expect(dialog().getByText(fr.common.fieldErrors.required)).toBeDefined();
    fill(c.field.n, '100');
    fireEvent.click(dialog().getByRole('button', { name: c.addLine }));
    fireEvent.change(dialog().getByLabelText(c.line.replace('{n}', '1')), { target: { value: 'Io no voalohany' } });
    save();
    expect(await sentBody()).toEqual({ n: 100, title: 'Jobily faha 100 taona', facts: ['Io no voalohany'] });
  });
});

describe('menu', () => {
  it('ne montre que les sections dont la personne peut lire le module', async () => {
    rights = { dashboard: { view: true }, olona: { view: true }, sampana: { view: true } };
    const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider api={api} channel={createSessionChannel('canal-menu')} heartbeatSeconds={60}>
          <LocalizedIntl fallback="fr">
            <MemoryRouter initialEntries={['/persons']}>
              <App />
            </MemoryRouter>
          </LocalizedIntl>
        </AuthProvider>
      </QueryClientProvider>,
    );
    const menu = await screen.findByRole('navigation', { name: fr.admin.nav.label });
    const names = within(menu).getAllByRole('link').map((link) => link.textContent);
    expect(names).toEqual([fr.admin.nav.home, fr.admin.nav.persons, fr.admin.nav.departments]);
  });
  it('accepte les chemins des sections comme destination après connexion', () => {
    for (const path of ['/persons', '/pastors', '/fiainana', '/fiangonana', '/departments', '/jubilees']) expect(safeNext(path)).toBe(path);
    expect(safeNext('/inconnu')).toBe('/');
  });
});
