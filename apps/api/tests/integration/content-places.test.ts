import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorWith, errorOn, freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
let api: Awaited<ReturnType<typeof freshApi>>;
let admin: Awaited<ReturnType<typeof actorWith>>;
beforeEach(async () => {
  api = await freshApi(t);
  admin = await actorWith(t, api, 'admin');
});

const place = (extra: object = {}) => ({ name: 'Fiangonana', type: 'church', lat: -18.834934, lng: 47.467408, ...extra });
const create = async (extra: object = {}) => (await admin.call('post', '/places', place(extra)).expect(201)).body.data;
const publish = (id: string) => admin.call('post', `/places/${id}/publish`).expect(200);
const read = async (id: string) => (await admin.call('get', `/places/${id}`).expect(200)).body.data;

describe('toerana', () => {
  it('crée un brouillon avec des coordonnées numériques et le cherche sans accents', async () => {
    const made = await create({ name: 'Efitrano Fivoriana', type: 'meeting', address: 'Antanetibe', hours: 'Alahady 08:00' });
    expect(made).toMatchObject({ status: 'draft', type: 'meeting', lat: -18.834934, lng: 47.467408, isMain: false, coordinatesConfirmed: false, version: 1 });
    expect((await admin.call('get', '/places?q=FIVÓRIANA')).body.meta.total).toBe(1);
    expect((await admin.call('get', '/places?sort=passwordHash')).status).toBe(400);
  });

  it('refuse des coordonnées hors bornes et un type inconnu', async () => {
    expect(errorOn(await admin.call('post', '/places', place({ lat: 91 })), 'lat')).toBeDefined();
    expect(errorOn(await admin.call('post', '/places', place({ lng: -181 })), 'lng')).toBeDefined();
    expect((await admin.call('post', '/places', place({ type: 'castle' }))).status).toBe(422);
  });

  it('ne bascule le lieu principal qu’à la publication du nouveau : le site n’en perd jamais', async () => {
    const first = await create({ name: 'Premier', isMain: true });
    await publish(first.id);
    const second = await create({ name: 'Second', isMain: true });
    // Un brouillon « principal » ne touche pas au principal publié.
    expect((await read(first.id)).isMain).toBe(true);
    await publish(second.id);
    expect([(await read(first.id)).isMain, (await read(second.id)).isMain]).toEqual([false, true]);
  });

  it('bascule aussi quand un lieu déjà publié devient principal', async () => {
    const first = await create({ name: 'Premier', isMain: true });
    const other = await create({ name: 'Autre' });
    await publish(first.id);
    await publish(other.id);
    const version = (await read(first.id)).version;
    await admin.call('patch', `/places/${other.id}`, { isMain: true }, 2).expect(200);
    const demoted = await read(first.id);
    // La version change : une fiche ouverte ailleurs ne peut pas réécraser la bascule.
    expect([demoted.isMain, demoted.version]).toEqual([false, version + 1]);
  });

  it('exige toerana:edit pour créer et supprimer', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('post', '/places', place())).status).toBe(403);
    const made = await create();
    expect((await viewer.call('delete', `/places/${made.id}`, undefined, 1)).status).toBe(403);
    expect((await viewer.call('get', '/places?deleted=true')).status).toBe(403);
    await admin.call('delete', `/places/${made.id}`, undefined, 1).expect(204);
    expect((await admin.call('get', '/places?deleted=true')).body.meta.total).toBe(1);
    await admin.call('post', `/places/${made.id}/restore`).expect(200);
  });
});
