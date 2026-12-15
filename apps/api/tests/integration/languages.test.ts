import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorWith, errorOn, freshApi, type ContentActor } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: Awaited<ReturnType<typeof freshApi>>;
let admin: ContentActor;

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  api = await freshApi(t);
  admin = await actorWith(t, api, 'admin');
});

const publicCodes = async () => ((await api.get('/public/languages')).body.data as { code: string }[]).map((language) => language.code);

describe('langues du contenu', () => {
  it('liste les langues avec leur état et la présence d’un fichier d’interface', async () => {
    const list = (await admin.call('get', '/languages').expect(200)).body.data;
    expect(list.map((language: { code: string }) => language.code)).toEqual(['mg', 'fr', 'en']);
    expect(list[0]).toMatchObject({ code: 'mg', isSource: true, publicEnabled: true, translationEnabled: false, uiAvailable: true });
    expect(list[1]).toMatchObject({ code: 'fr', isSource: false, publicEnabled: false, translationEnabled: true, uiAvailable: true });
  });

  it('ouvre une langue au public : elle apparaît dans la liste publique, la landing est prévenue, l’action est tracée', async () => {
    expect(await publicCodes()).toEqual(['mg']);
    api.revalidations.calls.length = 0;
    const opened = await admin.call('patch', '/languages/fr', { publicEnabled: true });
    expect(opened.status).toBe(200);
    expect(opened.body.data).toMatchObject({ code: 'fr', publicEnabled: true });
    expect(await publicCodes()).toEqual(['mg', 'fr']);
    expect(api.revalidations.calls.flat()).toContain('languages');
    const log = (await t.query("SELECT action, changes FROM audit_log WHERE entity = 'languages'"))[0];
    expect(log?.action).toBe('update');
    const changes: unknown = typeof log?.changes === 'string' ? JSON.parse(log.changes) : log?.changes;
    expect(changes).toEqual({ code: 'fr', publicEnabled: [false, true] });
    // Fermer la langue la retire du site sans supprimer ses traductions.
    await admin.call('patch', '/languages/fr', { publicEnabled: false }).expect(200);
    expect(await publicCodes()).toEqual(['mg']);
  });

  it('ne prévient pas la landing quand rien ne change', async () => {
    api.revalidations.calls.length = 0;
    await admin.call('patch', '/languages/fr', { publicEnabled: false }).expect(200);
    expect(api.revalidations.calls).toHaveLength(0);
  });

  it('refuse d’ouvrir une langue sans textes d’interface', async () => {
    await t.query("INSERT INTO languages (code, name_native, name_en, sort_order) VALUES ('xx', 'Xxx', 'Xxx', 9)");
    const refused = await admin.call('patch', '/languages/xx', { publicEnabled: true });
    expect(refused.status).toBe(422);
    expect(refused.body.code).toBe('UI_LOCALE_UNAVAILABLE');
    // Elle reste traduisible : seul l'accès public est refusé.
    expect((await admin.call('patch', '/languages/xx', { translationEnabled: false })).status).toBe(200);
  });

  it('protège la langue source', async () => {
    for (const patch of [{ publicEnabled: false }, { translationEnabled: true }, { fallbackCode: 'fr' }]) {
      const refused = await admin.call('patch', '/languages/mg', patch);
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('LANGUAGE_IS_SOURCE');
    }
    expect((await admin.call('patch', '/languages/mg', { nameNative: 'Malagasy (source)' })).status).toBe(200);
  });

  it('règle la langue de repli, et refuse une langue inconnue ou elle-même', async () => {
    expect((await admin.call('patch', '/languages/fr', { fallbackCode: 'mg' })).body.data.fallbackCode).toBe('mg');
    expect((await admin.call('patch', '/languages/fr', { fallbackCode: null })).body.data.fallbackCode).toBeNull();
    expect(errorOn(await admin.call('patch', '/languages/fr', { fallbackCode: 'zz' }), 'fallbackCode')).toMatchObject({ code: 'unknown' });
    expect(errorOn(await admin.call('patch', '/languages/fr', { fallbackCode: 'fr' }), 'fallbackCode')).toMatchObject({ code: 'invalid' });
  });

  it('refuse un corps vide, un champ inconnu et une langue inconnue', async () => {
    expect((await admin.call('patch', '/languages/fr', {})).status).toBe(422);
    expect((await admin.call('patch', '/languages/fr', { isSource: true })).status).toBe(422);
    expect((await admin.call('patch', '/languages/zz', { publicEnabled: false })).status).toBe(404);
  });

  it('exige le droit de modifier Fiteny ; lire la liste suffit à un lecteur', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('get', '/languages')).status).toBe(200);
    expect((await viewer.call('patch', '/languages/fr', { publicEnabled: true })).status).toBe(403);
    expect(await publicCodes()).toEqual(['mg']);
  });
});
