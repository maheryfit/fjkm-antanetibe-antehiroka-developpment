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

describe('politique de sécurité du contenu (AUTHENTICATION & SECURITY §9.1)', () => {
  const policyOf = (res: Response) => res.headers.get('content-security-policy') ?? '';
  const directive = (policy: string, name: string) => policy.split('; ').find((part) => part.startsWith(`${name} `)) ?? '';
  const nonceOf = (policy: string) => /'nonce-([A-Za-z0-9+/=_-]+)'/.exec(policy)?.[1] ?? '';

  it('autorise les seuls scripts du site portant le nonce de la requête', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_MEDIA_HOST', 'media.test:4000');
    const res = await call('/mg/olona');
    const policy = policyOf(res);
    const nonce = nonceOf(policy);
    expect(nonce.length).toBeGreaterThanOrEqual(20);
    expect(directive(policy, 'script-src')).toBe(`script-src 'self' 'nonce-${nonce}'`);
    expect(policy).not.toContain('unsafe-eval');
    expect(directive(policy, 'default-src')).toBe("default-src 'self'");
    expect(directive(policy, 'img-src')).toBe("img-src 'self' data: blob: media.test:4000");
    expect(directive(policy, 'frame-src')).toBe('frame-src https://www.google.com https://www.openstreetmap.org');
    for (const part of ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'", "connect-src 'self'"]) expect(policy).toContain(part);
  });
  it('transmet la politique et le nonce au rendu de la page', async () => {
    const res = await call('/fr');
    const nonce = nonceOf(policyOf(res));
    expect(res.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
    expect(res.headers.get('x-middleware-request-content-security-policy')).toBe(policyOf(res));
  });
  it('change de nonce à chaque requête, y compris sur une page introuvable', async () => {
    expect(nonceOf(policyOf(await call('/mg')))).not.toBe(nonceOf(policyOf(await call('/mg'))));
    expect(nonceOf(policyOf(await call('/xx')))).not.toBe('');
  });
  it('sans hôte des médias configuré, prend celui de l’API', async () => {
    const policy = policyOf(await call('/mg'));
    expect(directive(policy, 'img-src')).toBe(`img-src 'self' data: blob: ${new URL(api.url).host}`);
  });
});
