import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SITE } from '../../src/db/seed/site-data.js';
import { seedPlaces } from '../../src/db/seed/places.js';
import { seedSite } from '../../src/db/seed/site.js';
import { freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  await freshApi(t);
});

const setting = async (key: string) => (await t.query('SELECT value FROM settings WHERE `key` = ?', [key]))[0]?.value;
const keysDeep = (value: unknown): string[] =>
  value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => [key, ...keysDeep(inner)]) : [];

describe('lieux', () => {
  it('charge l’église à la position de la landing, lieu principal publié ; le parking en brouillon non confirmé', async () => {
    await expect(seedPlaces(t.db)).resolves.toBe(2);
    const places = await t.query('SELECT name, type, address, hours, notes, is_main, status, coordinates_confirmed, lat, lng FROM places ORDER BY name');
    const church = places.find((p) => p.type === 'church');
    expect(church).toMatchObject({
      name: 'FJKM Antanetibe Fitiavana',
      address: 'Antanetibe, kaominina Antehiroka, distrika Ambohidratrimo, faritra Analamanga, Madagasikara',
      hours: 'Alahady 08:00 · Alakamisy 18:00',
      is_main: 1,
      status: 'published',
      coordinates_confirmed: 1,
    });
    expect(Number(church?.lat)).toBe(-18.834934);
    expect(Number(church?.lng)).toBe(47.467408);
    expect(church?.notes).toContain('Ivato: 4 km');
    expect(places.find((p) => p.type === 'parking')).toMatchObject({ is_main: 0, status: 'draft', hours: null });
    expect(await t.query('SELECT id FROM places WHERE main_flag = 1')).toHaveLength(1);
  });
  it('est idempotent et ne reprend pas un lieu modifié par l’équipe', async () => {
    await seedPlaces(t.db);
    await t.query("UPDATE places SET hours = 'Alahady 09:00', coordinates_confirmed = 0 WHERE type = 'church'");
    await expect(seedPlaces(t.db)).resolves.toBe(2);
    expect(await t.query('SELECT id FROM places')).toHaveLength(2);
    expect((await t.query("SELECT hours, coordinates_confirmed FROM places WHERE type = 'church'"))[0]).toMatchObject({ hours: 'Alahady 09:00', coordinates_confirmed: 0 });
  });
});

describe('profil et textes fixes du site', () => {
  it('écrit le profil du site tel que le prototype le donne', async () => {
    await seedSite(t.db);
    expect(await setting('site.profile')).toMatchObject({
      name: 'FJKM Antanetibe Fitiavana',
      place: 'Antehiroka, Antananarivo',
      // La fin de la période est l'année en cours au moment du seed (site-data.ts).
      years: `1873–${new Date().getFullYear()}`,
      verse: { ref: 'II Tantara 7:16' },
      sendoff: { ref: 'Matio 28:20b' },
    });
  });
  it('garde les textes narratifs en malgache, à l’identique, sans référence à des images absentes', async () => {
    await seedSite(t.db);
    const narrative = (await setting('site.narrative')) as typeof SITE.narrative;
    expect(narrative.village.intro.startsWith('Tamin’ny fotoana nanjakan’Andrianampoinimerina')).toBe(true);
    expect(narrative.village.facts).toHaveLength(3);
    expect(narrative.daughters.near).toHaveLength(4);
    expect(narrative.daughters.lead).toContain('Rehefa tsy manorina');
    expect(narrative.jubilee.message.by).toBe('RAJERISON Liva');
    expect(narrative.chantier.figures).toHaveLength(3);
    expect(narrative.stages.map((stage) => stage.year)).toEqual(['1873', '1920', '1957', '1962', '2000', '2013–2023']);
    expect(narrative).toEqual(SITE.narrative);
    expect(keysDeep(narrative).filter((key) => /^img[0-9]*$/.test(key) || ['src', 'photos'].includes(key))).toEqual([]);
  });
  it('est idempotent et ne réécrit pas une valeur modifiée', async () => {
    await seedSite(t.db);
    await t.query("UPDATE settings SET value = JSON_SET(value, '$.years', '1873–2024') WHERE `key` = 'site.profile'");
    await seedSite(t.db);
    expect((await setting('site.profile')) as { years: string }).toMatchObject({ years: '1873–2024' });
    expect(await t.query("SELECT `key` FROM settings WHERE `key` LIKE 'site.%'")).toHaveLength(2);
  });
});
