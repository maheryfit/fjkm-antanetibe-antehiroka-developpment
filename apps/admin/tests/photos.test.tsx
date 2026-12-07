import type { PhotoDto } from '@fjkm/contracts';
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
import { PhotoManager } from '../src/features/content/PhotoManager';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const p = fr.admin.content.photos;
const server = setupServer();

const photo = (id: string, extra: Partial<PhotoDto> = {}): PhotoDto => ({ id, url: `http://img.test/${id}.webp`, variants: [{ width: 480, url: `http://img.test/${id}-480.webp` }], width: 800, height: 600, alt: null, caption: null, sortOrder: 0, ...extra });
let calls: { method: string; path: string; body: unknown }[];
const refuse = (status: number, code: string, extra: object = {}) => HttpResponse.json({ status, code, requestId: 'r', ...extra }, { status });
// Le corps d'un formulaire n'est pas lu par le faux serveur (jsdom et msw ne s'accordent pas dessus) : il est relevé à l'envoi.
let forms: FormData[];
const record = async (request: Request) => {
  const type = request.headers.get('content-type') ?? '';
  const form = forms.at(-1);
  const body = type.startsWith('multipart/') ? Object.fromEntries([...(form ?? [])].map(([k, v]) => [k, typeof v === 'string' ? v : 'fichier'])) : await request.json().catch(() => null);
  calls.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body });
};
const on = (method: 'post' | 'patch' | 'put' | 'delete', path: string, answer: () => Response) =>
  server.use(http[method](`${BASE}${path}`, async ({ request }) => (await record(request), answer())));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  calls = [];
  forms = [];
  const original = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (init?.body instanceof FormData) forms.push(init.body);
    return original(input, init);
  });
  server.use(http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'R', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: {}, csrfToken: 'c', session: {} } })));
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function open(photos: PhotoDto[], canEdit = true) {
  const onChanged = vi.fn();
  const api = createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider api={api} channel={createSessionChannel('canal-photos')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter>
            <Toaster closeLabel="Fermer">
              <PhotoManager ownerType="person" ownerId="p1" photos={photos} canEdit={canEdit} onChanged={onChanged} />
            </Toaster>
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return onChanged;
}
const choose = (file: File) => fireEvent.change(screen.getByLabelText(p.choose), { target: { files: [file] } });
const png = () => new File(['x'], 'sary.png', { type: 'image/png' });

describe('photos', () => {
  it('affiche les photos avec leur texte alternatif, ou un état vide', async () => {
    open([photo('a', { alt: 'Rakoto en 1920' }), photo('b')]);
    // Une image sans texte alternatif est décorative pour les technologies d'assistance : on la lit dans le DOM.
    await waitFor(() => expect(document.querySelectorAll('img')).toHaveLength(2));
    const images = [...document.querySelectorAll('img')];
    expect(images.map((img) => [img.getAttribute('alt'), img.getAttribute('src')])).toEqual([['Rakoto en 1920', 'http://img.test/a-480.webp'], ['', 'http://img.test/b-480.webp']]);
    cleanup();
    open([]);
    expect(await screen.findByText(p.empty)).toBeDefined();
  });
  it('envoie le fichier avec le propriétaire puis prévient la page', async () => {
    on('post', '/media', () => HttpResponse.json({ data: photo('n') }, { status: 201 }));
    const onChanged = open([]);
    choose(png());
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({ method: 'POST', path: '/media', body: { ownerType: 'person', ownerId: 'p1', file: 'fichier' } });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(await screen.findByText(p.uploaded)).toBeDefined();
  });
  it.each([
    [415, 'UNSUPPORTED_MEDIA_TYPE'],
    [413, 'PAYLOAD_TOO_LARGE'],
  ] as const)('explique un refus %i', async (status, code) => {
    on('post', '/media', () => refuse(status, code));
    open([]);
    choose(png());
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.errors[code]);
  });
  it('explique une image illisible ou démesurée par le champ fichier', async () => {
    on('post', '/media', () => refuse(422, 'VALIDATION_ERROR', { errors: [{ field: 'file', code: 'too_large' }] }));
    open([]);
    choose(png());
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.fieldErrors.too_large);
  });
  it('enregistre le texte alternatif et la légende', async () => {
    on('patch', '/media/a', () => HttpResponse.json({ data: photo('a') }));
    open([photo('a')]);
    fireEvent.change(await screen.findByLabelText(p.alt), { target: { value: 'Rakoto' } });
    fireEvent.change(screen.getByLabelText(p.caption), { target: { value: 'Taona 1920' } });
    fireEvent.click(screen.getByRole('button', { name: p.save }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({ method: 'PATCH', path: '/media/a', body: { alt: 'Rakoto', caption: 'Taona 1920' } });
  });
  it('réordonne par boutons, sans glisser, et désactive les extrémités', async () => {
    on('put', '/media/order', () => HttpResponse.json({ data: [] }));
    open([photo('a'), photo('b'), photo('c')]);
    const items = await screen.findAllByRole('listitem');
    expect((within(items[0] as HTMLElement).getByRole('button', { name: p.moveUp }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(items[2] as HTMLElement).getByRole('button', { name: p.moveDown }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(items[2] as HTMLElement).getByRole('button', { name: p.moveUp }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({ method: 'PUT', path: '/media/order', body: { ownerType: 'person', ownerId: 'p1', mediaIds: ['a', 'c', 'b'] } });
  });
  it('confirme la suppression', async () => {
    on('delete', '/media/a', () => new HttpResponse(null, { status: 204 }));
    open([photo('a')]);
    fireEvent.click(await screen.findByRole('button', { name: p.remove }));
    expect(calls).toEqual([]);
    expect(document.activeElement?.textContent).toBe(fr.admin.form.cancel);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: p.remove }));
    await waitFor(() => expect(calls).toEqual([{ method: 'DELETE', path: '/media/a', body: null }]));
  });
  it('est en lecture seule sans le droit', async () => {
    open([photo('a')], false);
    await waitFor(() => expect(document.querySelectorAll('img')).toHaveLength(1));
    expect(screen.queryByLabelText(p.choose)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
