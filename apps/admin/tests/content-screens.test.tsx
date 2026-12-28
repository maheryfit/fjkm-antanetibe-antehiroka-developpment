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
import {
  DEPARTMENTS,
  FIAINANA,
  FIANGONANA,
  JUBILEES,
  MUSICIANS,
  PASTORS,
  PERSONS,
  PLACES,
} from '../src/features/content/configs';
import { ResourcePage } from '../src/features/content/ResourcePage';
import type { ResourceConfig } from '../src/features/content/config';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const c = fr.admin.content;
const server = setupServer();
const ALL = Object.fromEntries(
  ['olona', 'mpitandrina', 'fiainana', 'fiangonana', 'sampana', 'jobily'].map((m) => [
    m,
    { view: true, create: true, edit: true, delete: true, publish: true },
  ]),
);

let rights: object;
let sent: { method: string; path: string; body: unknown }[];
const empty = () => HttpResponse.json({ data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 } });
const accept = (path: string) =>
  server.use(
    http.post(
      `${BASE}${path}`,
      async ({ request }) => (
        sent.push({ method: 'POST', path, body: await request.json() }),
        HttpResponse.json({ data: { id: 'n', version: 1, status: 'draft', deletedAt: null } }, { status: 201 })
      ),
    ),
  );

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  rights = ALL;
  sent = [];
  server.use(
    http.get(`${BASE}/auth/me`, () =>
      HttpResponse.json({
        data: {
          user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } },
          permissions: rights,
          csrfToken: 'c',
          session: {},
        },
      }),
    ),
    http.get(`${BASE}/groups`, () =>
      HttpResponse.json({
        data: [
          { id: 'g1', slug: 'mpitantara', title: 'Mpitantara' },
          { id: 'g2', slug: 'komity', title: 'Komity' },
        ],
      }),
    ),
    http.get(`${BASE}/persons`, () =>
      HttpResponse.json({
        data: [
          { id: 'p1', name: 'Rakoto' },
          { id: 'p2', name: 'Zafy' },
          { id: 'p3', name: 'Naina' },
        ],
        meta: { page: 1, pageSize: 100, total: 3, totalPages: 1 },
      }),
    ),
    http.get(`${BASE}/timelines/town-church/categories`, () =>
      HttpResponse.json({
        data: [
          { id: 'c1', slug: 'tanana', label: 'Tànana' },
          { id: 'c2', slug: 'finoana', label: 'Finoana' },
        ],
      }),
    ),
    http.get(`${BASE}/timelines`, () =>
      HttpResponse.json({
        data: [
          {
            key: 'town-church',
            title: 'Ny fiainan’ny tanàna',
            categoryLabel: 'Sokajy',
            categories: [{ id: 'c1', slug: 'tanana', label: 'Tànana' }],
          },
          { key: 'building', title: 'Ny fiangonana', categoryLabel: 'Dingana', categories: [] },
        ],
      }),
    ),
    http.get(`${BASE}/timelines/building/entries`, empty),
    http.get(`${BASE}/timelines/town-church/entries`, empty),
    http.get(`${BASE}/pastors`, empty),
    http.get(`${BASE}/musicians`, empty),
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
    await waitFor(() =>
      expect(
        within(dialog().getByLabelText(c.field.groupId))
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual([c.noneChosen, 'Mpitantara', 'Komity']),
    );
    expect(dialog().getByLabelText(c.field.name).getAttribute('maxlength')).toBe('80');
    expect(dialog().getByLabelText(c.field.roleLabel).getAttribute('maxlength')).toBe('255');
    expect(dialog().getByLabelText(c.field.note).getAttribute('maxlength')).toBe('300');
  });
  it('crée avec le groupe choisi', async () => {
    accept('/persons');
    openPage(PERSONS);
    await addNew();
    await waitFor(() =>
      expect(within(dialog().getByLabelText(c.field.groupId)).getAllByRole('option')).toHaveLength(3),
    );
    fill(c.field.name, 'RAKOTOMANGA I');
    fill(c.field.groupId, 'g2');
    save();
    expect(await sentBody()).toEqual({ name: 'RAKOTOMANGA I', groupId: 'g2' });
  });
});

describe('mpitendry zava-maneno (musiciens)', () => {
  it('crée un musicien avec son année de début, sans aucun champ de pasteur', async () => {
    accept('/musicians');
    openPage(MUSICIANS);
    await addNew();
    fill(c.field.name, 'RABARY André');
    fill(c.field.startYear, '1990');
    save();
    expect(await sentBody()).toEqual({ name: 'RABARY André', startYear: 1990 });
    expect(screen.queryByLabelText(c.field.endYear)).toBeNull();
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
  it('une année se choisit dans une liste de 1500 à 2100, avec « Aucun » pour la laisser vide', async () => {
    accept('/pastors');
    openPage(PASTORS);
    await addNew();
    fill(c.field.name, 'A');
    for (const label of [c.field.startYear, c.field.endYear]) {
      const select = screen.getByLabelText(label) as HTMLSelectElement;
      expect(select.tagName).toBe('SELECT');
      const values = [...select.options].map((option) => option.value);
      expect(values[0]).toBe('');
      expect(values.slice(1, 3)).toEqual(['1500', '1501']);
      expect(values.at(-1)).toBe('2100');
      expect(values).toHaveLength(2100 - 1500 + 2);
    }
    fill(c.field.startYear, '1873');
    fill(c.field.endYear, '1900');
    save();
    expect(await sentBody()).toEqual({ name: 'A', startYear: 1873, endYear: 1900, isCurrent: false });
  });
  it('sans année choisie, rien n’est envoyé pour elle', async () => {
    accept('/pastors');
    openPage(PASTORS);
    await addNew();
    fill(c.field.name, 'A');
    save();
    expect(await sentBody()).toEqual({ name: 'A', isCurrent: false });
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
    expect(await sentBody()).toEqual({
      label: '1865',
      categoryId: 'c2',
      text: 'Teny Andranoro…',
      personIds: ['p2', 'p1'],
      facts: ['Zava-misy'],
    });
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
    expect(await sentBody()).toEqual({
      code: 'SA',
      title: 'Sekoly Alahady',
      foundedYear: 1877,
      verses: [{ text: 'Mampahery antsika', ref: 'Lioka 15:15' }, { text: 'Andininy faharoa' }],
    });
  });
  it('sampana : les détails de la page se saisissent en blocs (titre, paragraphe, informations, puces, suite)', async () => {
    accept('/departments');
    openPage(DEPARTMENTS);
    await addNew();
    fill(c.field.code, 'SA');
    fill(c.field.title, 'Sekoly Alahady');
    fireEvent.click(dialog().getByRole('button', { name: c.addBlock }));
    fireEvent.click(dialog().getByRole('button', { name: c.addBlock }));
    fill(c.blockTitle.replace('{n}', '1'), 'Fampianarana');
    fill(c.blockParagraph.replace('{n}', '1'), 'Isaky ny Alahady.');
    fireEvent.click(dialog().getAllByRole('button', { name: c.addPair })[0] as HTMLElement);
    fill(c.pairKey.replace('{n}', '1'), 'Ora');
    fill(c.pairValue.replace('{n}', '1'), '08:00');
    // Une rubrique sans valeur est ignorée ; un bloc sans titre aussi.
    fireEvent.click(dialog().getAllByRole('button', { name: c.addPair })[0] as HTMLElement);
    fill(c.pairKey.replace('{n}', '2'), 'Vide');
    fireEvent.click(dialog().getAllByRole('button', { name: c.addLine })[0] as HTMLElement);
    fill(c.line.replace('{n}', '1'), 'Zaza');
    fill(c.blockAfter.replace('{n}', '1'), 'Miaraka daholo.');
    save();
    expect(await sentBody()).toEqual({
      code: 'SA',
      title: 'Sekoly Alahady',
      blocks: [
        { h: 'Fampianarana', p: 'Isaky ny Alahady.', kv: [['Ora', '08:00']], ul: ['Zaza'], after: 'Miaraka daholo.' },
      ],
      verses: [],
    });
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
    const names = within(menu)
      .getAllByRole('link')
      .map((link) => link.textContent);
    // Les musiciens suivent les droits du module « olona » : ils apparaissent avec les personnes.
    expect(names).toEqual([fr.admin.nav.home, fr.admin.nav.persons, fr.admin.nav.musicians, fr.admin.nav.departments]);
  });
  it('accepte les chemins des sections comme destination après connexion', () => {
    for (const path of ['/persons', '/pastors', '/musicians', '/fiainana', '/fiangonana', '/departments', '/jubilees'])
      expect(safeNext(path)).toBe(path);
    expect(safeNext('/inconnu')).toBe('/');
  });
});

describe('toerana', () => {
  const church = {
    id: '1',
    version: 1,
    status: 'published',
    deletedAt: null,
    name: 'Fiangonana',
    type: 'church',
    address: 'Antanetibe',
    lat: -18.834934,
    lng: 47.467408,
    hours: null,
    notes: null,
    isMain: true,
    coordinatesConfirmed: false,
  };
  const rightsOn = (edit: boolean) => ({ ...ALL, toerana: { view: true, edit, publish: edit } });
  beforeEach(() => {
    server.use(
      http.get(`${BASE}/places`, () =>
        HttpResponse.json({ data: [church], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } }),
      ),
    );
  });
  const edit = async () => {
    fireEvent.click(await screen.findByRole('button', { name: c.actions.edit }));
    await dialog().findByRole('button', { name: fr.admin.form.save });
  };

  it('n’ajoute et ne supprime qu’avec toerana:edit', async () => {
    rights = rightsOn(false);
    openPage(PLACES);
    await screen.findByText('Fiangonana');
    expect(screen.queryByRole('button', { name: c.add })).toBeNull();
    expect(screen.queryByRole('button', { name: c.actions.delete })).toBeNull();
  });
  it('crée un lieu avec son type et des coordonnées négatives', async () => {
    rights = rightsOn(true);
    accept('/places');
    openPage(PLACES);
    await addNew();
    fill(c.field.name, 'Fiantsonana');
    fill(c.field.type, 'parking');
    fill(c.field.lat, '-18.85');
    fill(c.field.lng, '47.48');
    save();
    expect(await sentBody()).toMatchObject({
      name: 'Fiantsonana',
      type: 'parking',
      lat: -18.85,
      lng: 47.48,
      isMain: false,
      coordinatesConfirmed: false,
    });
  });
  it('signale les coordonnées non confirmées et donne les liens et le code à copier', async () => {
    rights = rightsOn(true);
    const copied: string[] = [];
    Object.assign(navigator, { clipboard: { writeText: (text: string) => (copied.push(text), Promise.resolve()) } });
    openPage(PLACES);
    await edit();
    expect(dialog().getByText(fr.admin.places.unconfirmed)).toBeTruthy();
    const link = 'https://www.google.com/maps?q=-18.834934,47.467408';
    expect((dialog().getByLabelText(fr.admin.places.mapsLink) as HTMLInputElement).value).toBe(link);
    expect((dialog().getByLabelText(fr.admin.places.embed) as HTMLInputElement).value).toContain(
      '<iframe src="https://www.google.com/maps?q=-18.834934,47.467408',
    );
    expect(JSON.parse((dialog().getByLabelText(fr.admin.places.json) as HTMLInputElement).value)).toMatchObject({
      name: 'Fiangonana',
      lat: -18.834934,
      lng: 47.467408,
    });
    fireEvent.click(dialog().getByRole('button', { name: `${fr.admin.places.copy} ${fr.admin.places.mapsLink}` }));
    await waitFor(() => expect(copied).toEqual([link]));
  });
});

describe('toerana : carte de contrôle', () => {
  it('déplace le repère au clavier et met à jour la latitude et la longitude', async () => {
    rights = { ...ALL, toerana: { view: true, edit: true, publish: true } };
    server.use(http.get(`${BASE}/places`, () => empty()));
    openPage(PLACES);
    await addNew();
    fill(c.field.lat, '-18.834934');
    fill(c.field.lng, '47.467408');
    const pin = dialog().getByRole('button', { name: fr.admin.places.pin });
    fireEvent.keyDown(pin, { key: 'ArrowRight' });
    expect(Number((dialog().getByLabelText(c.field.lng) as HTMLInputElement).value)).toBeGreaterThan(47.467408);
    fireEvent.keyDown(pin, { key: 'ArrowDown' });
    expect(Number((dialog().getByLabelText(c.field.lat) as HTMLInputElement).value)).toBeLessThan(-18.834934);
  });
});
