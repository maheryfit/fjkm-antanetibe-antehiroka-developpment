import { ERROR_CODES } from '@fjkm/contracts';
import { describe, expect, it } from 'vitest';
import { UI_LOCALES, loadMessages } from '../src/index.js';

describe('messages d’erreur', () => {
  it.each(UI_LOCALES)('couvre chaque code de l’API (%s)', (locale) => {
    const known = Object.keys(loadMessages(locale).common.errors);
    expect([...Object.keys(ERROR_CODES), 'NETWORK'].filter((code) => !known.includes(code))).toEqual([]);
  });
});
