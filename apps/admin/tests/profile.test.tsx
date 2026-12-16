import { loadMessages } from '@fjkm/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
const l = fr.admin.profile;
const server = setupServer();

// Valeurs de test propres à ce fichier : aucun vrai mot de passe.
const OLD = 'ancien-mot-de-passe-test';
const NEW = 'nouveau-mot-de-passe-test';

let sent: unknown[];
let answer: () => Response;
const refuse = (status: number, code: string, extra: object = {}) => HttpResponse.json({ status, code, requestId: 'r', ...extra }, { status });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  sent = [];
  answer = () => new HttpResponse(null, { status: 204 });
  server.use(
    // Sans permission de module : le menu ne lit aucun compteur, la page profil n'en demande aucune.
    http.get(`${BASE}/auth/me`, () =>
      HttpResponse.json({ data: { user: { id: '1', name: 'Rasoa', email: 'rasoa@example.test', uiLocale: null, role: { id: '2', key: 'editor', name: 'Rédactrice' } }, permissions: {}, csrfToken: 'c', session: {} } }),
    ),
    http.post(`${BASE}/auth/password/change`, async ({ request }) => {
      sent.push(await request.json());
      return answer();
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const open = (path = '/profile') => {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider api={api} channel={createSessionChannel('canal-profile')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const fill = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: l.submit }));
const ready = () => screen.findByRole('heading', { level: 1, name: l.title });
const fillAll = (current = OLD, fresh = NEW, confirm = fresh) => {
  fill(l.current, current);
  fill(l.fresh, fresh);
  fill(l.confirm, confirm);
};

describe('profil et changement de mot de passe', () => {
  it('montre le compte de la personne connectée et ouvre la page depuis le menu', async () => {
    open('/inconnu');
    fireEvent.click(await screen.findByRole('link', { name: fr.admin.shell.profile }));
    await ready();
    expect(screen.getByText('Rasoa', { selector: 'dd' })).toBeTruthy();
    expect(screen.getByText('rasoa@example.test', { selector: 'dd' })).toBeTruthy();
    expect(screen.getByText('Rédactrice', { selector: 'dd' })).toBeTruthy();
  });

  it('les champs sont des champs de mot de passe, avec les bonnes indications au navigateur', async () => {
    open();
    await ready();
    expect(field(l.current).type).toBe('password');
    expect(field(l.current).autocomplete).toBe('current-password');
    expect(field(l.fresh).autocomplete).toBe('new-password');
    expect(field(l.confirm).type).toBe('password');
  });

  it('exige les champs et la confirmation avant d’envoyer quoi que ce soit', async () => {
    open();
    await ready();
    submit();
    expect(screen.getAllByText(fr.common.fieldErrors.required)).toHaveLength(2);
    fillAll(OLD, NEW, 'autre-chose');
    submit();
    expect(await screen.findByText(l.mismatch)).toBeTruthy();
    expect(sent).toEqual([]);
  });

  it('envoie l’actuel et le nouveau, annonce le succès et vide les trois champs', async () => {
    open();
    await ready();
    fillAll();
    submit();
    expect(await screen.findByText(l.changed)).toBeTruthy();
    expect(sent).toEqual([{ currentPassword: OLD, newPassword: NEW }]);
    await waitFor(() => expect([field(l.current).value, field(l.fresh).value, field(l.confirm).value]).toEqual(['', '', '']));
    // Rien n'est gardé dans le navigateur.
    expect(JSON.stringify({ ...localStorage })).not.toContain(NEW);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(NEW);
  });

  it('signale un mot de passe actuel faux sur son champ, sans vider la saisie', async () => {
    answer = () => refuse(422, 'VALIDATION_ERROR', { errors: [{ field: 'currentPassword', code: 'invalid' }] });
    open();
    await ready();
    fillAll();
    submit();
    expect(await screen.findByText(l.wrongCurrent)).toBeTruthy();
    expect(field(l.fresh).value).toBe(NEW);
  });

  it.each(['too_common', 'reused', 'too_short', 'contains_identity'] as const)('explique le refus « %s » sur le nouveau mot de passe', async (code) => {
    answer = () => refuse(422, 'VALIDATION_ERROR', { errors: [{ field: 'password', code }] });
    open();
    await ready();
    fillAll();
    submit();
    expect(await screen.findByText(fr.common.fieldErrors[code])).toBeTruthy();
  });

  it('annonce un compte verrouillé avec le délai, et garde la saisie', async () => {
    answer = () => refuse(423, 'AUTH_ACCOUNT_LOCKED', { retryAfterSeconds: 30 });
    open();
    await ready();
    fillAll();
    submit();
    expect((await screen.findByRole('alert')).textContent).toBe(fr.common.errors.AUTH_ACCOUNT_LOCKED.replace('{seconds}', '30'));
    expect(field(l.current).value).toBe(OLD);
  });
});
