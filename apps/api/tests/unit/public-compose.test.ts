import { describe, expect, it } from 'vitest';
import { compose, type ApprovedTranslation } from '../../src/modules/public/compose.js';

const source = { name: 'RAKOTOMANGA I', roleLabel: 'Dadabe · maritrano', note: 'Taona 1920', slug: 'rakotomanga-i' };
const FIELDS = ['roleLabel', 'note'] as const;
const translation = (locale: string, fields: Record<string, unknown>, outdated = false): ApprovedTranslation => ({ locale, fields, outdated });
const base = { requested: 'fr', source: 'mg', fallbackChain: ['fr', 'mg'], serveOutdated: true };

describe('compose', () => {
  it('sert la traduction approuvée complète, sans toucher aux noms propres ni aux slugs', () => {
    const result = compose(source, [translation('fr', { roleLabel: 'Ancêtre · martyr', note: 'Année 1920' })], FIELDS, base);
    expect(result).toEqual({ value: { ...source, roleLabel: 'Ancêtre · martyr', note: 'Année 1920' }, locale: 'fr', fallback: false });
  });
  it('retombe sur la source, signalée, quand il n’y a pas de traduction', () => {
    expect(compose(source, [], FIELDS, base)).toEqual({ value: source, locale: 'mg', fallback: true });
  });
  it('ne mélange jamais deux langues : une traduction incomplète est ignorée en entier', () => {
    const partial = translation('fr', { roleLabel: 'Ancêtre · martyr' });
    expect(compose(source, [partial], FIELDS, base)).toEqual({ value: source, locale: 'mg', fallback: true });
    expect(compose(source, [translation('fr', { roleLabel: 'Ancêtre', note: '  ' })], FIELDS, base).locale).toBe('mg');
  });
  it('n’exige pas un champ vide à la source', () => {
    const sparse = { ...source, note: null };
    expect(compose(sparse, [translation('fr', { roleLabel: 'Ancêtre' })], FIELDS, base)).toEqual({ value: { ...sparse, roleLabel: 'Ancêtre' }, locale: 'fr', fallback: false });
  });
  it('suit la chaîne de repli de la langue : fr demandée, en servie quand fr manque et que en est son repli', () => {
    const chain = { ...base, fallbackChain: ['fr', 'en', 'mg'] };
    const english = translation('en', { roleLabel: 'Ancestor', note: 'Year 1920' });
    expect(compose(source, [english], FIELDS, chain)).toMatchObject({ locale: 'en', fallback: true });
  });
  it('traite une traduction périmée selon le réglage', () => {
    const old = translation('fr', { roleLabel: 'Ancêtre', note: 'Année' }, true);
    expect(compose(source, [old], FIELDS, base)).toMatchObject({ locale: 'fr', fallback: false });
    expect(compose(source, [old], FIELDS, { ...base, serveOutdated: false })).toMatchObject({ locale: 'mg', fallback: true });
  });
  it('compare les structures : une liste vide ne remplace pas une liste', () => {
    const withFacts = { facts: ['a', 'b'] };
    expect(compose(withFacts, [translation('fr', { facts: [] })], ['facts'], base).locale).toBe('mg');
    expect(compose(withFacts, [translation('fr', { facts: ['x', 'y'] })], ['facts'], base)).toMatchObject({ value: { facts: ['x', 'y'] }, locale: 'fr' });
  });
  it('la langue source demandée n’est jamais un repli', () => {
    expect(compose(source, [], FIELDS, { ...base, requested: 'mg', fallbackChain: ['mg'] })).toEqual({ value: source, locale: 'mg', fallback: false });
  });
});
