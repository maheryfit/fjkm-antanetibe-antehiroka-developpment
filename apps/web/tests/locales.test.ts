import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetLocalesCache, siteLocales } from '../src/lib/locales';
import { language, startFakeApi, stubEnv, testEnv, type FakeApi } from './helpers';

let api: FakeApi;
beforeAll(async () => {
  api = await startFakeApi();
});
afterAll(async () => api.stop());
beforeEach(() => {
  stubEnv(testEnv(api.url));
  api.routes.clear();
  api.hits.length = 0;
  resetLocalesCache();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const serve = (...languages: ReturnType<typeof language>[]) => api.routes.set('/api/v1/public/languages', { body: { data: languages } });

describe('langues du site', () => {
  it('ne garde que les langues publiques qui ont des messages d’interface', async () => {
    serve(language('mg'), language('fr'), language('xx'));
    const result = await siteLocales();
    expect(result.languages.map((l) => l.code)).toEqual(['mg', 'fr']);
    expect(result.source).toBe('mg');
  });
  it('suit la table : une langue de plus apparaît sans changer le code', async () => {
    serve(language('mg'));
    expect((await siteLocales()).languages.map((l) => l.code)).toEqual(['mg']);
    serve(language('mg'), language('en'));
    resetLocalesCache();
    expect((await siteLocales()).languages.map((l) => l.code)).toEqual(['mg', 'en']);
  });
  it('lit le sens d’écriture dans la table', async () => {
    serve(language('mg'), language('fr', { direction: 'rtl' }));
    expect((await siteLocales()).languages.find((l) => l.code === 'fr')?.direction).toBe('rtl');
  });
  it('garde la liste en mémoire et n’appelle pas l’API à chaque requête', async () => {
    serve(language('mg'));
    await siteLocales();
    await siteLocales();
    expect(api.hits).toHaveLength(1);
  });
  it('API arrêtée : la langue par défaut seule, puis la dernière liste connue', async () => {
    expect((await siteLocales()).languages.map((l) => l.code)).toEqual(['mg']);
    serve(language('mg'), language('fr'));
    resetLocalesCache();
    await siteLocales();
    api.routes.clear();
    resetLocalesCache({ keepStale: true });
    expect((await siteLocales()).languages.map((l) => l.code)).toEqual(['mg', 'fr']);
  });
});
