import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { legacyHashPath } from '../src/legacy/hash';
import { LEGACY_ENTRIES } from '../src/legacy/table';
import { GET } from '../src/app/api/legacy/[id]/route';
import { resetLocalesCache } from '../src/lib/locales';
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
  resetLocalesCache();
  api.routes.set('/api/v1/public/languages', { body: { data: [language('mg'), language('fr')] } });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const entry = (id: string, label: string, text: string) => ({ id, label, sortYear: null, categorySlug: null, text, facts: [], persons: [], locale: 'mg', fallback: false });
const serve = (entries: ReturnType<typeof entry>[]) =>
  api.routes.set('/api/v1/public/timelines/building', { body: { data: { key: 'building', title: 'T', categoryLabel: 'C', categories: [], locale: 'mg', fallback: false, entries }, meta: meta() } });
const get = async (id: string, lang?: string) => {
  const res = await GET(new Request(`http://web.test/api/legacy/${id}${lang === undefined ? '' : `?lang=${encodeURIComponent(lang)}`}`), { params: Promise.resolve({ id }) });
  return { status: res.status, location: res.headers.get('location') };
};

describe('anciens liens du prototype', () => {
  it('connaît les 49 identifiants (27 « h », 22 « b »)', () => {
    const ids = Object.keys(LEGACY_ENTRIES);
    expect(ids).toHaveLength(49);
    expect(ids.filter((id) => id.startsWith('h'))).toHaveLength(27);
    expect(ids.filter((id) => id.startsWith('b'))).toHaveLength(22);
  });
  it('traduit les ancres de la page d’accueil en adresses', () => {
    expect(legacyHashPath('#taona-b2', 'fr')).toBe('/api/legacy/b2?lang=fr');
    expect(legacyHashPath('#sampana-sa', 'fr')).toBe('/fr/sampana/sa');
    expect(legacyHashPath('#olona', 'mg')).toBe('/mg/olona');
    expect(legacyHashPath('#jobily-tantara', 'mg')).toBe('/mg/jobily');
    for (const hash of ['', '#tanana', '#taona-', '#taona-../x', '#sampana-//evil', '#taona-b2/..', '#autre']) expect(legacyHashPath(hash, 'mg')).toBeUndefined();
  });
  it('redirige vers l’entrée de même libellé et même début de texte, dans la langue demandée', async () => {
    const target = LEGACY_ENTRIES.b2 as { label: string; start: string };
    serve([entry('01J00000000000000000000001', target.label, 'Un autre texte de la même année'), entry('01J00000000000000000000002', target.label, `${target.start} et la suite`)]);
    await expect(get('b2', 'fr')).resolves.toEqual({ status: 308, location: '/fr/fiangonana/01J00000000000000000000002' });
    expect(api.hits.at(-1)).toBe('/api/v1/public/timelines/building?lang=mg');
  });
  it('retombe sur l’accueil pour un identifiant inconnu, une entrée disparue ou une API arrêtée', async () => {
    await expect(get('zz99', 'fr')).resolves.toEqual({ status: 307, location: '/fr' });
    serve([]);
    await expect(get('b2', 'fr')).resolves.toEqual({ status: 307, location: '/fr' });
    api.routes.delete('/api/v1/public/timelines/building');
    await expect(get('b2')).resolves.toEqual({ status: 307, location: '/mg' });
  });
  it('ne prend jamais l’adresse de redirection d’une entrée utilisateur', async () => {
    for (const lang of ['//evil.test', 'https://evil.test', 'xx', '..']) await expect(get('zz', lang)).resolves.toEqual({ status: 307, location: '/mg' });
  });
});
