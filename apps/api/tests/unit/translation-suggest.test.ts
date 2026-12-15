import { describe, expect, it } from 'vitest';
import { checkTranslation } from '../../src/modules/translations/checks.js';
import { mask, unmask } from '../../src/modules/translations/glossary.js';
import { chunk } from '../../src/modules/translations/providers/google-web.js';

const TERMS = [{ term: 'Antanetibe Fitiavana' }, { term: 'FJKM' }];

describe('protection des noms propres', () => {
  it('masque les termes en mots entiers et les rétablit à l’identique', () => {
    const { text, used } = mask('Ny FJKM Antanetibe Fitiavana dia fiangonana. FJKMA tsy tafiditra.', TERMS);
    expect(text).toBe('Ny ZXQ1ZX ZXQ0ZX dia fiangonana. FJKMA tsy tafiditra.');
    expect(text).not.toContain('Antanetibe');
    expect(unmask(text, used)).toEqual({ text: 'Ny FJKM Antanetibe Fitiavana dia fiangonana. FJKMA tsy tafiditra.', lost: [] });
  });

  it('signale un terme dont le marqueur a disparu de la traduction', () => {
    const { used } = mask('Eto Antanetibe Fitiavana', TERMS);
    expect(unmask('Ici sur Internet', used)).toEqual({ text: 'Ici sur Internet', lost: ['Antanetibe Fitiavana'] });
  });

  it('respecte la casse du glossaire et ne touche pas un texte sans terme', () => {
    expect(mask('fjkm antanetibe fitiavana', TERMS).used.size).toBe(0);
    expect(mask('Tantara fohy', TERMS).text).toBe('Tantara fohy');
  });

  it('protège aussi des caractères spéciaux d’expression régulière', () => {
    const { text } = mask('Eto (A+B) izao', [{ term: '(A+B)' }]);
    expect(text).toBe('Eto ZXQ0ZX izao');
  });
});

describe('contrôles après traduction', () => {
  it('ne dit rien d’une traduction fidèle', () => {
    expect(checkTranslation('note', 'Taona 1865, 12 olona.', 'Année 1865, 12 personnes.', [], 1.25)).toEqual([]);
  });
  it('relève nombres changés, longueur excessive, résultat vide et termes altérés', () => {
    expect(checkTranslation('note', 'Taona 1865.', 'Année 1866.', [], 1.25)).toEqual([{ code: 'NUMBERS_CHANGED', field: 'note' }]);
    expect(checkTranslation('note', 'Fohy', 'Beaucoup trop long', [], 1.25).map((warning) => warning.code)).toEqual(['LENGTH_EXCEEDED']);
    expect(checkTranslation('note', 'Tantara', '  ', [], 1.25)).toEqual([{ code: 'EMPTY_RESULT', field: 'note' }]);
    expect(checkTranslation('title', 'Eto FJKM', 'Ici', ['FJKM'], 1.25)).toEqual([{ code: 'GLOSSARY_TERM_ALTERED', field: 'title', term: 'FJKM' }]);
  });
  it('compare les nombres sans tenir compte du séparateur de milliers', () => {
    expect(checkTranslation('note', 'Ariary 1 000', 'Ariary 1,000', [], 2)).toEqual([]);
  });
});

describe('découpe des longs textes', () => {
  it('garde un texte court d’un seul morceau', () => {
    expect(chunk('Tantara fohy.', 100)).toEqual(['Tantara fohy.']);
  });
  it('coupe aux fins de phrase, sans rien perdre ni dépasser la limite', () => {
    const text = 'Voalohany. Faharoa tena lava kokoa. Fahatelo.\nFaha-efatra.';
    const parts = chunk(text, 25);
    expect(parts.join('')).toBe(text);
    expect(parts.every((part) => part.length <= 25)).toBe(true);
    expect(parts.length).toBeGreaterThan(1);
  });
  it('coupe une phrase plus longue que la limite plutôt que de la refuser', () => {
    const parts = chunk('a'.repeat(95), 40);
    expect(parts.map((part) => part.length)).toEqual([40, 40, 15]);
  });
});
