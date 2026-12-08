import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { publishLanguage } from '../../src/cli/commands.js';
import { seedContent } from '../../src/db/seed/content.js';
import { seedPlaces } from '../../src/db/seed/places.js';
import { seedSite } from '../../src/db/seed/site.js';
import { SITE } from '../../src/db/seed/site-data.js';
import { newId } from '../../src/lib/ids.js';
import { systemClock } from '../../src/lib/clock.js';
import { apiServer, type ApiServer } from '../helpers/api.js';
import { freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  api = await freshApi(t);
});

const get = (path: string, headers: Record<string, string> = {}) => {
  const req = request(api.app).get(`/api/v1${path}`);
  for (const [name, value] of Object.entries(headers)) req.set(name, value);
  return req;
};
const makePublic = (code: string) => t.query('UPDATE languages SET public_enabled = 1 WHERE code = ?', [code]);
const addApproved = async (type: string, entityId: string, locale: string, fields: object, extra: Record<string, unknown> = {}) =>
  t.query('INSERT INTO content_translations SET ?', [
    { id: newId(), entity_type: type, entity_id: entityId, locale, fields: JSON.stringify(fields), review_status: 'approved', approved_at: new Date('2026-12-05T10:00:00.000Z'), source_hash: 'a'.repeat(64), ...extra },
  ]);

describe('langues publiques', () => {
  it('ne liste que les langues publiques, avec les seuls champs utiles', async () => {
    const first = await get('/public/languages');
    expect(first.body.data).toEqual([{ code: 'mg', nameNative: 'Malagasy', direction: 'ltr', isSource: true, fallbackCode: null }]);
    await makePublic('fr');
    const second = await get('/public/languages');
    expect(second.body.data.map((l: { code: string }) => l.code)).toEqual(['mg', 'fr']);
    expect(Object.keys(second.body.data[1]).sort()).toEqual(['code', 'direction', 'fallbackCode', 'isSource', 'nameNative']);
  });
  it('accepte une langue fictive ajoutée en base, sans changement de code', async () => {
    await t.query("INSERT INTO languages SET code = 'xx', name_native = 'Xxxx', name_en = 'Xxxx', public_enabled = 1, translation_enabled = 1, sort_order = 9");
    await seedSite(t.db);
    const res = await get('/public/site?lang=xx');
    expect([res.status, res.body.meta]).toEqual([200, { requestedLocale: 'xx', locale: 'mg', fallback: true, availableLocales: ['mg'] }]);
  });
});

describe('valeur de lang', () => {
  it.each(['xx', 'en', '../../etc/passwd', 'fr\r\nX-Injected: 1', 'FR', 'a'.repeat(500), 'fr;drop', ''])('refuse « %s » sans la renvoyer', async (value) => {
    await makePublic('fr');
    const res = await get(`/public/site?lang=${encodeURIComponent(value)}`);
    expect([res.status, res.body.code]).toEqual([422, 'LOCALE_NOT_ENABLED']);
    // La valeur n'est jamais reprise telle quelle (le code d'erreur contient « en » : on cherche la valeur entre guillemets).
    expect(JSON.stringify(res.body)).not.toContain(JSON.stringify(value));
    expect(res.body.errors).toBeUndefined();
    expect(res.body.detail).toBeUndefined();
    expect(res.headers['x-injected']).toBeUndefined();
  });
  it('refuse une langue répétée et accepte la langue source', async () => {
    await makePublic('fr');
    expect((await get('/public/site?lang=fr&lang=mg')).body.code).toBe('LOCALE_NOT_ENABLED');
    await seedSite(t.db);
    expect((await get('/public/site?lang=mg')).status).toBe(200);
    expect((await get('/public/site')).body.meta).toEqual({ requestedLocale: 'mg', locale: 'mg', fallback: false, availableLocales: ['mg'] });
  });
  it('ignore Accept-Language et les cookies', async () => {
    await makePublic('fr');
    await seedSite(t.db);
    const res = await get('/public/site', { 'Accept-Language': 'fr-FR,fr;q=0.9', Cookie: 'NEXT_LOCALE=fr; fjkm_at=x' });
    expect(res.body.meta.locale).toBe('mg');
    expect(res.headers['set-cookie']).toBeUndefined();
  });
  it('refuse un paramètre inconnu', async () => {
    expect((await get('/public/languages?foo=1')).status).toBe(422);
  });
});

describe('cache', () => {
  it('annonce un cache public et répond 304 à une requête conditionnelle, sans cookie', async () => {
    await seedSite(t.db);
    const first = await get('/public/site');
    expect(first.headers['cache-control']).toBe('public, max-age=60, stale-while-revalidate=300');
    expect(first.headers['content-language']).toBe('mg');
    expect(first.headers['set-cookie']).toBeUndefined();
    const etag = first.headers.etag ?? '';
    expect(etag).not.toBe('');
    const again = await get('/public/site', { 'If-None-Match': etag });
    expect(again.status).toBe(304);
    expect(again.headers['cache-control']).toBe('public, max-age=60, stale-while-revalidate=300');
  });
  it('limite les lectures par adresse', async () => {
    const limited = apiServer(t, { RATE_LIMIT_PUBLIC_MAX: '3' });
    const call = () => request(limited.app).get('/api/v1/public/languages');
    for (let n = 0; n < 3; n += 1) expect((await call()).status).toBe(200);
    expect((await call()).body.code).toBe('RATE_LIMITED');
  });
});

describe('site', () => {
  it('rend le profil et les textes fixes du seed', async () => {
    await seedSite(t.db);
    const res = await get('/public/site');
    expect(res.body.data).toEqual({ profile: SITE.profile, narrative: SITE.narrative });
  });
  it('répond 404 tant que le profil n’est pas chargé', async () => {
    expect((await get('/public/site')).body.code).toBe('NOT_FOUND');
  });
});

describe('plan du site', () => {
  const seeded = async () => {
    await seedContent(t.db, newId);
    await seedPlaces(t.db, newId);
  };
  const entry = (res: request.Response, path: string) => res.body.data.find((e: { path: string }) => e.path === path);

  it('liste les pages publiées : listes, accueil, détails ; ni brouillon ni supprimé', async () => {
    await seeded();
    await t.query("UPDATE persons SET deleted_at = NOW(3) WHERE slug = 'rakotomanga-i-1886-1964'");
    const res = await get('/public/sitemap');
    const paths: string[] = res.body.data.map((e: { path: string }) => e.path);
    for (const list of ['/', '/fiainana', '/fiangonana', '/olona', '/mpitandrina', '/sampana', '/jobily', '/toerana']) expect(paths).toContain(list);
    expect(paths.filter((p) => p.startsWith('/olona/'))).toHaveLength(23);
    expect(paths).not.toContain('/olona/rakotomanga-i-1886-1964');
    const drafts = (await t.query("SELECT slug FROM persons WHERE status = 'draft'")).map((r) => `/olona/${r.slug}`);
    for (const draft of drafts) expect(paths).not.toContain(draft);
    expect(paths.filter((p) => p.startsWith('/sampana/'))).toHaveLength(12);
    expect(new Set(paths).size).toBe(paths.length);
    expect(entry(res, '/olona/' + (await t.query("SELECT slug FROM persons WHERE status = 'published' LIMIT 1"))[0]?.slug)?.lastModified).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
  it('n’annonce que les langues avec une traduction approuvée, publique et utilisable', async () => {
    await seeded();
    await makePublic('fr');
    const [person] = await t.query("SELECT id, slug FROM persons WHERE status = 'published' LIMIT 1");
    const [other] = await t.query("SELECT id, slug FROM persons WHERE status = 'published' LIMIT 1 OFFSET 1");
    await addApproved('person', person?.id, 'fr', { roleLabel: 'x', note: 'y' });
    await addApproved('person', other?.id, 'fr', { roleLabel: 'x' }, { review_status: 'draft', approved_at: null });
    await addApproved('person', other?.id, 'en', { roleLabel: 'x' });
    const res = await get('/public/sitemap');
    expect(entry(res, `/olona/${person?.slug}`).languages).toEqual(['mg', 'fr']);
    expect(entry(res, `/olona/${other?.slug}`).languages).toEqual(['mg']);
    expect(entry(res, '/olona').languages).toEqual(['mg', 'fr']);
    // Une liste sans aucune fiche traduite, et l'accueil (textes en langue source) : la source seule,
    // comme la page qui se déclare alors en repli (noindex). Les mpitandrina sont des noms propres.
    expect(entry(res, '/jobily').languages).toEqual(['mg']);
    expect(entry(res, '/fiainana').languages).toEqual(['mg']);
    expect(entry(res, '/').languages).toEqual(['mg']);
    expect(entry(res, '/mpitandrina').languages).toEqual(['mg', 'fr']);
    expect(entry(res, `/olona/${person?.slug}`).lastModified).toBe('2026-12-05T10:00:00.000Z');
  });
  it('écarte une traduction périmée quand le réglage l’exige', async () => {
    const strict = apiServer(t, { TRANSLATION_SERVE_OUTDATED: 'false' });
    await seeded();
    await makePublic('fr');
    const [person] = await t.query("SELECT id, slug FROM persons WHERE status = 'published' LIMIT 1");
    await addApproved('person', person?.id, 'fr', { roleLabel: 'x' }, { is_outdated: 1 });
    const res = await request(strict.app).get('/api/v1/public/sitemap');
    expect(entry(res, `/olona/${person?.slug}`).languages).toEqual(['mg']);
  });
});

describe('language:publish', () => {
  const deps = () => ({ config: api.config, db: t.db, ids: newId, clock: systemClock });
  it('rend une langue publique, une seule fois, et la trace', async () => {
    await publishLanguage(deps(), 'fr');
    await publishLanguage(deps(), 'fr');
    expect((await t.query("SELECT public_enabled FROM languages WHERE code = 'fr'"))[0]?.public_enabled).toBe(1);
    expect(await t.query("SELECT id FROM audit_log WHERE action = 'language_public' AND entity_id IS NULL")).toHaveLength(1);
  });
  it('refuse une langue inconnue ou sans messages d’interface', async () => {
    await t.query("INSERT INTO languages SET code = 'xx', name_native = 'Xxxx', name_en = 'Xxxx', sort_order = 9");
    await expect(publishLanguage(deps(), 'zz')).rejects.toThrow(/inconnue/);
    await expect(publishLanguage(deps(), 'xx')).rejects.toThrow(/messages d’interface/);
    expect((await t.query("SELECT public_enabled FROM languages WHERE code = 'xx'"))[0]?.public_enabled).toBe(0);
  });
});
