import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { validEnv } from '../helpers/config.js';

const load = (overrides: Record<string, string>) => loadConfig({ ...validEnv, ...overrides });
const production = {
  APP_ENV: 'production',
  COOKIE_SECURE: 'true',
  COOKIE_ACCESS_NAME: '__Host-fjkm_at',
  COOKIE_REFRESH_NAME: '__Secure-fjkm_rt',
};

describe('configuration de l’authentification', () => {
  it('porte les valeurs par défaut de SETUP.md', () => {
    const config = load({});
    expect(config.auth).toMatchObject({
      accessTtlSeconds: 600, idleMinutes: 120, absoluteHours: 12, rememberDays: 30, idleDaysRemember: 14,
      reuseGraceSeconds: 10, passwordMinLength: 12, resetTtlMinutes: 30, inviteTtlHours: 72,
      lock: { maxAttempts: 5, baseSeconds: 30, maxSeconds: 900, resetMinutes: 30 },
      cookie: { accessName: 'fjkm_at', refreshName: 'fjkm_rt', refreshPath: '/api/v1/auth', sameSite: 'strict' },
    });
    expect(config.upload).toEqual({
      maxBytes: 8_388_608,
      allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxWidth: 2000,
      maxPixels: 40_000_000,
      quality: 82,
      variantWidths: [480, 960, 1600],
    });
    expect(config.rate).toEqual({ auth: { max: 10, windowSeconds: 900 }, private: { max: 300, windowSeconds: 60 }, upload: { max: 30, windowSeconds: 60 }, actions: { max: 6, windowSeconds: 3600 }, public: { max: 120, windowSeconds: 60 } });
  });
  it.each(['http://a.test/', 'http://a.test/x', 'a.test'])('refuse « %s » comme origine', (origin) => {
    expect(() => load({ ALLOWED_ORIGINS: origin })).toThrow(/ALLOWED_ORIGINS/);
  });
  it('accepte des cookies préfixés et sûrs en production', () => {
    expect(load(production).auth.cookie.accessName).toBe('__Host-fjkm_at');
  });
  it.each([
    ['COOKIE_ACCESS_NAME', 'fjkm_at'],
    ['COOKIE_REFRESH_NAME', 'fjkm_rt'],
    ['COOKIE_SAMESITE', 'lax'],
  ])('refuse %s=%s en production', (name, value) => {
    expect(() => load({ ...production, [name]: value })).toThrow(new RegExp(name));
  });
  it('refuse un nom préfixé sans Secure', () => {
    expect(() => load({ COOKIE_ACCESS_NAME: '__Host-fjkm_at', COOKIE_SECURE: 'false' })).toThrow(/COOKIE_ACCESS_NAME/);
  });
  it('refuse le contrôle de fuite tant qu’il n’existe pas', () => {
    expect(() => load({ PASSWORD_BREACH_CHECK: 'true' })).toThrow(/PASSWORD_BREACH_CHECK/);
  });
});
