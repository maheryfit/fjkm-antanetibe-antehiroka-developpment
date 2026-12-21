import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi, type Api } from '../src/api/client';
import { AuthProvider, useAuth } from '../src/auth/AuthProvider';
import { Guard } from '../src/auth/guard';
import { createSessionChannel } from '../src/auth/session-channel';

const BASE = 'http://api.test/api/v1';
const server = setupServer();
let signedIn: boolean;
let calls: string[];
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  signedIn = true;
  calls = [];
  const me = () => ({ data: { user: { name: 'Rasoa' }, permissions: { olona: { view: true } }, csrfToken: 'c', session: {} } });
  const refused = (code: string) => HttpResponse.json({ status: 401, code, requestId: 'r' }, { status: 401 });
  server.use(
    http.get(`${BASE}/auth/me`, () => {
      calls.push('me');
      return signedIn ? HttpResponse.json(me()) : refused('AUTH_SESSION_REVOKED');
    }),
    http.post(`${BASE}/auth/refresh`, () => refused('AUTH_REQUIRED')),
    http.post(`${BASE}/auth/login`, () => HttpResponse.json(me())),
    http.post(`${BASE}/auth/logout`, () => {
      calls.push('logout');
      return HttpResponse.error();
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function Home() {
  const { me, signOut } = useAuth();
  return (
    <button type="button" onClick={() => void signOut()}>
      {me?.user.name}
    </button>
  );
}
function Login() {
  const { signIn, me } = useAuth();
  const location = useLocation();
  return (
    <button type="button" onClick={() => void signIn({ email: 'a@b.test', password: 'x', remember: false })}>
      login{location.search}
      {me?.user.name}
    </button>
  );
}

function open(path = '/users', channelName = 'canal') {
  const api: Api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  const queries = new QueryClient();
  const channel = createSessionChannel(channelName);
  const view = render(
    <QueryClientProvider client={queries}>
      <AuthProvider api={api} channel={channel} heartbeatSeconds={60}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/users" element={<Guard permission={{ module: 'olona', action: 'view' }}>{<Home />}</Guard>} />
            <Route
              path="/roles"
              element={
                <Guard permission={{ module: 'mpampiasa', action: 'view' }} forbidden={<p>interdit</p>}>
                  <Home />
                </Guard>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...view, api, queries, channel };
}

describe('session du back office', () => {
  it('ouvre la page quand la session vit, et refuse sans le droit', async () => {
    open('/users');
    expect(await screen.findByRole('button', { name: 'Rasoa' })).toBeDefined();
    cleanup();
    open('/roles');
    expect(await screen.findByText('interdit')).toBeDefined();
  });
  it('anonyme : renvoie à la connexion avec la page demandée, puis se connecte', async () => {
    signedIn = false;
    open('/users');
    const login = await screen.findByRole('button', { name: /login/ });
    expect(login.textContent).toContain('next=%2Fusers');
    fireEvent.click(login);
    await waitFor(() => expect(login.textContent).toContain('Rasoa'));
  });
  it('déconnexion : aboutit sans réseau, vide les données et prévient les autres onglets', async () => {
    const other = createSessionChannel('canal');
    const heard = vi.fn();
    other.subscribe(heard);
    const { queries } = open('/users');
    queries.setQueryData(['users'], ['privé']);
    fireEvent.click(await screen.findByRole('button', { name: 'Rasoa' }));
    const login = await screen.findByRole('button', { name: /login/ });
    expect(login.textContent).toBe('login');
    expect(queries.getQueryData(['users'])).toBeUndefined();
    await waitFor(() => expect(heard).toHaveBeenCalledWith('user'));
    other.close();
  });
  it('suit la déconnexion d’un autre onglet', async () => {
    const other = createSessionChannel('canal');
    open('/users');
    await screen.findByRole('button', { name: 'Rasoa' });
    act(() => other.broadcast('user'));
    expect(await screen.findByRole('button', { name: /login/ })).toBeDefined();
    other.close();
  });
  it.each(['focus', 'visibilitychange'])('vérifie la session au retour (%s) et sort si elle est révoquée, même sans canal', async (event) => {
    vi.stubGlobal('BroadcastChannel', undefined);
    open('/users');
    await screen.findByRole('button', { name: 'Rasoa' });
    // L'écouteur de focus est posé par un effet, qui peut passer après l'affichage : sans cette attente, sur une machine
    // lente l'évènement part avant l'écouteur et se perd (échec intermittent en CI).
    await act(async () => {});
    signedIn = false;
    act(() => void (event === 'focus' ? window : document).dispatchEvent(new Event(event)));
    const login = await screen.findByRole('button', { name: /login/ });
    expect(login.textContent).toContain('reason=revoked');
  });
  it('bat toutes les 60 secondes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    open('/users');
    await screen.findByRole('button', { name: 'Rasoa' });
    const before = calls.length;
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    await waitFor(() => expect(calls.length).toBe(before + 1));
  });
  it('ne touche jamais aux stockages du navigateur', async () => {
    const spies = [vi.spyOn(Storage.prototype, 'setItem'), vi.spyOn(Storage.prototype, 'getItem')];
    open('/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Rasoa' }));
    await screen.findByRole('button', { name: /login/ });
    // « debugLevel » : lu par l’intercepteur de test, pas par l’application.
    const keys = spies.flatMap((spy) => spy.mock.calls.map(([key]) => key));
    expect(keys.filter((key) => key !== 'debugLevel')).toEqual([]);
  });
});
