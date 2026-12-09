import { publicPersonGroupSchema } from '@fjkm/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicApiError, publicGet } from '../src/lib/api';
import { language, meta, startFakeApi, stubEnv, testEnv, type FakeApi } from './helpers';

let api: FakeApi;
beforeAll(async () => {
  api = await startFakeApi();
});
afterAll(async () => api.stop());
beforeEach(() => {
  stubEnv(testEnv(api.url));
  api.routes.clear();
  api.hits.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const group = { slug: 'komity', title: 'Komity', locale: 'mg', fallback: false, persons: [] };
const options = { locale: 'fr', tags: ['persons'] };

describe('publicGet', () => {
  it('lit une réponse valide et envoie la langue demandée', async () => {
    api.routes.set('/api/v1/public/persons', { body: { data: [group], meta: meta('fr') } });
    const result = await publicGet('/persons', publicPersonGroupSchema.array(), options);
    expect(result.data).toEqual([group]);
    expect(result.meta.requestedLocale).toBe('fr');
    expect(api.hits).toEqual(['/api/v1/public/persons?lang=fr']);
  });
  it('rejette une réponse hors schéma sans exposer l’adresse interne', async () => {
    api.routes.set('/api/v1/public/persons', { body: { data: [{ slug: 3 }], meta: meta() } });
    const failure = await publicGet('/persons', publicPersonGroupSchema.array(), options).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(PublicApiError);
    expect(String((failure as Error).message)).not.toContain('127.0.0.1');
    expect(String((failure as Error).stack)).not.toContain(api.url);
  });
  it('traduit une erreur du serveur en erreur typée avec son code', async () => {
    api.routes.set('/api/v1/public/persons', { status: 422, body: { code: 'LOCALE_NOT_ENABLED' } });
    await expect(publicGet('/persons', publicPersonGroupSchema.array(), options)).rejects.toMatchObject({ status: 422, code: 'LOCALE_NOT_ENABLED' });
    api.routes.set('/api/v1/public/persons', { status: 500, body: { code: 'x'.repeat(10) } });
    await expect(publicGet('/persons', publicPersonGroupSchema.array(), options)).rejects.toMatchObject({ status: 500, code: 'UPSTREAM_ERROR' });
  });
  it('coupe après le délai configuré', async () => {
    vi.stubEnv('API_TIMEOUT_MS', '300');
    api.routes.set('/api/v1/public/persons', { body: { data: [], meta: meta() }, delayMs: 1500 });
    await expect(publicGet('/persons', publicPersonGroupSchema.array(), options)).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE' });
  });
  it('signale une API injoignable', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://127.0.0.1:9/api/v1');
    await expect(publicGet('/persons', publicPersonGroupSchema.array(), options)).rejects.toMatchObject({ status: null, code: 'UPSTREAM_UNAVAILABLE' });
  });
  it('encode la langue et refuse un chemin qui sortirait de /public', async () => {
    api.routes.set('/api/v1/public/persons', { body: { data: [], meta: meta() } });
    await publicGet('/persons', publicPersonGroupSchema.array(), { locale: 'a&b=c', tags: [] });
    expect(api.hits[0]).toBe('/api/v1/public/persons?lang=a%26b%3Dc');
    await expect(publicGet('/../admin', publicPersonGroupSchema.array(), options)).rejects.toMatchObject({ code: 'INVALID_PATH' });
    expect(language('mg').code).toBe('mg');
  });
});
