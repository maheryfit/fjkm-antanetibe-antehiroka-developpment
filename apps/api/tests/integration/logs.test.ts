import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, connectionLogs, errorLogs } from '../../src/db/schema/index.js';
import { purgeLogs } from '../../src/modules/logs/purge.js';
import { createErrorRecorder } from '../../src/modules/logs/recorder.js';
import { START } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { actorWith, freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { testApp } from '../helpers/app.js';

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

const NOW = START;
const daysAgo = (days: number) => new Date(START.getTime() - days * 86_400_000);
const fail = async (message: string, at = NOW) => {
  const record = createErrorRecorder({ db: t.db, clock: () => at, logger: { error: () => {} } as never });
  await record({ status: 500, path: '/api/v1/persons/:id', error: new Error(message) });
};

describe('journaux de connexion', () => {
  it('filtre par période, évènement et recherche', async () => {
    await t.db.insert(connectionLogs).values([
      { ts: daysAgo(40), email: 'ancien@fjkm.test', event: 'login', ip: '10.0.0.1' },
      { ts: daysAgo(2), email: 'rasoa@fjkm.test', event: 'failed', ip: '10.0.0.2' },
    ]);
    const recent = await admin.call('get', '/logs/connections?range=30').expect(200);
    expect(recent.body.data.map((row: { email: string }) => row.email)).not.toContain('ancien@fjkm.test');
    expect((await admin.call('get', '/logs/connections?range=0&q=ancien')).body.meta.total).toBe(1);
    expect((await admin.call('get', '/logs/connections?event=failed&q=10.0.0.2')).body.meta.total).toBe(1);
    expect((await admin.call('get', '/logs/connections?range=3')).status).toBe(422);
  });
  it('exporte en CSV avec les mêmes filtres, et refuse sans le droit logs:view', async () => {
    await t.db.insert(connectionLogs).values({ ts: daysAgo(1), email: '=cmd@fjkm.test', event: 'failed' });
    const res = await admin.call('get', '/logs/connections/export?event=failed').expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toBe('attachment; filename=connections.csv');
    expect(res.text).toContain(`"'=cmd@fjkm.test"`);
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('get', '/logs/connections')).status).toBe(403);
  });
});

describe('journaux d’erreurs', () => {
  it('regroupe par empreinte, rouvre une erreur résolue qui revient, et la résolution est auditée', async () => {
    await fail('Table 12 missing');
    await fail('Table 13 missing');
    const [row] = (await admin.call('get', '/logs/errors?range=0').expect(200)).body.data;
    expect(row).toMatchObject({ source: 'api', level: 'error', code: 500, occurrences: 2, resolvedAt: null });
    await admin.call('patch', `/logs/errors/${row.id}`, { resolved: true }).expect(200);
    expect((await admin.call('get', '/logs/errors?range=0&status=resolved')).body.meta.total).toBe(1);
    await fail('Table 14 missing');
    expect((await admin.call('get', '/logs/errors?range=0&status=open')).body.data[0]).toMatchObject({ occurrences: 3, resolvedAt: null });
    expect((await admin.call('get', '/logs/errors/export?range=0')).text).toContain('Table 14 missing');
  });
  it('seul logs:edit résout', async () => {
    await fail('Boom');
    const viewer = await actorWith(t, api, 'viewer');
    const [row] = await t.db.select().from(errorLogs);
    expect((await viewer.call('patch', `/logs/errors/${row?.id}`, { resolved: true })).status).toBe(403);
  });
});

describe('rétention', () => {
  it('purge les connexions anciennes et les erreurs résolues anciennes, pas les erreurs ouvertes', async () => {
    await t.db.insert(connectionLogs).values([{ ts: daysAgo(91), email: 'a@fjkm.test', event: 'login' }, { ts: daysAgo(1), email: 'b@fjkm.test', event: 'login' }]);
    await fail('Ancienne ouverte', daysAgo(400));
    await fail('Ancienne résolue', daysAgo(400));
    await t.db.update(errorLogs).set({ resolvedAt: daysAgo(200) }).where(eq(errorLogs.message, 'Ancienne résolue'));
    const removed = await purgeLogs({ config: testConfig(), db: t.db, clock: () => START });
    expect(removed).toEqual({ connections: 1, errors: 1 });
    expect((await t.db.select().from(errorLogs)).map((row) => row.message)).toEqual(['Ancienne ouverte']);
  });
});

describe('journal d’audit', () => {
  it('liste les écritures avec leur auteur, filtre par période, fiche et personne, et exige logs:view', async () => {
    await t.db.insert(auditLog).values([
      { ts: daysAgo(40), action: 'create', entity: 'persons', entityId: '7' },
      { ts: daysAgo(2), userId: admin.id, action: 'update', entity: 'persons', entityId: '7', changes: { name: ['a', 'b'] } },
      { ts: daysAgo(1), action: 'purge', entity: 'places' },
    ]);
    const recent = await admin.call('get', '/audit?entity=persons').expect(200);
    expect(recent.body.data).toEqual([
      expect.objectContaining({ action: 'update', entity: 'persons', entityId: '7', userId: admin.id, userName: 'Rasoa', changes: { name: ['a', 'b'] } }),
    ]);
    expect((await admin.call('get', '/audit?entity=persons&entityId=7&range=0')).body.meta.total).toBe(2);
    expect((await admin.call('get', `/audit?userId=${admin.id}&range=0`)).body.meta.total).toBe(1);
    expect((await admin.call('get', '/audit?entityId=abc')).status).toBe(422);
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('get', '/audit')).status).toBe(403);
  });

  it('suit un index pour l’historique d’une fiche (DATABASE.md : pas de balayage complet)', async () => {
    const rows = Array.from({ length: 500 }, (_, index) => ({ ts: daysAgo(index % 30), action: 'update', entity: 'persons', entityId: String(index) }));
    await t.db.insert(auditLog).values(rows);
    await t.query('ANALYZE TABLE audit_log');
    const [plan] = (await t.db.execute(sql`EXPLAIN SELECT id FROM audit_log WHERE entity = 'persons' AND entity_id = 7 ORDER BY ts DESC LIMIT 20`)) as unknown as [unknown[]];
    // Plan en arbre (MySQL 9) ou en colonnes (8.4) : les deux nomment l'index suivi.
    expect(JSON.stringify(plan)).toContain('ix_audit_entity');
  });
});

describe('erreur 5xx réelle', () => {
  it('crée une ligne avec le motif de la route et sans la valeur citée', async () => {
    const record = createErrorRecorder({ db: t.db, clock: () => START, logger: { error: () => {} } as never });
    const { app } = testApp({
      env: {},
      recordError: record,
      routes: (router) => router.get('/boom/:id', () => Promise.reject(new Error("Value 'secret@fjkm.test' broke"))),
    });
    await request(app).get('/api/v1/boom/42').expect(500);
    await expect.poll(async () => (await t.db.select().from(errorLogs)).length).toBe(1);
    expect((await t.db.select().from(errorLogs))[0]).toMatchObject({ path: '/boom/:id', message: 'Value ? broke', code: 500 });
  });
});
