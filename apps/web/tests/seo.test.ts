import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_LOCALES } from '@fjkm/contracts/translations';
import { loadMessages } from '@fjkm/i18n';
import { readFileSync } from 'node:fs';
import { LOGO_PATH, SHARE_IMAGE } from '../src/config/seo';
import { alternates, assetUrl, excerpt, jsonLdText, metadataFor } from '../src/lib/seo';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';
import { resetLocalesCache } from '../src/lib/locales';
import { language, startFakeApi, stubEnv, testEnv, type FakeApi } from './helpers';

let api: FakeApi;
beforeAll(async () => {
  api = await startFakeApi();
});
afterAll(async () => api.stop());
beforeEach(() => {
  stubEnv(testEnv(api.url));
  api.routes.clear();
  resetLocalesCache();
  api.routes.set('/api/v1/public/languages', { body: { data: [language('mg'), language('fr'), language('en')] } });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const base = { title: 'Titre', description: 'Texte', locale: 'fr', path: '/olona/x', available: ['mg', 'fr'], source: 'mg', fallback: false };

describe('adresses alternatives', () => {
  it('donne une adresse par langue disponible et x-default vers la source', () => {
    expect(alternates('/olona/x', ['mg', 'fr'], 'mg')).toEqual({
      mg: 'http://web.test/mg/olona/x',
      fr: 'http://web.test/fr/olona/x',
      'x-default': 'http://web.test/mg/olona/x',
    });
    expect(alternates('/', ['mg'], 'mg')).toEqual({ mg: 'http://web.test/mg', 'x-default': 'http://web.test/mg' });
  });
});

describe('métadonnées d’une page', () => {
  it('page traduite : canonique sur elle-même, pas de noindex, Open Graph dans sa langue', () => {
    const meta = metadataFor(base);
    expect(meta.alternates?.canonical).toBe('http://web.test/fr/olona/x');
    expect(Object.keys(meta.alternates?.languages ?? {})).toEqual(['mg', 'fr', 'x-default']);
    expect(meta.robots).toBeUndefined();
    expect(meta.openGraph).toMatchObject({ title: 'Titre', description: 'Texte', url: 'http://web.test/fr/olona/x', locale: 'fr_FR', alternateLocale: ['mg_MG'] });
  });
  it('aperçu de partage : image 1200×630 absolue, nom du site et carte Twitter grande image', () => {
    const meta = metadataFor({ ...base, siteName: 'FJKM Antanetibe Fitiavana' });
    const image = { url: 'http://web.test/og.png', width: 1200, height: 630, alt: 'FJKM Antanetibe Fitiavana' };
    expect(meta.openGraph).toMatchObject({ siteName: 'FJKM Antanetibe Fitiavana', images: [image] });
    expect(meta.twitter).toMatchObject({ card: 'summary_large_image', title: 'Titre', images: [image.url] });
  });
  it('page en repli : noindex et canonique vers la langue source', () => {
    const meta = metadataFor({ ...base, available: ['mg'], fallback: true });
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.alternates?.canonical).toBe('http://web.test/mg/olona/x');
    // Noindex : pas de hreflang, sinon la canonique pointerait vers une autre langue de la même liste.
    expect(meta.alternates?.languages).toBeUndefined();
  });
  it('résume un texte long sans couper un mot', () => {
    const long = `${'mot '.repeat(80)}fin`;
    const short = excerpt(`${long}\nautre paragraphe`);
    expect(short.length).toBeLessThanOrEqual(161);
    expect(short.endsWith('mot…')).toBe(true);
    expect(excerpt('Court.')).toBe('Court.');
  });
});

describe('titres et descriptions de chaque langue', () => {
  const SECTIONS = ['home', 'pastors', 'people', 'departments', 'jubilees', 'places', 'fiainana', 'fiangonana'];
  it.each(UI_LOCALES)('%s : une description propre et de bonne longueur par section, un titre d’accueil qui dit ce qu’est le site', (locale) => {
    const seo = loadMessages(locale).landing.seo;
    expect(Object.keys(seo.pages).sort()).toEqual([...SECTIONS].sort());
    const texts = [seo.description, ...Object.values(seo.pages)] as string[];
    for (const text of texts) {
      expect(text.length).toBeGreaterThanOrEqual(100);
      expect(text.length).toBeLessThanOrEqual(170);
    }
    // Deux pages ne partagent jamais la même description (contenu dupliqué pour les moteurs de recherche).
    expect(new Set(Object.values(seo.pages)).size).toBe(SECTIONS.length);
    expect(seo.homeTitle.length).toBeGreaterThan(loadMessages(locale).common.appName.length);
    expect(seo.homeTitle.length).toBeLessThanOrEqual(60);
    // Le complément du H1 dit ce qu'est le site et où : le mot-clé « Antehiroka » y figure dans chaque langue.
    expect(seo.homeHeading).toContain('Antehiroka');
  });
});

describe('logo et image de partage', () => {
  const pngSize = (path: string) => {
    const file = readFileSync(new URL(`../public${path}`, import.meta.url));
    return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
  };
  it('le logo est carré (112 px au moins) et l’image de partage fait 1200×630', () => {
    const logo = pngSize(LOGO_PATH);
    expect(logo.width).toBe(logo.height);
    expect(logo.width).toBeGreaterThanOrEqual(112);
    expect(pngSize(SHARE_IMAGE.path)).toEqual({ width: SHARE_IMAGE.width, height: SHARE_IMAGE.height });
  });
  it('les adresses sont absolues', () => {
    expect(assetUrl(LOGO_PATH)).toBe('http://web.test/logo.png');
  });
});

describe('données structurées', () => {
  it('échappe tout ce qui fermerait le script', () => {
    const text = jsonLdText({ name: '</script><script>alert(1)</script> & \u2028' });
    expect(text).not.toContain('<');
    expect(text).not.toContain('>');
    expect(text).not.toContain('&');
    expect(text).not.toContain('\u2028');
    expect(JSON.parse(text).name).toBe('</script><script>alert(1)</script> & \u2028');
  });
});

describe('sitemap.xml et robots.txt', () => {
  it('n’annonce que les versions disponibles dans les langues du site', async () => {
    api.routes.set('/api/v1/public/sitemap', { body: { data: [{ path: '/', lastModified: '2026-12-01T00:00:00.000Z', languages: ['mg'] }, { path: '/olona/x', lastModified: '2026-12-02T00:00:00.000Z', languages: ['mg', 'fr', 'xx'] }] } });
    const entries = await sitemap();
    expect(entries.map((e) => e.url)).toEqual(['http://web.test/mg', 'http://web.test/mg/olona/x', 'http://web.test/fr/olona/x']);
    expect(entries[1]?.alternates?.languages).toEqual({ mg: 'http://web.test/mg/olona/x', fr: 'http://web.test/fr/olona/x' });
    expect(entries[1]?.lastModified).toBe('2026-12-02T00:00:00.000Z');
  });
  it('API arrêtée : un sitemap vide, jamais une erreur', async () => {
    await expect(sitemap()).resolves.toEqual([]);
  });
  it('robots.txt autorise le site, écarte les routes techniques et donne le sitemap', () => {
    expect(robots()).toEqual({ rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }], sitemap: 'http://web.test/sitemap.xml' });
  });
});

describe('identité de la paroisse dans les données structurées', () => {
  it('l’Église FJKM et la commune pointent vers des fiches Wikidata et un site en https', async () => {
    const { AREA, PARENT_CHURCH } = await import('../src/config/seo');
    expect(PARENT_CHURCH.url).toMatch(/^https:/);
    expect(PARENT_CHURCH.sameAs).toMatch(/^https:\/\/www\.wikidata\.org\/entity\/Q[0-9]+$/);
    expect(AREA.sameAs).toMatch(/^https:\/\/www\.wikidata\.org\/entity\/Q[0-9]+$/);
  });
});
