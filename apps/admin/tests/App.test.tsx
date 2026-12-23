import { loadMessages } from '@fjkm/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const en = loadMessages('en');
const server = setupServer();
const ADMIN = { dashboard: { view: true }, mpampiasa: { view: true } };

let session: { permissions: object; uiLocale: string | null } | null;
let sent: { path: string; body: unknown }[];
const me = () => ({
  data: {
    user: { id: '1', name: 'Rasoa', email: 'rasoa@example.test', uiLocale: session?.uiLocale ?? null, role: { name: 'x' } },
    permissions: session?.permissions ?? {},
    csrfToken: 'c',
    session: {},
  },
});
const refuse = (status: number, code: string, extra: object = {}) =>
  HttpResponse.json({ status, code, requestId: 'r', ...extra }, { status });
const record = async (request: Request) =>
  void sent.push({ path: new URL(request.url).pathname.replace('/api/v1', ''), body: await request.json().catch(() => null) });
const accept = (method: 'post' | 'patch', path: string, status: number) =>
  http[method](`${BASE}${path}`, async ({ request }) => {
    await record(request);
    return new HttpResponse(null, { status });
  });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  session = null;
  sent = [];
  server.use(
    http.get(`${BASE}/users`, () => HttpResponse.json({ data: [], meta: { page: 1, pageSize: 25, total: 0, totalPages: 0 } })),
    http.get(`${BASE}/roles`, () => HttpResponse.json({ data: [] })),
    http.get(`${BASE}/auth/me`, () => (session ? HttpResponse.json(me()) : refuse(401, 'AUTH_REQUIRED'))),
    http.post(`${BASE}/auth/refresh`, () => refuse(401, 'AUTH_REQUIRED')),
    http.post(`${BASE}/auth/login`, async ({ request }) => {
      await record(request);
      session = { permissions: ADMIN, uiLocale: null };
      return HttpResponse.json(me());
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => server.close());

function open(path: string) {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider api={api} channel={createSessionChannel('canal-app')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const email = () => screen.getByLabelText(fr.admin.login.email) as HTMLInputElement;
const password = () => screen.getByLabelText(fr.admin.login.password) as HTMLInputElement;
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const fill = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
async function signIn(path = '/login') {
  open(path);
  await heading(fr.admin.login.title);
  fill(email(), 'rasoa@example.test');
  fill(password(), 'secret de test');
  fireEvent.click(button(fr.admin.login.submit));
}

describe('connexion', () => {
  it('signale chaque champ vide ou mal formé et place le focus sur le premier', async () => {
    open('/login');
    await heading(fr.admin.login.title);
    fireEvent.click(button(fr.admin.login.submit));
    expect(screen.getAllByText(fr.common.fieldErrors.required)).toHaveLength(2);
    expect(document.activeElement).toBe(email());
    fill(email(), 'rasoa');
    fill(password(), 'x');
    fireEvent.click(button(fr.admin.login.submit));
    expect(screen.getByText(fr.admin.login.badEmail)).toBeDefined();
    expect(sent).toEqual([]);
  });
  it('affiche ou masque le mot de passe et prévient du verrouillage des majuscules', async () => {
    open('/login');
    await heading(fr.admin.login.title);
    const toggle = button(fr.admin.login.show);
    expect([password().type, toggle.getAttribute('aria-pressed')]).toEqual(['password', 'false']);
    fireEvent.click(toggle);
    expect([password().type, toggle.getAttribute('aria-pressed')]).toEqual(['text', 'true']);
    fireEvent.keyDown(password(), { key: 'A', modifierCapsLock: true });
    expect(screen.getByText(fr.admin.login.capsLock)).toBeDefined();
    fireEvent.keyUp(password(), { key: 'a' });
    expect(screen.queryByText(fr.admin.login.capsLock)).toBeNull();
  });
  it.each([
    [401, 'AUTH_INVALID_CREDENTIALS'],
    [403, 'AUTH_ACCOUNT_DISABLED'],
  ] as const)('explique un refus %s et vide le mot de passe', async (status, code) => {
    server.use(http.post(`${BASE}/auth/login`, () => refuse(status, code)));
    await signIn();
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.errors[code]);
    expect(password().value).toBe('');
    expect(document.activeElement).toBe(password());
  });
  it('décompte un verrouillage puis rend le bouton', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    server.use(http.post(`${BASE}/auth/login`, () => refuse(423, 'AUTH_ACCOUNT_LOCKED', { retryAfterSeconds: 3 })));
    await signIn();
    expect((await screen.findByRole('alert')).textContent).toContain('3');
    expect(button(fr.admin.login.submit).disabled).toBe(true);
    for (let second = 0; second < 3; second += 1) await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(button(fr.admin.login.submit).disabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('envoie « se souvenir de moi » et ouvre la page demandée', async () => {
    open('/login?next=%2Fusers');
    await heading(fr.admin.login.title);
    fill(email(), ' rasoa@example.test ');
    fill(password(), 'secret de test');
    fireEvent.click(screen.getByRole('checkbox', { name: fr.admin.login.remember }));
    fireEvent.click(button(fr.admin.login.submit));
    await heading(fr.admin.nav.users);
    expect(sent[0]?.body).toEqual({ email: 'rasoa@example.test', password: 'secret de test', remember: true });
  });
  it('ignore une destination inconnue', async () => {
    await signIn('/login?next=%2F%2Fevil.test');
    expect(await heading(fr.admin.nav.home)).toBeDefined();
  });
});

describe('coquille', () => {
  it('renvoie une personne anonyme à la connexion', async () => {
    open('/users');
    expect(await heading(fr.admin.login.title)).toBeDefined();
  });
  it('masque les entrées interdites et explique le refus', async () => {
    session = { permissions: { dashboard: { view: true } }, uiLocale: null };
    open('/users');
    expect(await heading(fr.admin.forbidden.title)).toBeDefined();
    const menu = screen.getByRole('navigation', { name: fr.admin.nav.label });
    expect(within(menu).getByRole('link', { name: fr.admin.nav.home })).toBeDefined();
    expect(within(menu).queryByRole('link', { name: fr.admin.nav.users })).toBeNull();
  });
  it('range Traductions, Langues et Glossaire dans leur groupe du menu quand le rôle y a droit', async () => {
    session = { permissions: { dashboard: { view: true }, fiteny: { view: true } }, uiLocale: null };
    open('/users');
    const menu = await screen.findByRole('navigation', { name: fr.admin.nav.label });
    expect(within(menu).getAllByText(fr.admin.shell.groupLanguages).length).toBeGreaterThan(1);
    for (const name of [fr.admin.nav.translations, fr.admin.nav.languages, fr.admin.nav.glossary]) expect(within(menu).getByRole('link', { name })).toBeDefined();
  });
  it('ne montre pas ce groupe à un rôle sans le droit « fiteny »', async () => {
    session = { permissions: { dashboard: { view: true } }, uiLocale: null };
    open('/users');
    const menu = await screen.findByRole('navigation', { name: fr.admin.nav.label });
    expect(within(menu).queryAllByText(fr.admin.shell.groupLanguages)).toHaveLength(0);
  });
  it('ne montre pas les fiches d’une section dans une autre, le temps de la charger', async () => {
    session = { permissions: { dashboard: { view: true }, olona: { view: true }, mpitandrina: { view: true } }, uiLocale: null };
    const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
    server.use(
      http.get(`${BASE}/persons`, () =>
        HttpResponse.json({ data: [{ id: 'p1', name: 'RAKOTOMANGA I', groupId: 'g1', yearsLabel: null, status: 'draft', version: 1, publishedAt: null, deletedAt: null }], meta }),
      ),
      http.get(`${BASE}/groups`, () => HttpResponse.json({ data: [] })),
      http.get(`${BASE}/pastors`, () => new Promise<never>(() => {})),
    );
    open('/persons');
    await screen.findByRole('cell', { name: 'RAKOTOMANGA I' });
    fireEvent.click(within(screen.getByRole('navigation', { name: fr.admin.nav.label })).getByRole('link', { name: new RegExp(fr.admin.nav.pastors) }));
    await heading(fr.admin.nav.pastors);
    expect(screen.queryByRole('cell', { name: 'RAKOTOMANGA I' })).toBeNull();
  });
  it('a un lien d’évitement qui place le focus sans changer de page', async () => {
    session = { permissions: ADMIN, uiLocale: null };
    open('/users');
    await heading(fr.admin.nav.users);
    fireEvent.click(screen.getByRole('link', { name: fr.admin.skip }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(fr.admin.nav.users);
  });
  it('enregistre la langue choisie et l’applique', async () => {
    session = { permissions: ADMIN, uiLocale: null };
    server.use(
      http.patch(`${BASE}/auth/me/preferences`, async ({ request }) => {
        await record(request);
        session = { permissions: ADMIN, uiLocale: 'en' };
        return HttpResponse.json(me());
      }),
    );
    open('/');
    await heading(fr.admin.nav.home);
    fireEvent.click(screen.getByRole('button', { name: /English/ }));
    expect(await heading(en.admin.nav.home)).toBeDefined();
    expect(sent).toEqual([{ path: '/auth/me/preferences', body: { uiLocale: 'en' } }]);
    expect(document.documentElement.lang).toBe('en');
  });
  it('déconnecte même quand l’API ne répond pas', async () => {
    session = { permissions: ADMIN, uiLocale: null };
    server.use(http.post(`${BASE}/auth/logout`, () => HttpResponse.error()));
    open('/');
    await heading(fr.admin.nav.home);
    fireEvent.click(button(fr.admin.shell.signOut));
    expect(await heading(fr.admin.login.title)).toBeDefined();
  });
});

describe('mots de passe', () => {
  const choose = (fresh: string, confirm: string) => {
    fill(screen.getByLabelText(fr.admin.password.fresh), fresh);
    fill(screen.getByLabelText(fr.admin.password.confirm), confirm);
    fireEvent.click(button(fr.admin.password.submit));
  };

  it('confirme une demande de réinitialisation', async () => {
    server.use(accept('post', '/auth/password/forgot', 202));
    open('/forgot');
    await heading(fr.admin.forgot.title);
    fill(email(), 'rasoa@example.test');
    fireEvent.click(button(fr.admin.forgot.submit));
    expect((await screen.findByRole('status')).textContent).toBe(fr.admin.forgot.sent);
    expect(sent[0]?.body).toEqual({ email: 'rasoa@example.test' });
  });
  it.each([
    ['/reset', '/auth/password/reset', fr.admin.password.resetTitle],
    ['/invitation', '/auth/invitations/accept', fr.admin.password.inviteTitle],
  ])('%s : vérifie la confirmation puis envoie le jeton', async (page, path, title) => {
    server.use(accept('post', path, 204));
    open(`${page}?token=jeton-de-test`);
    await heading(title);
    choose('une longue phrase', 'autre chose');
    expect(screen.getByText(fr.admin.password.mismatch)).toBeDefined();
    choose('une longue phrase', 'une longue phrase');
    expect((await screen.findByRole('status')).textContent).toBe(fr.admin.password.done);
    expect(sent).toEqual([{ path, body: { token: 'jeton-de-test', password: 'une longue phrase' } }]);
  });
  it.each([
    [{ field: 'password', code: 'too_common' }, fr.common.fieldErrors.too_common],
    [{ field: 'token', code: 'invalid' }, fr.admin.password.badLink],
  ])('explique le refus du serveur (%o)', async (error, shown) => {
    server.use(http.post(`${BASE}/auth/password/reset`, () => refuse(422, 'VALIDATION_ERROR', { errors: [error] })));
    open('/reset?token=jeton-de-test');
    await heading(fr.admin.password.resetTitle);
    choose('une longue phrase', 'une longue phrase');
    await waitFor(() => expect(screen.getByText(shown, { exact: false })).toBeDefined());
  });
});
