import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApi } from '../src/api/client';

const BASE = 'http://api.test/api/v1';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const KEY = /^[A-Za-z0-9_-]{16,64}$/;
const problem = (status: number, code: string) => HttpResponse.json({ type: 'about:blank', title: code, status, code, requestId: 'r' }, { status });
const created = () => HttpResponse.json({ data: { id: '1' } }, { status: 201 });

let keys: (string | null)[];
let answers: (() => Response)[];
const noLocks = { request: async <T>(_name: string, work: () => Promise<T>) => work() } as unknown as LockManager;
const client = () => createApi({ basePath: BASE, lockName: 'canal-refresh', locks: noLocks });
/** La route enregistre la clé reçue puis rend la réponse prévue (la dernière est répétée). */
const route = (method: 'post' | 'get' | 'put' | 'patch' | 'delete', path: string) =>
  http[method](`${BASE}${path}`, ({ request }) => {
    keys.push(request.headers.get('idempotency-key'));
    return (answers.length > 1 ? answers.shift() : answers[0])?.() ?? created();
  });
beforeEach(() => {
  keys = [];
  answers = [created];
});

describe('clé d’idempotence côté client', () => {
  it('chaque création en reçoit une, bien formée ; les autres méthodes et l’authentification, aucune', async () => {
    server.use(route('post', '/persons'), route('get', '/persons'), route('put', '/persons/1'), route('patch', '/persons/1'), route('delete', '/persons/1'), route('post', '/auth/password/change'));
    const api = client();
    await api.post('/persons', { name: 'Rakoto' });
    expect(keys[0]).toMatch(KEY);
    keys = [];
    await api.get('/persons');
    await api.put('/persons/1', {});
    await api.patch('/persons/1', {});
    await api.del('/persons/1');
    await api.post('/auth/password/change', { currentPassword: 'a', newPassword: 'b' });
    expect(keys).toEqual([null, null, null, null, null]);
  });

  it('une clé imposée par l’appelant est envoyée telle quelle', async () => {
    server.use(route('post', '/persons'));
    await client().post('/persons', { name: 'Rakoto' }, { idempotencyKey: 'cle-choisie-par-appelant-1234' });
    expect(keys).toEqual(['cle-choisie-par-appelant-1234']);
  });

  it('après un succès, le même envoi est une nouvelle création : nouvelle clé', async () => {
    server.use(route('post', '/persons'));
    const api = client();
    await api.post('/persons', { name: 'Rakoto' });
    await api.post('/persons', { name: 'Rakoto' });
    expect(keys[0]).toMatch(KEY);
    expect(keys[1]).toMatch(KEY);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('un contenu différent a une clé différente', async () => {
    server.use(route('post', '/persons'));
    const api = client();
    answers = [() => problem(503, 'NOT_READY')];
    await expect(api.post('/persons', { name: 'Rakoto' })).rejects.toThrow();
    await expect(api.post('/persons', { name: 'Andria' })).rejects.toThrow();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it.each([
    ['réseau coupé', () => HttpResponse.error()],
    ['erreur du serveur', () => problem(500, 'INTERNAL_ERROR')],
    ['service indisponible', () => problem(503, 'NOT_READY')],
    ['création encore en cours', () => problem(409, 'IDEMPOTENCY_IN_PROGRESS')],
  ])('résultat incertain (%s) : le même envoi garde la même clé, puis le serveur rejoue', async (_label, failure) => {
    server.use(route('post', '/persons'));
    const api = client();
    answers = [failure as () => Response, created];
    await expect(api.post('/persons', { name: 'Rakoto' })).rejects.toThrow();
    await api.post('/persons', { name: 'Rakoto' });
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    // Réussi : la clé est oubliée.
    keys = [];
    await api.post('/persons', { name: 'Rakoto' });
    expect(keys[0]).not.toBeNull();
  });

  it.each([
    ['validation', () => problem(422, 'VALIDATION_ERROR')],
    ['droits', () => problem(403, 'FORBIDDEN')],
    ['doublon', () => problem(409, 'CONFLICT_UNIQUE')],
  ])('refus clair (%s) : la clé est oubliée, la correction repart à neuf', async (_label, failure) => {
    server.use(route('post', '/persons'));
    const api = client();
    answers = [failure as () => Response, created];
    await expect(api.post('/persons', { name: 'Rakoto' })).rejects.toThrow();
    await api.post('/persons', { name: 'Rakoto' });
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('un envoi de fichier reçoit une clé par envoi, sans mémoire', async () => {
    server.use(route('post', '/media'));
    const api = client();
    const form = () => {
      const data = new FormData();
      data.append('file', new Blob(['x'], { type: 'image/png' }), 'sary.png');
      return data;
    };
    await api.upload('/media', form());
    await api.upload('/media', form());
    expect(keys[0]).toMatch(KEY);
    expect(keys[1]).toMatch(KEY);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('le rejeu après un renouvellement de session garde la même clé', async () => {
    let expired = true;
    server.use(
      http.post(`${BASE}/persons`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key'));
        return expired ? problem(401, 'AUTH_TOKEN_EXPIRED') : created();
      }),
      http.post(`${BASE}/auth/refresh`, () => {
        expired = false;
        return HttpResponse.json({ data: { csrfToken: 'neuf' } });
      }),
    );
    await client().post('/persons', { name: 'Rakoto' });
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });
});
