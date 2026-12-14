import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectionLogs, errorLogs, monitorChecks, monitorIncidents } from '../../src/db/schema/index.js';
import { createUser } from '../helpers/api.js';
import { actorWith, freshApi } from '../helpers/content.js';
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

const create = (path: string, body: object) => admin.call('post', path, body).expect(201);
/** Valeurs d'une colonne dans la réponse filtrée. */
const column = async (url: string, key: string) =>
  ((await admin.call('get', url).expect(200)).body.data as Record<string, unknown>[]).map((row) => row[key]);

describe('filtres par colonne des listes de contenu', () => {
  it('olona : nom et rôle, sans accents ni casse, cumulés avec le groupe', async () => {
    const groups = (await admin.call('get', '/groups').expect(200)).body.data as { id: string }[];
    const [first, second] = groups.map((group) => group.id);
    await create('/persons', { name: 'Rakoto Éline', groupId: first, roleLabel: 'Mpanorina' });
    await create('/persons', { name: 'Rakoto Jean', groupId: second, roleLabel: 'Mpitahiry vola' });
    await create('/persons', { name: 'Zafy', groupId: first, roleLabel: 'Mpanorina' });
    expect(await column('/persons?filter[name]=eline', 'name')).toEqual(['Rakoto Éline']);
    expect(await column('/persons?filter[role]=mpanorina', 'name')).toEqual(['Rakoto Éline', 'Zafy']);
    expect(await column(`/persons?filter[name]=rakoto&filter[group]=${second}`, 'name')).toEqual(['Rakoto Jean']);
  });

  it('entre deux années : mpitandrina, frise et départements', async () => {
    await create('/pastors', { name: 'Voalohany', startYear: 1950 });
    await create('/pastors', { name: 'Faharoa', startYear: 1980 });
    expect(await column('/pastors?filter[yearFrom]=1960&filter[yearTo]=1990', 'name')).toEqual(['Faharoa']);

    const categories = (await admin.call('get', '/timelines/town-church/categories').expect(200)).body.data as { id: string }[];
    await create('/timelines/town-church/entries', { label: '1897', text: 'Trano voalohany', categoryId: categories[0]?.id });
    await create('/timelines/town-church/entries', { label: '1957', text: 'Tilikambo', categoryId: categories[0]?.id });
    expect(await column('/timelines/town-church/entries?filter[yearTo]=1900', 'label')).toEqual(['1897']);
    expect(await column('/timelines/town-church/entries?filter[text]=tilikambo', 'label')).toEqual(['1957']);
    expect(await column('/timelines/town-church/entries?filter[label]=189', 'label')).toEqual(['1897']);

    await create('/departments', { code: 'SA', title: 'Sekoly Alahady', foundedYear: 1960 });
    await create('/departments', { code: 'STK', title: 'Tanora Kristiana', foundedYear: 1990 });
    expect(await column('/departments?filter[yearFrom]=1980', 'code')).toEqual(['STK']);
    expect(await column('/departments?filter[title]=alahady&filter[code]=sa', 'code')).toEqual(['SA']);
  });

  it('jubilés et lieux : numéro, libellés et type', async () => {
    await create('/jubilees', { n: 1, title: 'Jobily volafotsy', whenLabel: '1982' });
    await create('/jubilees', { n: 2, title: 'Jobily volamena', whenLabel: '2007' });
    expect(await column('/jubilees?filter[n]=2', 'title')).toEqual(['Jobily volamena']);
    expect(await column('/jubilees?filter[when]=198&filter[title]=jobily', 'title')).toEqual(['Jobily volafotsy']);

    await create('/places', { name: 'Fiangonana', type: 'church', lat: -18.8, lng: 47.4, address: 'Antanetibe' });
    await create('/places', { name: 'Efitrano', type: 'meeting', lat: -18.8, lng: 47.4, address: 'Ambohibao' });
    expect(await column('/places?filter[type]=meeting', 'name')).toEqual(['Efitrano']);
    expect(await column('/places?filter[address]=antanetibe', 'name')).toEqual(['Fiangonana']);
    expect((await admin.call('get', '/places?filter[type]=castle')).status).toBe(422);
  });
});

describe('filtres entre deux dates et par colonne', () => {
  // 21:30 UTC le 9 est déjà le 10 à Antananarivo : les jours se comptent dans le fuseau d'affichage.
  const night = new Date('2026-12-09T21:30:00.000Z');
  const before = new Date('2026-11-01T08:00:00.000Z');

  it('utilisateurs : nom, e-mail et dernière connexion', async () => {
    await createUser(t, api, { user: { name: 'Tojo', email: 'tojo@example.test', lastLoginAt: night } });
    await createUser(t, api, { user: { name: 'Voahangy', email: 'voa@example.test', lastLoginAt: before } });
    expect(await column('/users?filter[name]=voah', 'name')).toEqual(['Voahangy']);
    expect(await column('/users?filter[email]=tojo@', 'name')).toEqual(['Tojo']);
    expect(await column('/users?from=2026-12-10&to=2026-12-10', 'name')).toEqual(['Tojo']);
    expect((await admin.call('get', '/users?from=10/12/2026')).status).toBe(422);
  });

  it('journaux : connexions et erreurs', async () => {
    await t.db.insert(connectionLogs).values([
      { ts: night, email: 'tojo@example.test', event: 'login', ip: '10.0.0.1', userAgent: 'Firefox' },
      { ts: before, email: 'voa@example.test', event: 'failed', ip: '10.0.0.2', userAgent: 'Chrome' },
    ]);
    const emails = (query: string) => column(`/logs/connections?range=0&${query}`, 'email');
    expect(await emails('from=2026-12-10&to=2026-12-10')).toEqual(['tojo@example.test']);
    expect(await emails('to=2026-11-30')).toEqual(['voa@example.test']);
    expect(await emails('filter[account]=voa&filter[ip]=10.0.0.2&filter[device]=chrome')).toEqual(['voa@example.test']);

    const error = (path: string, message: string, at: Date) => ({ source: 'api' as const, level: 'error' as const, code: 500, path, message, fingerprint: message.padEnd(40, '0'), firstSeenAt: at, lastSeenAt: at });
    await t.db.insert(errorLogs).values([error('/persons', 'Base injoignable', night), error('/places', 'Disque plein', before)]);
    const messages = (query: string) => column(`/logs/errors?range=0&${query}`, 'message');
    expect(await messages('from=2026-12-01')).toEqual(['Base injoignable']);
    expect(await messages('filter[path]=places&filter[message]=disque')).toEqual(['Disque plein']);
  });

  it('incidents : dates, gravité et cible, avec le total filtré', async () => {
    await t.db.insert(monitorChecks).values([
      { key: 'web', name: 'Accueil', target: 'http://web.test/', timeoutMs: 1000 },
      { key: 'api', name: 'API', target: 'http://api.test/', timeoutMs: 1000 },
    ]);
    const [web, apiCheck] = await t.db.select({ id: monitorChecks.id }).from(monitorChecks).orderBy(monitorChecks.id);
    if (!web || !apiCheck) throw new Error('cibles absentes');
    await t.db.insert(monitorIncidents).values([
      { checkId: web.id, startedAt: night, severity: 'down', summary: 'timeout' },
      { checkId: apiCheck.id, startedAt: before, severity: 'degraded', summary: 'slow:1500' },
    ]);
    const filtered = async (query: string) => (await admin.call('get', `/monitoring/incidents?range=0&${query}`).expect(200)).body;
    expect((await filtered('from=2026-12-10')).data).toMatchObject([{ checkKey: 'web' }]);
    expect((await filtered('filter[severity]=degraded')).meta.total).toBe(1);
    expect((await filtered('filter[check]=api')).data).toMatchObject([{ checkKey: 'api' }]);
  });
});
