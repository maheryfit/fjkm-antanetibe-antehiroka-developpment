import { describe, expect, it } from 'vitest';
import { checkMessages, findUnusedKeys, flatten } from '../src/check.js';
import { MESSAGES, UI_LOCALES, loadMessages } from '../src/index.js';

const sample = (fr: string, mg = 'Salama {name}') => ({ mg: { common: { hello: mg } }, fr: { common: { hello: fr } } });

describe('vérification des messages', () => {
  it('accepte des messages alignés', () => {
    expect(checkMessages(sample('Bonjour {name}'))).toEqual([]);
  });
  it('signale une clé absente dans une langue', () => {
    expect(checkMessages({ mg: { common: { hello: 'Salama' } }, fr: { common: {} } })).toEqual([
      'fr: clé absente common.hello',
    ]);
  });
  it('signale une syntaxe ICU invalide', () => {
    expect(checkMessages(sample('Bonjour {name'))[0]).toMatch(/^fr: ICU invalide common\.hello/);
  });
  it('signale des variables différentes, même imbriquées', () => {
    const plural = '{count, plural, one {# {name}} other {# {name}}}';
    expect(checkMessages(sample(plural, plural.replaceAll('{name}', '{anarana}')))[0]).toMatch(
      /^fr: variables différentes common\.hello/,
    );
  });
  it('signale une clé que personne n’utilise', () => {
    expect(findUnusedKeys(['landing.home.title', 'landing.home.ghost'], "t('title')")).toEqual(['landing.home.ghost']);
  });
});

describe('messages livrés', () => {
  it('couvrent mg, fr et en', () => {
    expect(Object.keys(MESSAGES)).toEqual([...UI_LOCALES]);
    expect(checkMessages(MESSAGES)).toEqual([]);
    expect(flatten(loadMessages('fr'))['common.appName']).toBe('FJKM Antanetibe Fitiavana');
  });
});
