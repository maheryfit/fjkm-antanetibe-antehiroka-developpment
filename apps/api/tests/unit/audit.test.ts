import { describe, expect, it } from 'vitest';
import { diff, maskSensitive } from '../../src/lib/audit.js';

describe('journal d’audit', () => {
  it('masque les clés sensibles, au premier niveau seulement des différences', () => {
    expect(maskSensitive({ password: ['a', 'b'], passwordHash: 'x', refreshToken: 't', apiSecret: 's', name: ['A', 'B'] })).toEqual({
      password: '[masqué]',
      passwordHash: '[masqué]',
      refreshToken: '[masqué]',
      apiSecret: '[masqué]',
      name: ['A', 'B'],
    });
  });
  it('ne rend que les champs modifiés', () => {
    expect(diff({ name: 'A', note: null, years: '1900' }, { name: 'B', note: null, years: '1900' }, ['name', 'note', 'years'])).toEqual({
      name: ['A', 'B'],
    });
  });
  it('compare les structures par valeur', () => {
    expect(diff({ facts: ['a'] }, { facts: ['a'] }, ['facts'])).toEqual({});
    expect(diff({ facts: ['a'] }, { facts: ['a', 'b'] }, ['facts'])).toEqual({ facts: [['a'], ['a', 'b']] });
  });
});
