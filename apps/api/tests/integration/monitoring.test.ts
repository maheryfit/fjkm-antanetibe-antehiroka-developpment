import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, monitorChecks, monitorIncidents, monitorResults, settings } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { createLogger } from '../../src/lib/logger.js';
import { purgeMonitoring } from '../../src/modules/monitoring/purge.js';
import { createMonitor } from '../../src/modules/monitoring/runner.js';
import { START, apiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { actorWith, errorOn } from '../helpers/content.js';
import { memoryMailer } from '../helpers/mailer.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let server: Server;
let target: string;
/** Comportement de la cible factice. */
const site = { status: 200, delayMs: 0 };

beforeAll(async () => {
  t = await startTestDb();
  server = createServer((_req, res) => void setTimeout(() => res.writeHead(site.status).end('ok'), site.delayMs));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  target = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(async () => {
  server?.closeAllConnections();
  server?.close();
  await t?.stop();
});

const env = () => ({ MONITOR_TARGET_WEB_URL: target, MONITOR_TIMEOUT_MS: '500', MONITOR_DEFAULT_SLOW_MS: '200' });
let api: ReturnType<typeof apiServer>;
let admin: Awaited<ReturnType<typeof actorWith>>;
let mailer: ReturnType<typeof memoryMailer>;
let clock: Date;

beforeEach(async () => {
  Object.assign(site, { status: 200, delayMs: 0 });
  clock = START;
  mailer = memoryMailer();
  await t.reset();
  await seedReference(t.db, testConfig(env()));
  api = apiServer(t, env());
  admin = await actorWith(t, api, 'admin');
});

const monitor = (probes: Parameters<typeof createMonitor>[0]['probes'] = {}) => {
  const config = testConfig(env());
  return createMonitor({ config, db: t.db, clock: () => clock, mailer, logger: createLogger(config), probes });
};
const later = (minutes: number) => void (clock = new Date(clock.getTime() + minutes * 60_000));
const alertsOn = () =>
  t.db.update(settings).set({ value: { emails: ['garde@example.test'], enabled: true } }).where(eq(settings.key, 'monitor.alerts'));
const results = () => t.db.select().from(monitorResults).orderBy(monitorResults.id);
const incidents = () => t.db.select().from(monitorIncidents).orderBy(monitorIncidents.id);

describe('vérifications', () => {
  it('classe une cible : disponible, lente, en erreur, muette', async () => {
    const run = monitor();
    await run.runAll();
    site.delayMs = 300;
    await run.runAll();
    Object.assign(site, { delayMs: 0, status: 500 });
    await run.runAll();
    Object.assign(site, { delayMs: 900, status: 200 });
    await run.runAll();
    expect((await results()).map((row) => [row.status, row.httpStatus, row.error?.split(':')[0] ?? null])).toEqual([
      ['ok', 200, null],
      ['degraded', 200, 'slow'],
      ['down', 500, 'status'],
      ['down', null, 'timeout'],
    ]);
  });

  it('signale un certificat proche de l’expiration', async () => {
    await t.db.update(monitorChecks).set({ target: target.replace('http:', 'https:') }).where(eq(monitorChecks.key, 'web'));
    await monitor({ http: async () => ({ httpStatus: 200, responseMs: 10 }), certificateDaysLeft: async () => 5 }).runAll();
    expect((await results())[0]).toMatchObject({ status: 'degraded', sslDaysLeft: 5, error: 'ssl:5' });
  });
});

describe('incidents et alertes', () => {
  it('ouvre un seul incident avec une seule alerte, puis le ferme au retour', async () => {
    await alertsOn();
    const run = monitor();
    site.status = 500;
    await run.runAll();
    later(5);
    await run.runAll();
    expect(await incidents()).toHaveLength(1);
    expect(mailer.sent.map((mail) => mail.to)).toEqual(['garde@example.test']);
    expect(mailer.sent[0]?.text).toContain('500');
    later(5);
    site.status = 200;
    await run.runAll();
    expect(await incidents()).toMatchObject([{ severity: 'down', summary: 'status:500', startedAt: START, endedAt: clock, alertedAt: START }]);
    expect(mailer.sent).toHaveLength(1);
  });

  it('n’envoie rien quand les alertes sont coupées, et réessaie après une panne de messagerie', async () => {
    const run = monitor();
    site.status = 500;
    await run.runAll();
    expect(mailer.sent).toHaveLength(0);

    await alertsOn();
    mailer.failWith(new Error('smtp'));
    await run.runAll();
    expect((await incidents())[0]?.alertedAt).toBeNull();
    mailer.failWith(undefined as never);
    await run.runAll();
    expect(mailer.sent).toHaveLength(1);
  });
});

describe('lecture', () => {
  /** Une mesure par jour sur trois jours : en panne, lente, disponible. */
  const history = async () => {
    const [check] = await t.db.select().from(monitorChecks).where(eq(monitorChecks.key, 'web'));
    if (!check) throw new Error('vérification absente');
    const at = (days: number) => new Date(START.getTime() - days * 86_400_000);
    await t.db.insert(monitorResults).values([
      { checkId: check.id, ts: at(2), status: 'down', responseMs: null, error: 'timeout' },
      { checkId: check.id, ts: at(1), status: 'degraded', responseMs: 300, error: 'slow:300' },
      { checkId: check.id, ts: at(0), status: 'ok', responseMs: 100, sslDaysLeft: 40 },
    ]);
    await t.db.insert(monitorIncidents).values({ checkId: check.id, startedAt: at(2), endedAt: at(1), severity: 'down', summary: 'timeout' });
  };

  it('résume la disponibilité, les temps de réponse et le certificat', async () => {
    await history();
    const { body } = await admin.call('get', '/monitoring/summary').expect(200);
    expect(body.data).toMatchObject({ status: 'degraded', uptime30d: 66.67, avgMs: 200, p95Ms: 300, sslDaysLeft: 40, downMinutes: 5 });
  });

  it('rend 30 jours, les temps de réponse par période, les cibles et les incidents', async () => {
    await history();
    const days = (await admin.call('get', '/monitoring/days').expect(200)).body.data;
    expect(days).toHaveLength(30);
    expect(days.slice(-3).map((day: { status: string }) => day.status)).toEqual(['down', 'degraded', 'ok']);
    expect(days[0].status).toBeNull();

    const times = (await admin.call('get', '/monitoring/response-times?range=7d').expect(200)).body.data;
    expect(times.slowMs).toBe(200);
    expect(times.points.map((point: { ms: number }) => point.ms)).toEqual([300, 100]);
    expect((await admin.call('get', '/monitoring/response-times?range=1y')).status).toBe(422);

    const checks = (await admin.call('get', '/monitoring/checks').expect(200)).body.data;
    expect(checks[0]).toMatchObject({ key: 'web', uptime30d: 66.67, last: { status: 'ok', responseMs: 100 } });

    const list = await admin.call('get', '/monitoring/incidents?range=7&status=resolved').expect(200);
    expect(list.body.data[0]).toMatchObject({ checkKey: 'web', severity: 'down', summary: 'timeout' });
    expect(list.body.meta.total).toBe(1);
  });
});

describe('réglages et exécution manuelle', () => {
  const valid = { thresholds: { slowMs: 800, uptimeMin: 99, sslDays: 7 }, alerts: { enabled: true, emails: ['garde@example.test'] } };

  it('met à jour des réglages bornés, avec version et audit', async () => {
    const read = await admin.call('get', '/monitoring/settings').expect(200);
    const version = Number(String(read.headers.etag).replaceAll('"', ''));
    expect((await admin.call('put', '/monitoring/settings', valid)).status).toBe(428);
    const bad = await admin.call('put', '/monitoring/settings', { ...valid, thresholds: { ...valid.thresholds, slowMs: 50 } }, version);
    expect(errorOn(bad, 'thresholds.slowMs')).toBeDefined();
    expect(errorOn(await admin.call('put', '/monitoring/settings', { ...valid, alerts: { enabled: true, emails: [] } }, version), 'alerts.emails')).toBeDefined();
    await admin.call('put', '/monitoring/settings', valid, version).expect(200);
    expect((await admin.call('get', '/monitoring/settings')).body.data).toEqual(valid);
    expect((await admin.call('put', '/monitoring/settings', valid, version)).status).toBe(412);
    expect(await t.db.select().from(auditLog).where(eq(auditLog.entity, 'settings'))).toHaveLength(1);
  });

  it('exige monitor:edit pour régler et pour lancer', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('put', '/monitoring/settings', valid, 1)).status).toBe(403);
    expect((await viewer.call('post', '/monitoring/checks/web/run')).status).toBe(403);
  });

  it('exécute une vérification à la demande, en débit limité', async () => {
    api = apiServer(t, { ...env(), RATE_LIMIT_ACTIONS_MAX: '2' });
    const user = await actorWith(t, api, 'admin');
    const run = await user.call('post', '/monitoring/checks/web/run').expect(200);
    expect(run.body.data).toMatchObject({ key: 'web', last: { status: 'ok' } });
    expect((await user.call('post', '/monitoring/checks/nope/run')).status).toBe(404);
    expect((await user.call('post', '/monitoring/checks/web/run')).status).toBe(429);
  });
});

describe('rétention', () => {
  it('purge les mesures plus anciennes que la durée de conservation', async () => {
    const [check] = await t.db.select().from(monitorChecks);
    if (!check) throw new Error('vérification absente');
    const at = (days: number) => new Date(START.getTime() - days * 86_400_000);
    await t.db.insert(monitorResults).values([
      { checkId: check.id, ts: at(401), status: 'ok' },
      { checkId: check.id, ts: at(1), status: 'ok' },
    ]);
    expect(await purgeMonitoring({ config: testConfig(), db: t.db, clock: () => START })).toBe(1);
  });
});
