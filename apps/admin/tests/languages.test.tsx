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
import { LanguagesPage } from '../src/features/languages/LanguagesPage';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.languages;
const server = setupServer();

const base = { direction: 'ltr', fallbackCode: null, sortOrder: 0, uiAvailable: true, translationEnabled: true, publicEnabled: false, isSource: false };
let languages: Record<string, unknown>[];
let patched: { code: string; body: unknown }[];
let permissions: Record<string, Record<string, boolean>>;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  patched = [];
  permissions = { fiteny: { view: true, edit: true } };
  languages = [
    { ...base, code: 'mg', nameNative: 'Malagasy', nameEn: 'Malagasy', isSource: true, publicEnabled: true, translationEnabled: false },
    { ...base, code: 'fr', nameNative: 'Français', nameEn: 'French', sortOrder: 1 },
    { ...base, code: 'xx', nameNative: 'Xxx', nameEn: 'Xxx', sortOrder: 2, uiAvailable: false },
  ];
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/languages`, () => HttpResponse.json({ data: languages })),
    http.patch(`${BASE}/languages/:code`, async ({ params, request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      patched.push({ code: String(params.code), body });
      languages = languages.map((language) => (language.code === params.code ? { ...language, ...body } : language));
      return HttpResponse.json({ data: languages.find((language) => language.code === params.code) });
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const open = () => {
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider api={api} channel={createSessionChannel('canal-languages')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <LanguagesPage />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const row = async (code: string) => within((await screen.findByText(code, { selector: 'code' })).closest('tr') as HTMLElement);

describe('langues du contenu', () => {
  it('montre l’état de chaque langue ; la langue source n’a aucune action', async () => {
    open();
    const source = await row('mg');
    expect(source.getByText(l.source)).toBeTruthy();
    expect(source.getByText(l.public)).toBeTruthy();
    expect(source.getByText(l.sourceNote)).toBeTruthy();
    expect(source.queryByRole('button')).toBeNull();
    const french = await row('fr');
    expect(french.getByText(l.notPublic)).toBeTruthy();
    expect(french.getByText(l.translating)).toBeTruthy();
  });

  it('n’ouvre une langue au public qu’après confirmation', async () => {
    open();
    fireEvent.click((await row('fr')).getByRole('button', { name: l.open }));
    expect(patched).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: l.open }));
    expect(await screen.findByText(l.saved)).toBeTruthy();
    expect(patched).toEqual([{ code: 'fr', body: { publicEnabled: true } }]);
    expect((await row('fr')).getByText(l.public)).toBeTruthy();
  });

  it('ferme la traduction d’une langue et règle son repli', async () => {
    languages[1] = { ...languages[1], publicEnabled: true };
    open();
    fireEvent.click((await row('fr')).getByRole('button', { name: l.disableTranslation }));
    await waitFor(() => expect(patched.at(-1)).toEqual({ code: 'fr', body: { translationEnabled: false } }));
    fireEvent.change((await row('fr')).getByLabelText(`${l.column.fallback} · fr`), { target: { value: 'mg' } });
    await waitFor(() => expect(patched.at(-1)).toEqual({ code: 'fr', body: { fallbackCode: 'mg' } }));
    fireEvent.change((await row('fr')).getByLabelText(`${l.column.fallback} · fr`), { target: { value: '' } });
    await waitFor(() => expect(patched.at(-1)).toEqual({ code: 'fr', body: { fallbackCode: null } }));
  });

  it('refuse d’ouvrir une langue sans textes d’interface', async () => {
    open();
    const unknown = await row('xx');
    expect((unknown.getByRole('button', { name: l.open }) as HTMLButtonElement).disabled).toBe(true);
    expect(unknown.getByText(l.uiMissing)).toBeTruthy();
  });

  it('en lecture seule, aucune action n’est proposée', async () => {
    permissions = { fiteny: { view: true } };
    open();
    const french = await row('fr');
    expect(french.queryByRole('button')).toBeNull();
    expect((french.getByLabelText(`${l.column.fallback} · fr`) as HTMLSelectElement).disabled).toBe(true);
  });
});
