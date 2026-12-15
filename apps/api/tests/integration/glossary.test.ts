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

type Term = { id: string; term: string; doNotTranslate: boolean; notes: string | null; translations: Record<string, string> };
const list = async (query = '') => (await admin.call('get', `/glossary${query}`).expect(200)).body.data as Term[];
const find = async (term: string) => (await list()).find((item) => item.term === term);

describe('glossaire', () => {
  it('liste les termes de départ, dont les noms propres sans équivalent et les termes traduits', async () => {
    const terms = await list();
    expect(terms.find((item) => item.term === 'FJKM')).toMatchObject({ doNotTranslate: true, translations: {} });
    expect(terms.find((item) => item.term === 'mpitandrina')).toMatchObject({ doNotTranslate: false, translations: { fr: 'pasteur', en: 'pastor' } });
    expect(terms.length).toBeGreaterThanOrEqual(7);
  });

  it('filtre par recherche et par « ne pas traduire »', async () => {
    expect((await list('?doNotTranslate=true')).every((item) => item.doNotTranslate)).toBe(true);
    expect((await list('?doNotTranslate=false')).every((item) => !item.doNotTranslate)).toBe(true);
    expect((await list('?q=jobi')).map((item) => item.term)).toEqual(['jobily']);
    expect((await admin.call('get', '/glossary?doNotTranslate=peut-etre')).status).toBe(422);
  });

  it('crée un terme avec ses équivalents, et trace l’action', async () => {
    const made = await admin.call('post', '/glossary', { term: 'mpiandraikitra', notes: 'responsable', translations: { fr: 'responsable', en: 'officer' } });
    expect(made.status).toBe(201);
    expect(made.body.data).toMatchObject({ term: 'mpiandraikitra', doNotTranslate: false, notes: 'responsable', translations: { fr: 'responsable', en: 'officer' } });
    expect(await find('mpiandraikitra')).toMatchObject({ translations: { fr: 'responsable', en: 'officer' } });
    const log = (await t.query("SELECT action FROM audit_log WHERE entity = 'glossary_terms'")).map((row) => row.action);
    expect(log).toEqual(['create']);
  });

  it('un équivalent vide n’est pas enregistré ; un terme « à ne pas traduire » n’a aucun équivalent', async () => {
    const made = await admin.call('post', '/glossary', { term: 'Vokovoko', translations: { fr: '', en: 'Vokovoko' } });
    expect(made.body.data.translations).toEqual({ en: 'Vokovoko' });
    const refused = await admin.call('post', '/glossary', { term: 'Nom propre', doNotTranslate: true, translations: { fr: 'Nom' } });
    expect(refused.status).toBe(422);
    expect(errorOn(refused, 'translations')).toBeDefined();
  });

  it('refuse un doublon, la langue source et une langue inconnue', async () => {
    const duplicate = await admin.call('post', '/glossary', { term: 'FJKM' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('CONFLICT_UNIQUE');
    expect(errorOn(duplicate, 'term')).toMatchObject({ code: 'taken' });
    expect(errorOn(await admin.call('post', '/glossary', { term: 'A', translations: { mg: 'a' } }), 'translations.mg')).toMatchObject({ code: 'locale' });
    expect(errorOn(await admin.call('post', '/glossary', { term: 'B', translations: { zz: 'b' } }), 'translations.zz')).toMatchObject({ code: 'locale' });
    expect((await admin.call('post', '/glossary', { term: '  ' })).status).toBe(422);
    expect((await admin.call('post', '/glossary', { term: 'C', extra: 1 })).status).toBe(422);
  });

  it('remplace les équivalents, et les retire quand le terme devient « à ne pas traduire »', async () => {
    const term = await find('mpitandrina');
    const replaced = await admin.call('patch', `/glossary/${term?.id}`, { translations: { fr: 'ministre' } });
    expect(replaced.body.data.translations).toEqual({ fr: 'ministre' });
    expect(replaced.body.data.term).toBe('mpitandrina');
    const frozen = await admin.call('patch', `/glossary/${term?.id}`, { doNotTranslate: true });
    expect(frozen.body.data).toMatchObject({ doNotTranslate: true, translations: {} });
    const conflict = await admin.call('patch', `/glossary/${term?.id}`, { translations: { fr: 'x' } });
    expect(conflict.status).toBe(422);
    expect(await t.query('SELECT term_id FROM glossary_translations WHERE term_id = ?', [term?.id])).toHaveLength(0);
  });

  it('renomme, change les notes, refuse un nom déjà pris, et ne trace rien quand rien ne change', async () => {
    const term = await find('sampana');
    expect((await admin.call('patch', `/glossary/${term?.id}`, { notes: 'département' })).body.data.notes).toBe('département');
    expect((await admin.call('patch', `/glossary/${term?.id}`, { notes: null })).body.data.notes).toBeNull();
    expect((await admin.call('patch', `/glossary/${term?.id}`, { term: 'FJKM' })).status).toBe(409);
    const before = (await t.query("SELECT id FROM audit_log WHERE entity = 'glossary_terms'")).length;
    await admin.call('patch', `/glossary/${term?.id}`, { term: 'sampana' }).expect(200);
    expect((await t.query("SELECT id FROM audit_log WHERE entity = 'glossary_terms'")).length).toBe(before);
    expect((await admin.call('patch', `/glossary/${term?.id}`, {})).status).toBe(422);
    expect((await admin.call('patch', '/glossary/999999', { notes: 'x' })).status).toBe(404);
  });

  it('supprime un terme avec ses équivalents', async () => {
    const term = await find('jobily');
    expect((await admin.call('delete', `/glossary/${term?.id}`)).status).toBe(204);
    expect(await find('jobily')).toBeUndefined();
    expect(await t.query('SELECT term_id FROM glossary_translations WHERE term_id = ?', [term?.id])).toHaveLength(0);
    expect((await admin.call('delete', `/glossary/${term?.id}`)).status).toBe(404);
  });

  it('un nouveau nom propre protège désormais le texte envoyé à la traduction automatique', async () => {
    const { loadProtectedTerms } = await import('../../src/modules/translations/glossary.js');
    await admin.call('post', '/glossary', { term: 'Ambohijanaka', doNotTranslate: true }).expect(201);
    expect((await loadProtectedTerms(t.db)).map((item) => item.term)).toContain('Ambohijanaka');
  });

  it('exige le droit de modifier Fiteny ; la lecture suffit à un lecteur', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('get', '/glossary')).status).toBe(200);
    expect((await viewer.call('post', '/glossary', { term: 'X' })).status).toBe(403);
    expect((await viewer.call('delete', '/glossary/1')).status).toBe(403);
  });
});
