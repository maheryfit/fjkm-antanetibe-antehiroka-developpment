import { SignJWT, UnsecuredJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { csrfFor, newOpaqueToken, sameSecret, sha256, signAccess, verifyAccess } from '../../src/modules/auth/tokens.js';
import { testConfig } from '../helpers/config.js';

const config = testConfig();
const ids = { userId: 'user-1', sessionId: 'session-1' };
const now = new Date('2026-12-03T10:00:00.000Z');
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);
const code = (value: string) => ({ code: value });

describe('jeton d’accès', () => {
  it('porte les revendications attendues et rien d’autre', async () => {
    const token = await signAccess(config, ids, now);
    const [header, payload] = token.split('.').map((part, i) => (i < 2 ? JSON.parse(Buffer.from(part, 'base64url').toString()) : null));
    expect(header).toEqual({ alg: 'HS256', typ: 'at+jwt', kid: '0' });
    expect(Object.keys(payload).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'jti', 'sid', 'sub']);
    await expect(verifyAccess(config, token, later(599))).resolves.toEqual(ids);
  });
  it('expire', async () => {
    const token = await signAccess(config, ids, now);
    await expect(verifyAccess(config, token, later(601))).rejects.toMatchObject(code('AUTH_TOKEN_EXPIRED'));
    await expect(verifyAccess(config, token, later(601), { ignoreExpiry: true })).resolves.toEqual(ids);
  });
  it.each([
    ['JWT_ISSUER', 'autre'],
    ['JWT_AUDIENCE', 'autre'],
    ['JWT_SECRETS', 'another-test-secret-of-32-bytes-or-more'],
  ])('refuse un autre %s', async (name, value) => {
    const token = await signAccess(testConfig({ [name]: value }), ids, now);
    await expect(verifyAccess(config, token, now)).rejects.toMatchObject(code('AUTH_REQUIRED'));
    await expect(verifyAccess(config, token, later(601), { ignoreExpiry: true })).rejects.toMatchObject(code('AUTH_REQUIRED'));
  });
  it('refuse un jeton non signé, un autre type et du texte quelconque', async () => {
    const claims = { sid: ids.sessionId, sub: ids.userId, iss: 'fjkm-api', aud: 'fjkm-admin' };
    const unsigned = new UnsecuredJWT(claims).setExpirationTime('1h').encode();
    const otherType = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuedAt(Math.floor(now.getTime() / 1000))
      .setExpirationTime(Math.floor(later(600).getTime() / 1000))
      .sign(new TextEncoder().encode(config.security.jwtSecrets[0]));
    for (const token of [unsigned, otherType, 'abc']) {
      await expect(verifyAccess(config, token, now)).rejects.toMatchObject(code('AUTH_REQUIRED'));
    }
  });
  it('accepte l’ancien secret après rotation et signe avec le nouveau', async () => {
    const old = 'test-only-jwt-secret-of-32-bytes-or-more';
    const rotated = testConfig({ JWT_SECRETS: `new-test-secret-of-32-bytes-or-more-xx,${old}` });
    await expect(verifyAccess(rotated, await signAccess(config, ids, now), now)).resolves.toEqual(ids);
    await expect(verifyAccess(config, await signAccess(rotated, ids, now), now)).rejects.toMatchObject(code('AUTH_REQUIRED'));
  });
});

describe('jetons opaques et CSRF', () => {
  it('tire 32 octets et stocke une empreinte SHA-256', () => {
    const token = newOpaqueToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(token).not.toBe(newOpaqueToken());
    expect(sha256(token)).toMatch(/^[0-9a-f]{64}$/);
  });
  it('lie le jeton CSRF à la session et au secret', () => {
    expect(csrfFor(config, 'a')).toBe(csrfFor(config, 'a'));
    expect(csrfFor(config, 'a')).not.toBe(csrfFor(config, 'b'));
    expect(csrfFor(testConfig({ CSRF_SECRET: 'x'.repeat(32) }), 'a')).not.toBe(csrfFor(config, 'a'));
  });
  it('compare sans fuite de longueur', () => {
    expect(sameSecret('abc', 'abc')).toBe(true);
    expect(sameSecret('abc', 'abd')).toBe(false);
    expect(sameSecret('abc', 'abcd')).toBe(false);
  });
});
