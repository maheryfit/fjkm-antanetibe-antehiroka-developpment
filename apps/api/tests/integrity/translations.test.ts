import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../../src/lib/ids.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => t.reset());
afterAll(async () => t?.stop());

const now = '2026-12-03 00:00:00.000';
const checkViolated = { code: 'ER_CHECK_CONSTRAINT_VIOLATED' };
const duplicate = (key: string) => ({ code: 'ER_DUP_ENTRY', message: expect.stringContaining(key) });
const language = (code: string, values: Record<string, unknown> = {}) =>
  t.query('INSERT INTO languages SET ?', [{ code, name_native: code, name_en: code, ...values }]);
const source = () => language('mg', { is_source: 1, public_enabled: 1, translation_enabled: 0 });
const translation = (values: Record<string, unknown> = {}) =>
  t.query('INSERT INTO content_translations SET ?', [
    { id: newId(), entity_type: 'person', entity_id: newId(), locale: 'fr', fields: '{"note":"x"}', source_hash: 'a'.repeat(64), ...values },
  ]);

describe('langues', () => {
  it('une seule langue source', async () => {
    await source();
    await expect(language('xx', { is_source: 1, public_enabled: 1, translation_enabled: 0 })).rejects.toMatchObject(
      duplicate('uq_languages_one_source'),
    );
  });
  it.each(['FR', 'fr_FR', 'x'])('refuse le code %s', async (code) => {
    await expect(language(code)).rejects.toMatchObject(checkViolated);
  });
  it('accepte un code avec sous-étiquette', async () => {
    await expect(language('zh-Hans')).resolves.toBeDefined();
  });
  it('refuse le repli sur soi-même', async () => {
    await expect(language('fr', { fallback_code: 'fr' })).rejects.toMatchObject(checkViolated);
  });
  it('exige une source publique et non traduisible', async () => {
    await expect(language('mg', { is_source: 1 })).rejects.toMatchObject(checkViolated);
  });
});

describe('traductions', () => {
  beforeEach(async () => {
    await source();
    await language('fr');
    await language('en');
  });
  it('une traduction par fiche et par langue', async () => {
    const entity_id = newId();
    await translation({ entity_id });
    await translation({ entity_id, locale: 'en' });
    await expect(translation({ entity_id })).rejects.toMatchObject(duplicate('uq_ct_entity_locale'));
  });
  it('refuse une langue inexistante et protège une langue utilisée', async () => {
    await expect(translation({ locale: 'de' })).rejects.toMatchObject({ code: 'ER_NO_REFERENCED_ROW_2' });
    await translation();
    await expect(t.query("DELETE FROM languages WHERE code = 'fr'")).rejects.toMatchObject({ code: 'ER_ROW_IS_REFERENCED_2' });
  });
  it.each([
    ['champs non objet', { fields: '[]' }],
    ['approuvée sans date', { review_status: 'approved' }],
    ['date sans approbation', { approved_at: now }],
    ['état machine d’origine humaine', { review_status: 'machine' }],
    ['origine machine sans fournisseur', { origin: 'machine' }],
  ])('refuse : %s', async (_label, values) => {
    await expect(translation(values)).rejects.toMatchObject(checkViolated);
  });
  it('accepte une proposition machine avec son fournisseur', async () => {
    await expect(translation({ review_status: 'machine', origin: 'machine', mt_provider: 'test' })).resolves.toBeDefined();
  });
  it('distingue la casse dans le glossaire', async () => {
    const term = (value: string) => t.query('INSERT INTO glossary_terms SET ?', [{ id: newId(), term: value }]);
    await term('Sampana');
    await term('sampana');
    await expect(term('sampana')).rejects.toMatchObject(duplicate('uq_glossary_term'));
  });
  it('vide la langue d’interface d’un utilisateur quand la langue disparaît', async () => {
    const user = await rows(t).user({ ui_locale: 'en' });
    await t.query("DELETE FROM languages WHERE code = 'en'");
    expect((await t.query('SELECT ui_locale FROM users WHERE id = ?', [user]))[0]?.ui_locale).toBeNull();
  });
});
