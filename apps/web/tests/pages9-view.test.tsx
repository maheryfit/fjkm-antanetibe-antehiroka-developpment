import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DepartmentView, DepartmentsView } from '../src/features/departments';
import { HomeView } from '../src/features/home';
import { JubileesView } from '../src/features/jubilees';
import { mapEmbedUrl } from '../src/config/maps';
import { PlaceView } from '../src/features/place';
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
  api.routes.set('/api/v1/public/languages', { body: { data: [language('mg'), language('fr')] } });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const department = {
  slug: 'sa',
  code: 'SA',
  name: null,
  title: 'Sekoly',
  foundedYear: null,
  foundedText: null,
  info: null,
  locale: 'mg',
  fallback: false,
};
const notFoundDigest = { digest: expect.stringContaining('404') };

describe('vues des dernières pages', () => {
  it('sampana : liste, détail, 404 sur un slug inconnu ou invalide', async () => {
    api.routes.set('/api/v1/public/departments', { body: { data: [department], meta: meta() } });
    expect((await DepartmentsView({ locale: 'fr' })).props).toMatchObject({ departments: [department] });
    api.routes.set('/api/v1/public/departments/sa', {
      body: { data: { ...department, verses: [], blocks: [], photos: [] }, meta: meta() },
    });
    expect((await DepartmentView({ locale: 'fr', slug: 'sa' })).props).toMatchObject({ verseLang: 'mg' });
    await expect(DepartmentView({ locale: 'fr', slug: 'inconnu' })).rejects.toMatchObject(notFoundDigest);
    await expect(DepartmentView({ locale: 'fr', slug: '../x' })).rejects.toMatchObject(notFoundDigest);
  });
  it('jobily : lit les jubilés et les compléments du site ; sans site, la liste reste', async () => {
    api.routes.set('/api/v1/public/jubilees', { body: { data: [], meta: meta() } });
    const element = await JubileesView({ locale: 'mg' });
    expect(element.props).toMatchObject({ jubilees: [], sourceLocale: 'mg' });
    expect(element.props.extras).toBeUndefined();
  });
  it('toerana : lieu principal ; 404 s’il n’y en a pas', async () => {
    await expect(PlaceView({ locale: 'mg' })).rejects.toMatchObject(notFoundDigest);
    const place = {
      name: 'F',
      type: 'church',
      address: null,
      lat: -18.8,
      lng: 47.4,
      hours: null,
      notes: null,
      isMain: true,
      coordinatesConfirmed: true,
      locale: 'mg',
      fallback: false,
    };
    api.routes.set('/api/v1/public/places/main', { body: { data: place, meta: meta() } });
    expect((await PlaceView({ locale: 'mg' })).props).toMatchObject({ place: { name: 'F' }, locale: 'mg' });
  });
  it('carte : Google quand une clé est donnée, OpenStreetMap sinon', () => {
    expect(mapEmbedUrl(-18.5, 47.5, undefined)).toBe(
      'https://www.openstreetmap.org/export/embed.html?bbox=47.495,-18.505,47.505,-18.495&layer=mapnik&marker=-18.5,47.5',
    );
    expect(mapEmbedUrl(-18.5, 47.5, 'k&y')).toBe('https://www.google.com/maps/embed/v1/place?key=k%26y&q=-18.5,47.5');
  });
  it('accueil : lit le site ; une panne reste une erreur', async () => {
    api.routes.set('/api/v1/public/site', { status: 500, body: {} });
    await expect(HomeView({ locale: 'mg' })).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  });
});
