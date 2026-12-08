import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PastorsView, PersonView, PersonsView, personStaticParams } from '../src/features/people';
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

const person = { slug: 'rakotomanga-i', name: 'R', roleLabel: null, yearsLabel: null, note: null, locale: 'mg', fallback: false };
const groups = [{ slug: 'mpitantara', title: 'Mpitantara', locale: 'mg', fallback: false, persons: [person] }];

describe('pages olona et mpitandrina', () => {
  it('lit les olona dans la langue de la page', async () => {
    api.routes.set('/api/v1/public/persons', { body: { data: groups, meta: meta('fr') } });
    const element = await PersonsView({ locale: 'fr' });
    expect(api.hits).toContain('/api/v1/public/persons?lang=fr');
    expect(element.props).toMatchObject({ locale: 'fr', groups });
  });
  it('lit une fiche ; un slug inconnu ou invalide ⇒ 404 ; une panne reste une erreur', async () => {
    api.routes.set('/api/v1/public/persons/rakotomanga-i', { body: { data: { ...person, groupSlug: 'mpitantara', photos: [], entries: [] }, meta: meta() } });
    expect((await PersonView({ locale: 'mg', slug: 'rakotomanga-i' })).props).toMatchObject({ person: { slug: 'rakotomanga-i' } });
    await expect(PersonView({ locale: 'mg', slug: 'inconnu' })).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    api.hits.length = 0;
    await expect(PersonView({ locale: 'mg', slug: '../admin' })).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    expect(api.hits).toEqual([]);
    api.routes.set('/api/v1/public/persons/boom', { status: 500, body: {} });
    await expect(PersonView({ locale: 'mg', slug: 'boom' })).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  });
  it('lit les mpitandrina', async () => {
    api.routes.set('/api/v1/public/pastors', { body: { data: [], meta: meta() } });
    expect((await PastorsView({ locale: 'mg' })).props).toMatchObject({ pastors: [] });
  });
  it('prépare une page par personne, aucune quand l’API est arrêtée', async () => {
    api.routes.set('/api/v1/public/persons', { body: { data: groups, meta: meta() } });
    await expect(personStaticParams('mg')).resolves.toEqual([{ slug: 'rakotomanga-i' }]);
    vi.stubEnv('API_INTERNAL_URL', 'http://127.0.0.1:9/api/v1');
    await expect(personStaticParams('mg')).resolves.toEqual([]);
  });
});
