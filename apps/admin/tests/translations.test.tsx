import { loadMessages } from '@fjkm/i18n';
import { Toaster } from '@fjkm/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { TranslationsPage } from '../src/features/translations/TranslationsPage';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.translations;
const server = setupServer();
const meta = { page: 1, pageSize: 20, total: 2, totalPages: 1 };

const missing = { locale: 'fr', reviewStatus: 'missing', origin: null, isOutdated: false, fields: {}, mtWarnings: [], approvedBy: null, approvedAt: null, updatedAt: null, version: null };
const draft = { ...missing, reviewStatus: 'draft', origin: 'human', fields: { roleLabel: 'Pasteur ici', note: 'Courte histoire.' }, version: 3 };
const SOURCE = { roleLabel: 'Mpitandrina eto', note: 'Tantara fohy.' };

let queue: URL[];
let sent: { method: string; path: string; body: unknown; ifMatch: string | null }[];
let entry: Record<string, unknown>;
let permissions: Record<string, Record<string, boolean>>;
let suggestion: { fields: Record<string, unknown>; warnings: unknown[]; skipped: string[] };
let providerEnabled: boolean;
let lengthTolerance: number;
let batch: Record<string, unknown>;
let batchStarted: unknown[];
const idle = { running: false, locale: null, total: 0, done: 0, skipped: 0, failed: 0, stoppedBecause: null, startedAt: null, finishedAt: null };

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  providerEnabled = true;
  lengthTolerance = 1.25;
  batch = idle;
  batchStarted = [];
  queue = [];
  sent = [];
  entry = missing;
  permissions = { fiteny: { view: true }, olona: { view: true, translate: true, publish: true } };
  suggestion = { fields: { roleLabel: 'Pasteur ici', note: 'Courte histoire.' }, warnings: [], skipped: [] };
  const record = async (request: Request) => sent.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body: await request.clone().json().catch(() => undefined), ifMatch: request.headers.get('if-match') });
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/translations/coverage`, () =>
      HttpResponse.json({ data: [{ locale: 'fr', entityType: 'person', total: 2, approved: 1, machine: 0, draft: 1, missing: 0, outdated: 1 }, { locale: 'en', entityType: 'person', total: 2, approved: 0, machine: 0, draft: 0, missing: 2, outdated: 0 }] }),
    ),
    http.get(`${BASE}/translations/provider`, () => HttpResponse.json({ data: { provider: 'google-web', enabled: providerEnabled, dailyCharLimit: 100000, usedToday: 0, lengthTolerance } })),
    http.get(`${BASE}/translations/batch-suggest`, () => HttpResponse.json({ data: batch })),
    http.post(`${BASE}/translations/batch-suggest`, async ({ request }) => {
      batchStarted.push(await request.json());
      batch = { ...idle, running: true, locale: 'fr', total: 4, startedAt: '2026-12-16T08:00:00.000Z' };
      return HttpResponse.json({ data: batch }, { status: 202 });
    }),
    http.get(`${BASE}/translations`, ({ request }) => {
      queue.push(new URL(request.url));
      return HttpResponse.json({
        data: [
          { entityType: 'person', entityId: '7', title: 'RAKOTO I', locale: 'fr', reviewStatus: 'missing', isOutdated: false, updatedAt: null },
          { entityType: 'person', entityId: '8', title: 'ANDRIA', locale: 'fr', reviewStatus: 'draft', isOutdated: true, updatedAt: '2026-12-09T08:00:00.000Z' },
        ],
        meta,
      });
    }),
    http.get(`${BASE}/translations/person/7`, () => HttpResponse.json({ data: { entityType: 'person', entityId: '7', source: SOURCE, translations: [entry, { ...missing, locale: 'en' }] } })),
    http.put(`${BASE}/translations/person/7/fr`, async ({ request }) => {
      await record(request);
      entry = { ...draft, fields: sent.at(-1)?.body ? (sent.at(-1)?.body as { fields: object }).fields : {} };
      return HttpResponse.json({ data: entry });
    }),
    http.post(`${BASE}/translations/person/7/fr/suggest`, async ({ request }) => {
      await record(request);
      if ((sent.at(-1)?.body as { save?: boolean }).save) entry = { ...missing, reviewStatus: 'machine', origin: 'machine', fields: suggestion.fields, version: 1 };
      return HttpResponse.json({ data: { locale: 'fr', provider: { name: 'google-web' }, ...suggestion } });
    }),
    http.post(`${BASE}/translations/person/7/fr/approve`, async ({ request }) => {
      await record(request);
      entry = { ...entry, reviewStatus: 'approved', approvedAt: '2026-12-10T08:00:00.000Z' };
      return HttpResponse.json({ data: entry });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  server.resetHandlers();
});
afterAll(() => server.close());

const open = () => {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-translations')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <TranslationsPage />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const openRecord = async (title: string) => {
  await screen.findByText(title);
  fireEvent.click(within(screen.getByText(title).closest('tr') as HTMLElement).getByRole('button', { name: l.open }));
};
const target = (name: string) => screen.findByLabelText(`${name} · ${l.target.replace('{locale}', 'fr')}`);

describe('file de travail des traductions', () => {
  it('liste les fiches de la première langue avec leur état, « Périmé » compris, et la couverture', async () => {
    open();
    expect(await screen.findByText('RAKOTO I')).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getByText(l.state.missing)).toBeTruthy();
    expect(within(table).getByText(l.state.draft)).toBeTruthy();
    expect(within(table).getByText(l.outdated)).toBeTruthy();
    expect(screen.getByText('1 approuvées sur 2')).toBeTruthy();
    expect(queue[0]?.searchParams.get('locale')).toBe('fr');
  });

  it('filtre par état, par type, « périmées seulement » et recherche', async () => {
    open();
    await screen.findByText('RAKOTO I');
    fireEvent.change(screen.getByLabelText(l.statusLabel), { target: { value: 'missing' } });
    await waitFor(() => expect(queue.at(-1)?.searchParams.get('status')).toBe('missing'));
    fireEvent.change(screen.getByLabelText(l.typeLabel), { target: { value: 'person' } });
    fireEvent.click(screen.getByLabelText(l.outdatedOnly));
    fireEvent.change(screen.getByLabelText(l.search), { target: { value: 'rako' } });
    await waitFor(() => {
      const last = queue.at(-1)?.searchParams;
      expect([last?.get('entityType'), last?.get('outdated'), last?.get('q'), last?.get('page')]).toEqual(['person', 'true', 'rako', '1']);
    });
  });

  it('change de langue', async () => {
    open();
    await screen.findByText('RAKOTO I');
    fireEvent.change(screen.getByLabelText(l.locale), { target: { value: 'en' } });
    await waitFor(() => expect(queue.at(-1)?.searchParams.get('locale')).toBe('en'));
  });
});

describe('éditeur côte à côte', () => {
  // La suggestion est masquée par défaut : ces tests exercent la fonction réactivée.
  beforeEach(() => void vi.stubEnv('VITE_TRANSLATION_SUGGEST_ENABLED', 'true'));

  it('montre le texte source à côté de chaque champ, avec la limite de longueur', async () => {
    open();
    await openRecord('RAKOTO I');
    const role = await target('Rôle');
    expect(screen.getByText(SOURCE.roleLabel)).toBeTruthy();
    expect(role.getAttribute('maxlength')).toBe(String(Math.ceil(SOURCE.roleLabel.length * 1.25)));
    expect(screen.getByText(`0 caractères sur ${Math.ceil(SOURCE.roleLabel.length * 1.25)} au plus`)).toBeTruthy();
  });

  it('sans limite de longueur (tolérance 0), le champ n’a ni plafond ni compteur', async () => {
    lengthTolerance = 0;
    open();
    await openRecord('RAKOTO I');
    const role = await target('Rôle');
    expect(role.getAttribute('maxlength')).toBeNull();
    expect(screen.queryByText(/au plus/)).toBeNull();
  });

  it('enregistre la saisie sans If-Match pour une première traduction', async () => {
    open();
    await openRecord('RAKOTO I');
    const save = await screen.findByRole('button', { name: l.save });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(await target('Rôle'), { target: { value: 'Pasteur ici' } });
    fireEvent.change(await target('Note'), { target: { value: 'Courte histoire.' } });
    expect(screen.getByText(l.unsaved)).toBeTruthy();
    fireEvent.click(save);
    expect(await screen.findByText(l.saved)).toBeTruthy();
    expect(sent[0]).toMatchObject({ method: 'PUT', path: '/translations/person/7/fr', body: { fields: { roleLabel: 'Pasteur ici', note: 'Courte histoire.' } }, ifMatch: null });
  });

  it('suggère : une traduction manquante est enregistrée à l’état Machine', async () => {
    open();
    await openRecord('RAKOTO I');
    fireEvent.click(await screen.findByRole('button', { name: l.suggest }));
    expect(await screen.findByText(l.suggestedSaved)).toBeTruthy();
    expect(sent[0]).toMatchObject({ path: '/translations/person/7/fr/suggest', body: { save: true } });
    expect(await screen.findByText(l.machineNotice)).toBeTruthy();
    expect(((await target('Rôle')) as HTMLTextAreaElement).value).toBe('Pasteur ici');
  });

  it('suggère sans enregistrer quand une saisie est en cours, et affiche les avertissements', async () => {
    suggestion.warnings = [{ code: 'GLOSSARY_TERM_ALTERED', field: 'note', term: 'FJKM' }, { code: 'NUMBERS_CHANGED', field: 'roleLabel' }];
    open();
    await openRecord('RAKOTO I');
    fireEvent.change(await target('Note'), { target: { value: 'Ma saisie' } });
    fireEvent.click(screen.getByRole('button', { name: l.suggest }));
    expect(await screen.findByText(l.suggestedFilled)).toBeTruthy();
    expect(sent[0]?.body).toEqual({});
    expect(await screen.findByText('Terme protégé « FJKM » altéré (Note)')).toBeTruthy();
    expect(screen.getByText('Nombres différents de la source (Rôle)')).toBeTruthy();
    // La proposition remplit le formulaire, rien n'est enregistré.
    expect(((await target('Note')) as HTMLTextAreaElement).value).toBe('Courte histoire.');
    expect(sent.every((call) => call.method !== 'PUT')).toBe(true);
  });

  it('n’approuve qu’une traduction enregistrée et sans modification en attente', async () => {
    entry = draft;
    open();
    await openRecord('RAKOTO I');
    const approve = (await screen.findByRole('button', { name: l.approve })) as HTMLButtonElement;
    expect(approve.disabled).toBe(false);
    fireEvent.change(await target('Note'), { target: { value: 'Autre' } });
    expect(approve.disabled).toBe(true);
    fireEvent.change(await target('Note'), { target: { value: 'Courte histoire.' } });
    expect(approve.disabled).toBe(false);
    fireEvent.click(approve);
    expect(await screen.findByText(l.approved)).toBeTruthy();
    expect(sent[0]).toMatchObject({ method: 'POST', path: '/translations/person/7/fr/approve' });
    expect(await screen.findByRole('button', { name: l.unapprove })).toBeTruthy();
  });

  it('n’offre que ce que les droits permettent', async () => {
    permissions = { fiteny: { view: true }, olona: { view: true, translate: false, publish: false } };
    entry = draft;
    open();
    await openRecord('RAKOTO I');
    await target('Rôle');
    for (const name of [l.save, l.suggest, l.approve, l.remove]) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('reprend la version de la traduction existante pour l’enregistrer (If-Match)', async () => {
    entry = draft;
    open();
    await openRecord('RAKOTO I');
    fireEvent.change(await target('Note'), { target: { value: 'Histoire corrigée.' } });
    fireEvent.click(screen.getByRole('button', { name: l.save }));
    await screen.findByText(l.saved);
    expect(sent[0]?.ifMatch).toBe('"3"');
  });
});

describe('lot « suggérer les manquantes »', () => {
  const b = l.batch;
  beforeEach(() => void vi.stubEnv('VITE_TRANSLATION_SUGGEST_ENABLED', 'true'));

  it('lance le lot pour la langue et le type choisis, suit l’avancement puis résume et rafraîchit la file', async () => {
    vi.stubEnv('VITE_TRANSLATION_BATCH_POLL_SECONDS', '1');
    open();
    await screen.findByText('RAKOTO I');
    fireEvent.change(screen.getByLabelText(l.typeLabel), { target: { value: 'person' } });
    const before = queue.length;
    fireEvent.click(await screen.findByRole('button', { name: b.start }));
    expect(await screen.findByText(b.running.replace('{done}', '0').replace('{total}', '4'))).toBeTruthy();
    expect(batchStarted).toEqual([{ locale: 'fr', entityType: 'person' }]);
    expect((screen.getByRole('button', { name: b.start }) as HTMLButtonElement).disabled).toBe(true);

    batch = { ...batch, running: false, done: 3, skipped: 1, finishedAt: '2026-12-16T08:00:05.000Z' };
    expect(await screen.findByText(b.finished.replace('{done}', '3').replace('{skipped}', '1').replace('{failed}', '0').replace('{total}', '4'), {}, { timeout: 4000 })).toBeTruthy();
    await waitFor(() => expect(queue.length).toBeGreaterThan(before));
  });

  it('indique pourquoi le lot s’est arrêté', async () => {
    batch = { ...idle, locale: 'fr', total: 4, done: 2, stoppedBecause: 'TRANSLATION_QUOTA_EXCEEDED', startedAt: '2026-12-16T08:00:00.000Z', finishedAt: '2026-12-16T08:00:03.000Z' };
    open();
    const reason = b.stopped.replace('{reason}', fr.common.errors.TRANSLATION_QUOTA_EXCEEDED);
    expect(await screen.findByText((content) => content.includes(reason))).toBeTruthy();
  });

  it('désactive le bouton, avec la raison, quand la traduction automatique est coupée', async () => {
    providerEnabled = false;
    open();
    await screen.findByText(b.disabled);
    expect((screen.getByRole('button', { name: b.start }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('n’offre pas le lot sans droit de traduire', async () => {
    permissions = { fiteny: { view: true }, olona: { view: true } };
    open();
    await screen.findByText('RAKOTO I');
    expect(screen.queryByRole('button', { name: b.start })).toBeNull();
  });
});

describe('suggestion automatique masquée par défaut', () => {
  let touched: string[];
  beforeEach(() => {
    touched = [];
    server.events.on('request:start', ({ request }) => void touched.push(new URL(request.url).pathname.replace('/api/v1', '')));
  });
  afterEach(() => server.events.removeAllListeners());

  it.each([
    ['sans l’option', undefined],
    ['avec l’option à « false »', 'false'],
  ])('la file n’offre ni le lot ni son état %s, et n’appelle pas son API', async (_label, value) => {
    if (value !== undefined) vi.stubEnv('VITE_TRANSLATION_SUGGEST_ENABLED', value);
    open();
    await screen.findByText('RAKOTO I');
    expect(screen.queryByRole('button', { name: l.batch.start })).toBeNull();
    expect(touched.filter((path) => path.includes('batch-suggest'))).toEqual([]);
  });

  it('une fiche garde ses autres actions mais n’offre plus « Suggérer une traduction »', async () => {
    open();
    await openRecord('RAKOTO I');
    await target('Rôle');
    expect(screen.queryByRole('button', { name: l.suggest })).toBeNull();
    expect(screen.getByRole('button', { name: l.save })).toBeTruthy();
    expect(screen.getByRole('button', { name: l.approve })).toBeTruthy();
    expect(touched.filter((path) => path.endsWith('/suggest'))).toEqual([]);
  });

  it('avec l’option à « true », le bouton et le lot reviennent', async () => {
    vi.stubEnv('VITE_TRANSLATION_SUGGEST_ENABLED', 'true');
    open();
    expect(await screen.findByRole('button', { name: l.batch.start })).toBeTruthy();
  });
});
