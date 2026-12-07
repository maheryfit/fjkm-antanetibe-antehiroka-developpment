import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EntryView, TimelineView, entryStaticParams } from '../src/features/timeline';
import { meta, startFakeApi, stubEnv, testEnv, type FakeApi } from './helpers';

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

const timeline = {
  key: 'town-church',
  title: 'Frise',
  categoryLabel: 'Sokajy',
  categories: [],
  locale: 'mg',
  fallback: false,
  entries: [{ id: '01J00000000000000000000001', label: '1873', sortYear: 1873, categorySlug: null, text: 'x', facts: [], persons: [], locale: 'mg', fallback: false }],
};
const ID = '01J00000000000000000000001';

describe('pages de frise', () => {
  it('lit la frise dans la langue de la page et la passe au composant', async () => {
    api.routes.set('/api/v1/public/timelines/town-church', { body: { data: timeline, meta: meta('fr') } });
    const element = await TimelineView({ locale: 'fr', timeline: 'town-church' });
    expect(api.hits).toEqual(['/api/v1/public/timelines/town-church?lang=fr']);
    expect(element.props).toMatchObject({ base: '/fiainana', locale: 'fr', timeline: { title: 'Frise' } });
  });
  it('une frise absente est une page introuvable ; une panne reste une erreur', async () => {
    await expect(TimelineView({ locale: 'fr', timeline: 'building' })).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    api.routes.set('/api/v1/public/timelines/town-church', { status: 500, body: {} });
    await expect(TimelineView({ locale: 'mg', timeline: 'town-church' })).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  });
  it('une entrée absente ou un identifiant qui n’en est pas un ⇒ introuvable, sans appeler l’API', async () => {
    await expect(EntryView({ locale: 'mg', timeline: 'building', id: ID })).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    api.hits.length = 0;
    await expect(EntryView({ locale: 'mg', timeline: 'building', id: '../../admin' })).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    expect(api.hits).toEqual([]);
  });
  it('lit le détail et choisit la rubrique de retour', async () => {
    const detail = { ...timeline.entries[0], photos: [], previous: null, next: null };
    api.routes.set(`/api/v1/public/timelines/building/entries/${ID}`, { body: { data: detail, meta: meta() } });
    const element = await EntryView({ locale: 'mg', timeline: 'building', id: ID });
    expect(element.props).toMatchObject({ base: '/fiangonana', section: 'fiangonana' });
  });
  it('prépare une page par entrée, et aucune quand l’API est arrêtée', async () => {
    api.routes.set('/api/v1/public/timelines/town-church', { body: { data: timeline, meta: meta() } });
    await expect(entryStaticParams('mg', 'town-church')).resolves.toEqual([{ id: ID }]);
    vi.stubEnv('API_INTERNAL_URL', 'http://127.0.0.1:9/api/v1');
    await expect(entryStaticParams('mg', 'town-church')).resolves.toEqual([]);
  });
});
