import { describe, expect, it } from 'vitest';
import { checkPassword } from '../../src/lib/password-policy.js';
import { hashPassword, needsRehash, verifyDummy, verifyPassword } from '../../src/modules/auth/passwords.js';
import { testConfig } from '../helpers/config.js';

const config = testConfig();
const who = { email: 'rasoa.hanitra@example.test', name: 'Rasoa Hanitra' };

describe('hachage Argon2id', () => {
  it('vérifie le bon mot de passe seulement', async () => {
    const hash = await hashPassword(config, 'une phrase assez longue');
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(verifyPassword(hash, 'une phrase assez longue')).resolves.toBe(true);
    await expect(verifyPassword(hash, 'une autre phrase')).resolves.toBe(false);
  });
  it('demande un nouveau hachage quand les paramètres changent', async () => {
    const hash = await hashPassword(config, 'une phrase assez longue');
    expect(needsRehash(config, hash)).toBe(false);
    expect(needsRehash(testConfig({ ARGON2_MEMORY_KIB: '2048' }), hash)).toBe(true);
  });
  it('travaille aussi pour un compte inconnu, et refuse', async () => {
    await expect(verifyDummy(config, 'peu importe')).resolves.toBe(false);
  });
});

describe('politique de mot de passe', () => {
  it.each([
    ['court', 'too_short'],
    ['x'.repeat(129), 'too_long'],
    ['password1234', 'too_common'],
    ['123456789012', 'too_common'],
    ['aaaaaaaaaaaa', 'too_common'],
    ['Antanetibe2026!', 'too_common'],
    ['mon-hanitra-secret', 'contains_identity'],
    ['rasoa.hanitra-2026', 'contains_identity'],
  ])('refuse « %s » (%s)', (password, expected) => {
    expect(checkPassword(password, who, 12)).toMatchObject({ field: 'password', code: expected });
  });
  it('accepte une phrase longue', () => {
    expect(checkPassword('vorona manidina ambony tendrombohitra', who, 12)).toBeNull();
  });
});
