import { describe, expect, it } from 'vitest';
import { pickLocale } from '../src/lib/preferred-locale';

const base = { locales: ['mg', 'fr', 'en'], source: 'mg' };
const pick = (input: { cookie?: string | undefined; acceptLanguage?: string | undefined }) => pickLocale({ ...base, cookie: input.cookie, acceptLanguage: input.acceptLanguage });

describe('choix de la langue', () => {
  it('prend le cookie valide en premier, même contre Accept-Language', () => {
    expect(pick({ cookie: 'en', acceptLanguage: 'fr' })).toBe('en');
  });
  it('ignore un cookie inconnu ou mal formé', () => {
    expect(pick({ cookie: 'xx', acceptLanguage: 'fr' })).toBe('fr');
    expect(pick({ cookie: 'fr; Path=/\r\nX: 1', acceptLanguage: undefined })).toBe('mg');
  });
  it('lit Accept-Language par qualité décroissante et réduit fr-CA à fr', () => {
    expect(pick({ acceptLanguage: 'de;q=0.9, en;q=0.4, fr-CA;q=0.8' })).toBe('fr');
    expect(pick({ acceptLanguage: 'en;q=0.4, fr-CA' })).toBe('fr');
  });
  it('refuse q=0 et les qualités hors bornes', () => {
    expect(pick({ acceptLanguage: 'fr;q=0, en;q=0.1' })).toBe('en');
    expect(pick({ acceptLanguage: 'fr;q=0' })).toBe('mg');
    expect(pick({ acceptLanguage: 'fr;q=abc' })).toBe('mg');
  });
  it('retombe sur la langue source quand rien ne correspond', () => {
    expect(pick({ acceptLanguage: 'xx, de-DE;q=0.7, *;q=0.1' })).toBe('mg');
    expect(pick({})).toBe('mg');
  });
  it('ignore les valeurs hostiles ou démesurées', () => {
    expect(pick({ acceptLanguage: `${'a,'.repeat(5000)}fr` })).toBe('mg');
    expect(pick({ acceptLanguage: '../../etc/passwd, <script>' })).toBe('mg');
    expect(pick({ cookie: 'a'.repeat(5000) })).toBe('mg');
  });
  it('reste insensible à la casse', () => {
    expect(pick({ acceptLanguage: 'FR-be' })).toBe('fr');
  });
});
