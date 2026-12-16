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
import { GlossaryPage } from '../src/features/glossary/GlossaryPage';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const l = fr.admin.glossary;
const server = setupServer();

type Term = { id: string; term: string; doNotTranslate: boolean; notes: string | null; translations: Record<string, string> };
let terms: Term[];
let asked: URL[];
let sent: { method: string; path: string; body: unknown }[];
let permissions: Record<string, Record<string, boolean>>;
let taken: boolean;

const language = (code: string, isSource: boolean, translationEnabled: boolean) => ({ code, nameNative: code, nameEn: code, direction: 'ltr', isSource, fallbackCode: null, translationEnabled, publicEnabled: isSource, sortOrder: 0, uiAvailable: true });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  asked = [];
  sent = [];
  taken = false;
  permissions = { fiteny: { view: true, edit: true } };
  terms = [
    { id: '1', term: 'FJKM', doNotTranslate: true, notes: null, translations: {} },
    { id: '2', term: 'mpitandrina', doNotTranslate: false, notes: 'ministre du culte', translations: { fr: 'pasteur', en: 'pastor' } },
  ];
  const record = async (request: Request) => sent.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body: await request.clone().json().catch(() => undefined) });
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions, csrfToken: 'c', session: {} } })),
    http.get(`${BASE}/languages`, () => HttpResponse.json({ data: [language('mg', true, false), language('fr', false, true), language('en', false, true), language('xx', false, false)] })),
    http.get(`${BASE}/glossary`, ({ request }) => {
      asked.push(new URL(request.url));
      return HttpResponse.json({ data: terms });
    }),
    http.post(`${BASE}/glossary`, async ({ request }) => {
      await record(request);
      if (taken) return HttpResponse.json({ type: 'about:blank', title: 'Duplicate value.', status: 409, code: 'CONFLICT_UNIQUE', errors: [{ field: 'term', code: 'taken', message: 'Value already used.' }] }, { status: 409 });
      const body = sent.at(-1)?.body as Omit<Term, 'id' | 'notes'> & { notes?: string };
      terms = [...terms, { id: '9', notes: body.notes ?? null, ...body }];
      return HttpResponse.json({ data: terms.at(-1) }, { status: 201 });
    }),
    http.patch(`${BASE}/glossary/:id`, async ({ request, params }) => {
      await record(request);
      return HttpResponse.json({ data: terms.find((term) => term.id === params.id) });
    }),
    http.delete(`${BASE}/glossary/:id`, async ({ request, params }) => {
      await record(request);
      terms = terms.filter((term) => term.id !== params.id);
      return new HttpResponse(null, { status: 204 });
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
      <AuthProvider api={api} channel={createSessionChannel('canal-glossary')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <GlossaryPage />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
};
const dialog = () => within(screen.getByRole('dialog'));
const row = async (term: string) => within((await screen.findByText(term, { selector: 'strong' })).closest('tr') as HTMLElement);

describe('glossaire', () => {
  it('liste les termes avec leur traitement et leurs équivalents', async () => {
    open();
    const kept = await row('FJKM');
    expect(kept.getByText(l.badge.kept)).toBeTruthy();
    const translated = await row('mpitandrina');
    expect(translated.getByText(l.badge.translated)).toBeTruthy();
    expect(translated.getByText('fr : pasteur · en : pastor')).toBeTruthy();
    expect(translated.getByText('ministre du culte')).toBeTruthy();
  });

  it('cherche et filtre par traitement', async () => {
    open();
    await row('FJKM');
    fireEvent.change(screen.getByLabelText(l.search), { target: { value: 'pasteur' } });
    await waitFor(() => expect(asked.at(-1)?.searchParams.get('q')).toBe('pasteur'));
    fireEvent.change(screen.getByLabelText(l.filter), { target: { value: 'kept' } });
    await waitFor(() => expect(asked.at(-1)?.searchParams.get('doNotTranslate')).toBe('true'));
    fireEvent.change(screen.getByLabelText(l.filter), { target: { value: 'translated' } });
    await waitFor(() => expect(asked.at(-1)?.searchParams.get('doNotTranslate')).toBe('false'));
  });

  it('ajoute un terme avec un champ par langue traduisible, jamais la source ni une langue fermée', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: l.add }));
    await dialog().findByLabelText(l.term);
    expect(dialog().queryByLabelText(l.equivalent.replace('{locale}', 'mg'))).toBeNull();
    expect(dialog().queryByLabelText(l.equivalent.replace('{locale}', 'xx'))).toBeNull();
    fireEvent.change(dialog().getByLabelText(l.term), { target: { value: ' mpiandraikitra ' } });
    fireEvent.change(dialog().getByLabelText(l.equivalent.replace('{locale}', 'fr')), { target: { value: 'responsable' } });
    fireEvent.click(dialog().getByRole('button', { name: l.save }));
    expect(await screen.findByText(l.created)).toBeTruthy();
    expect(sent[0]).toEqual({ method: 'POST', path: '/glossary', body: { term: 'mpiandraikitra', doNotTranslate: false, translations: { fr: 'responsable' } } });
  });

  it('un nom propre n’a pas d’équivalent : les champs disparaissent et rien n’est envoyé', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: l.add }));
    fireEvent.change(await dialog().findByLabelText(l.term), { target: { value: 'Ambohijanaka' } });
    fireEvent.change(dialog().getByLabelText(l.equivalent.replace('{locale}', 'fr')), { target: { value: 'oublié' } });
    fireEvent.click(dialog().getByLabelText(l.doNotTranslate));
    expect(dialog().getByText(l.keptHint)).toBeTruthy();
    expect(dialog().queryByLabelText(l.equivalent.replace('{locale}', 'fr'))).toBeNull();
    fireEvent.click(dialog().getByRole('button', { name: l.save }));
    await screen.findByText(l.created);
    expect(sent[0]?.body).toEqual({ term: 'Ambohijanaka', doNotTranslate: true, translations: {} });
  });

  it('exige un terme et signale un terme déjà pris sur le champ', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: l.add }));
    await dialog().findByLabelText(l.term);
    fireEvent.click(dialog().getByRole('button', { name: l.save }));
    expect(await dialog().findByText(fr.common.fieldErrors.required)).toBeTruthy();
    expect(sent).toHaveLength(0);
    taken = true;
    fireEvent.change(dialog().getByLabelText(l.term), { target: { value: 'FJKM' } });
    fireEvent.click(dialog().getByRole('button', { name: l.save }));
    expect(await dialog().findByText(fr.common.fieldErrors.taken)).toBeTruthy();
  });

  it('modifie un terme existant', async () => {
    open();
    fireEvent.click((await row('mpitandrina')).getByRole('button', { name: `${l.edit} mpitandrina` }));
    expect(((await dialog().findByLabelText(l.equivalent.replace('{locale}', 'fr'))) as HTMLInputElement).value).toBe('pasteur');
    fireEvent.change(dialog().getByLabelText(l.equivalent.replace('{locale}', 'fr')), { target: { value: 'ministre' } });
    fireEvent.click(dialog().getByRole('button', { name: l.save }));
    expect(await screen.findByText(l.saved)).toBeTruthy();
    expect(sent[0]).toEqual({
      method: 'PATCH',
      path: '/glossary/2',
      body: { term: 'mpitandrina', doNotTranslate: false, notes: 'ministre du culte', translations: { fr: 'ministre', en: 'pastor' } },
    });
  });

  it('ne supprime qu’après confirmation', async () => {
    open();
    fireEvent.click((await row('FJKM')).getByRole('button', { name: `${l.delete} FJKM` }));
    expect(sent).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: l.delete }));
    expect(await screen.findByText(l.deleted)).toBeTruthy();
    expect(sent[0]).toEqual({ method: 'DELETE', path: '/glossary/1', body: undefined });
  });

  it('en lecture seule, aucune action n’est proposée', async () => {
    permissions = { fiteny: { view: true } };
    open();
    const kept = await row('FJKM');
    expect(kept.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('button', { name: l.add })).toBeNull();
  });
});
