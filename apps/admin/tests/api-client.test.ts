import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createApi } from '../src/api/client';

const BASE = 'http://api.test/api/v1';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const problem = (status: number, code: string, extra: object = {}) =>
  HttpResponse.json({ type: 'about:blank', title: code, status, code, requestId: 'req-1', ...extra }, { status });

let expired: boolean;
let refreshes: number;
let locked: string[];
beforeEach(() => {
  expired = true;
  refreshes = 0;
  locked = [];
});
const locks = {
  request: async <T>(name: string, work: () => Promise<T>) => {
    locked.push(name);
    return work();
  },
} as unknown as LockManager;
const client = () => createApi({ basePath: BASE, lockName: 'canal-refresh', locks });

const refreshing = (answer: () => Response) =>
  http.post(`${BASE}/auth/refresh`, () => {
    refreshes += 1;
    return answer();
  });
const succeed = refreshing(() => {
  expired = false;
  return HttpResponse.json({ data: { csrfToken: 'neuf' } });
});
const guarded = (code = 'AUTH_TOKEN_EXPIRED') =>
  http.get(`${BASE}/users`, () => (expired ? problem(401, code) : HttpResponse.json({ data: [1], meta: { total: 1 } })));

describe('client HTTP', () => {
  it('envoie les cookies partout, le jeton CSRF et If-Match sur les écritures seulement', async () => {
    const seen: Request[] = [];
    server.use(
      http.all(`${BASE}/users/1`, ({ request }) => {
        seen.push(request);
        return HttpResponse.json({ data: {} });
      }),
    );
    const sent = vi.spyOn(globalThis, 'fetch');
    const api = client();
    api.setCsrf('jeton');
    await api.get('/users/1');
    await api.patch('/users/1', { name: 'A' }, { ifMatch: 3 });
    // Lu sur l'appel lui-même : l'intercepteur reconstruit la requête sans cette option.
    expect(sent.mock.calls.map(([, init]) => init?.credentials)).toEqual(['include', 'include']);
    sent.mockRestore();
    expect(seen[0]?.headers.get('x-csrf-token')).toBeNull();
    expect(seen[1]?.headers.get('x-csrf-token')).toBe('jeton');
    expect(seen[1]?.headers.get('if-match')).toBe('"3"');
    await expect(seen[1]?.json()).resolves.toEqual({ name: 'A' });
  });
  it('envoie un formulaire avec le jeton CSRF, sans fixer le type, et le rejoue après un refresh', async () => {
    let attempts = 0;
    const seen: { type: string | null; csrf: string | null; fields: [string, string][] }[] = [];
    // Le corps n'est pas lu par le faux serveur (jsdom et msw ne s'accordent pas dessus) : on le lit à l'envoi.
    const sent: FormData[] = [];
    const original = globalThis.fetch;
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (init?.body instanceof FormData) sent.push(init.body);
      return original(input, init);
    });
    server.use(
      succeed,
      http.post(`${BASE}/media`, ({ request }) => {
        attempts += 1;
        const form = sent.at(-1);
        seen.push({ type: request.headers.get('content-type'), csrf: request.headers.get('x-csrf-token'), fields: [...(form ?? [])].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v as string]) });
        return attempts === 1 ? problem(401, 'AUTH_TOKEN_EXPIRED') : HttpResponse.json({ data: { id: 'm1' } }, { status: 201 });
      }),
    );
    const api = client();
    api.setCsrf('ancien');
    const form = new FormData();
    form.set('ownerType', 'person');
    form.set('file', new Blob(['x'], { type: 'image/png' }), 'sary.png');
    await expect(api.upload('/media', form)).resolves.toEqual({ data: { id: 'm1' } });
    expect(seen.map((s) => [s.csrf, s.fields])).toEqual([['ancien', [['ownerType', 'person']]], ['neuf', [['ownerType', 'person']]]]);
    expect(seen[0]?.type).toMatch(/^multipart\/form-data; boundary=/);
    expect(sent[0]).toBe(sent[1]);
    spy.mockRestore();
  });
  it('rend les données, accepte un 204 et type les erreurs', async () => {
    server.use(
      http.delete(`${BASE}/users/1`, () => new HttpResponse(null, { status: 204 })),
      http.post(`${BASE}/users`, () => problem(422, 'VALIDATION_ERROR', { errors: [{ field: 'name', code: 'required', message: 'x' }] })),
      http.post(`${BASE}/auth/login`, () => problem(423, 'AUTH_ACCOUNT_LOCKED', { retryAfterSeconds: 30 })),
      http.get(`${BASE}/panne`, () => new HttpResponse('<html>', { status: 502 })),
      http.get(`${BASE}/coupure`, () => HttpResponse.error()),
    );
    const api = client();
    await expect(api.del('/users/1')).resolves.toEqual({ data: undefined });
    await expect(api.post('/users', {})).rejects.toMatchObject({ status: 422, code: 'VALIDATION_ERROR', errors: [{ field: 'name' }], requestId: 'req-1' });
    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ code: 'AUTH_ACCOUNT_LOCKED', retryAfterSeconds: 30 });
    await expect(api.get('/panne')).rejects.toMatchObject({ status: 502, code: 'INTERNAL_ERROR' });
    await expect(api.get('/coupure')).rejects.toBeInstanceOf(ApiError);
    await expect(api.get('/coupure')).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
  });
  it.each(['AUTH_TOKEN_EXPIRED', 'AUTH_REQUIRED'])('sur %s : un seul refresh pour plusieurs requêtes, puis rejeu', async (code) => {
    server.use(guarded(code), succeed);
    const api = client();
    const results = await Promise.all([api.get('/users'), api.get('/users'), api.get('/users')]);
    expect(results.map((r) => r.data)).toEqual([[1], [1], [1]]);
    expect(refreshes).toBe(1);
    expect(locked).toEqual(['canal-refresh']);
  });
  it('rejoue l’écriture avec le jeton CSRF reçu au refresh', async () => {
    const tokens: (string | null)[] = [];
    server.use(
      succeed,
      http.post(`${BASE}/users`, ({ request }) => {
        tokens.push(request.headers.get('x-csrf-token'));
        return expired ? problem(401, 'AUTH_TOKEN_EXPIRED') : HttpResponse.json({ data: {} });
      }),
    );
    const api = client();
    api.setCsrf('ancien');
    await api.post('/users', {});
    expect(tokens).toEqual(['ancien', 'neuf']);
  });
  it.each([
    ['AUTH_REQUIRED', 'expired'],
    ['AUTH_SESSION_REVOKED', 'revoked'],
    ['AUTH_REFRESH_REUSED', 'revoked'],
  ])('refresh refusé (%s) : signale la déconnexion sans réessayer', async (code, reason) => {
    server.use(guarded(), refreshing(() => problem(401, code)));
    const api = client();
    const out = vi.fn();
    api.onSignedOut(out);
    await expect(api.get('/users')).rejects.toMatchObject({ status: 401 });
    expect(out).toHaveBeenCalledWith(reason);
    expect(refreshes).toBe(1);
  });
  it('session révoquée : aucun refresh', async () => {
    server.use(guarded('AUTH_SESSION_REVOKED'), succeed);
    const api = client();
    const out = vi.fn();
    api.onSignedOut(out);
    await expect(api.get('/users')).rejects.toMatchObject({ code: 'AUTH_SESSION_REVOKED' });
    expect(out).toHaveBeenCalledWith('revoked');
    expect(refreshes).toBe(0);
  });
  it('ne déconnecte pas quand le refresh échoue pour une panne', async () => {
    server.use(guarded(), refreshing(() => problem(500, 'INTERNAL_ERROR')));
    const api = client();
    const out = vi.fn();
    api.onSignedOut(out);
    await expect(api.get('/users')).rejects.toMatchObject({ status: 500 });
    expect(out).not.toHaveBeenCalled();
  });
});

describe('réponses 202 et 204', () => {
  it('rend le corps d’un 202 quand il y en a un (état d’une demande acceptée)', async () => {
    server.use(http.post(`${BASE}/analytics/sync`, () => HttpResponse.json({ data: { status: 'started' } }, { status: 202 })));
    expect((await client().post<{ status: string }>('/analytics/sync')).data).toEqual({ status: 'started' });
  });
  it('accepte un 202 sans corps et un 204', async () => {
    server.use(
      http.post(`${BASE}/a`, () => new HttpResponse(null, { status: 202 })),
      http.delete(`${BASE}/b`, () => new HttpResponse(null, { status: 204 })),
    );
    expect((await client().post('/a')).data).toBeUndefined();
    expect((await client().del('/b')).data).toBeUndefined();
  });
});
