import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { clearAuthCookies, setAuthCookies } from '../../src/modules/auth/cookies.js';
import { testConfig } from '../helpers/config.js';

async function cookiesFrom(env: Record<string, string>, act: 'set' | 'remember' | 'access-only' | 'clear') {
  const config = testConfig(env);
  const app = express();
  app.get('/', (_req, res) => {
    if (act === 'clear') clearAuthCookies(res, config);
    else if (act === 'access-only') setAuthCookies(res, config, { access: 'a', remember: false });
    else setAuthCookies(res, config, { access: 'a', refresh: 'r', remember: act === 'remember' });
    res.end();
  });
  const res = await request(app).get('/');
  return (res.headers['set-cookie'] as unknown as string[]) ?? [];
}

describe('cookies', () => {
  it('pose deux cookies httpOnly, SameSite=Strict, sans Domain', async () => {
    const [access = '', refresh = ''] = await cookiesFrom({}, 'set');
    for (const cookie of [access, refresh]) {
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Strict/);
      expect(cookie).not.toMatch(/Domain=/);
      expect(cookie).not.toMatch(/Secure/);
    }
    expect(access).toMatch(/^fjkm_at=a; Max-Age=600; Path=\/;/);
    expect(refresh).toMatch(/^fjkm_rt=r; Path=\/api\/v1\/auth;/);
    expect(refresh).not.toMatch(/Max-Age/);
  });
  it('ajoute Secure selon la configuration', async () => {
    const cookies = await cookiesFrom({ COOKIE_SECURE: 'true' }, 'set');
    expect(cookies.every((c) => /Secure/.test(c))).toBe(true);
  });
  it('prolonge le refresh avec « Tsarovy ahy »', async () => {
    const [, refresh = ''] = await cookiesFrom({}, 'remember');
    expect(refresh).toMatch(/Max-Age=2592000/);
  });
  it('ne réécrit pas le refresh quand il n’a pas tourné', async () => {
    expect(await cookiesFrom({}, 'access-only')).toHaveLength(1);
  });
  it('efface les deux cookies sur leurs chemins', async () => {
    const [access = '', refresh = ''] = await cookiesFrom({}, 'clear');
    expect(access).toMatch(/^fjkm_at=; Max-Age=0; Path=\/;/);
    expect(refresh).toMatch(/^fjkm_rt=; Max-Age=0; Path=\/api\/v1\/auth;/);
  });
});
