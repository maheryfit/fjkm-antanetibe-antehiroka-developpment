import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import proxy from '../src/proxy';
import { resetLocalesCache } from '../src/lib/locales';
import { language, startFakeApi, stubEnv, testEnv, type FakeApi } from './helpers';

let api: FakeApi;
beforeAll(async () => {
  api = await startFakeApi();
});
afterAll(async () => api.stop());
beforeEach(() => {
  stubEnv(testEnv(api.url));
  resetLocalesCache();
  api.routes.set('/api/v1/public/languages', { body: { data: [language('mg'), language('fr'), language('en')] } });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const call = (path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`http://web.test${path}`, { headers }));
const location = (res: Response) => res.headers.get('location') ?? '';

describe('routage par langue', () => {
  it('/ redirige vers la langue du cookie, puis Accept-Language, puis la langue source', async () => {
    expect(location(await call('/', { cookie: 'fjkm_locale=en', 'accept-language': 'fr' }))).toBe('http://web.test/en');
    expect(location(await call('/', { 'accept-language': 'fr-CA,fr;q=0.8' }))).toBe('http://web.test/fr');
    expect(location(await call('/', {}))).toBe('http://web.test/mg');
    expect((await call('/')).status).toBe(307);
  });
  it('conserve le chemin et la requête des liens sans langue', async () => {
    expect(location(await call('/olona?x=1', { 'accept-language': 'fr' }))).toBe('http://web.test/fr/olona?x=1');
  });
  it('laisse passer une langue publique et la retient dans un cookie sans donnée personnelle', async () => {
    const res = await call('/fr/olona');
    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('fjkm_locale=fr');
    expect(cookie.toLowerCase()).toContain('samesite=lax');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('Max-Age=31536000');
  });
  it('ne repose pas un cookie déjà à jour', async () => {
    expect((await call('/fr', { cookie: 'fjkm_locale=fr' })).headers.get('set-cookie')).toBeNull();
  });
  it('laisse /xx tomber en 404 (langue non publique) sans redirection', async () => {
    const res = await call('/xx');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-middleware-rewrite') ?? res.headers.get('x-middleware-next')).toBeTruthy();
    expect(res.headers.get('set-cookie')).toBeNull();
  });
  it('ignore un cookie de langue non publique', async () => {
    expect(location(await call('/', { cookie: 'fjkm_locale=xx' }))).toBe('http://web.test/mg');
  });
  it('sans détection, / va toujours vers la langue source', async () => {
    vi.stubEnv('NEXT_PUBLIC_LOCALE_DETECTION', 'false');
    expect(location(await call('/', { cookie: 'fjkm_locale=en', 'accept-language': 'fr' }))).toBe('http://web.test/mg');
  });
});
