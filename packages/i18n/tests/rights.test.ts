import { ACTIONS, MODULES } from '@fjkm/contracts';
import { describe, expect, it } from 'vitest';
import { UI_LOCALES, loadMessages } from '../src/index.js';

describe('libellés des droits', () => {
  it.each(UI_LOCALES)('nomme chaque module et chaque action (%s)', (locale) => {
    const { modules, actions } = loadMessages(locale).admin;
    expect(Object.keys(modules).sort()).toEqual([...MODULES].sort());
    expect(Object.keys(actions).sort()).toEqual([...ACTIONS].sort());
  });
});
