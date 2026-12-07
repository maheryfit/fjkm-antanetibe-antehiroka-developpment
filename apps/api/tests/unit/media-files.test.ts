import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { mount } from '../../src/http/mount.js';
import { mediaFileRoutes } from '../../src/modules/media/routes.js';
import { testApp } from '../helpers/app.js';
import { testConfig } from '../helpers/config.js';

const folder = mkdtempSync(join(tmpdir(), 'fjkm-media-'));
const stored = '01HZZZZZZZZZZZZZZZZZZZZZZA.webp';
const variant = '01HZZZZZZZZZZZZZZZZZZZZZZA-480.webp';
writeFileSync(join(folder, stored), 'image');
writeFileSync(join(folder, variant), 'petite');
writeFileSync(join(folder, 'secret.txt'), 'secret');
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const config = testConfig({ STORAGE_LOCAL_DIR: folder });
const { app } = testApp({
  env: { STORAGE_LOCAL_DIR: folder },
  routes: (router) => mount(router, mediaFileRoutes(config), { config, db: {} as never, clock: () => new Date(), permissions: {} as never }),
});
const get = (name: string) => request(app).get(`/api/v1/public/media/${name}`);

describe('fichiers médias', () => {
  it.each([stored, variant])('sert %s, en cache long et lisible par la landing', async (name) => {
    const res = await get(name);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
  it.each([
    '01HZZZZZZZZZZZZZZZZZZZZZZB.webp',
    'secret.txt',
    '.env',
    '01HZZZZZZZZZZZZZZZZZZZZZZA.svg',
    '..%2Fsecret.txt',
    '..%5Csecret.txt',
  ])('répond 404 sans mise en cache pour %s', async (name) => {
    const res = await get(name);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.headers['cache-control']).toBe('no-store');
  });
  it('range les fichiers dans le projet de l’API, quel que soit le dossier de lancement', () => {
    expect(testConfig().storage.localDir).toBe(fileURLToPath(new URL('../../var/media', import.meta.url)));
  });
});
