import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, contentTranslations, jobRuns, places, sessions, userTokens } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { purgeAll } from '../../src/jobs/purge.js';
import { createScheduler, type Job } from '../../src/jobs/scheduler.js';
import { createLogger } from '../../src/lib/logger.js';
import { newId } from '../../src/lib/ids.js';
import { START, apiServer, createUser } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let clock: Date;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  clock = START;
});
afterAll(async () => t?.stop());

const at = (iso: string) => void (clock = new Date(iso));
const scheduler = (jobs: Job[]) => createScheduler({ config: testConfig(), db: t.db, clock: () => clock, logger: createLogger(testConfig()), jobs });
const runs = () => t.db.select().from(jobRuns).orderBy(jobRuns.id);
const counting = (name: string, every: Job['every'], result: () => Promise<unknown> = async () => ({ rows: 1 })) => {
  const calls = { count: 0 };
  return { calls, job: { name, every, run: async () => (calls.count++, result()) } satisfies Job };
};

describe('planification', () => {
  it('lance une tâche quotidienne une fois par jour, après l’heure prévue', async () => {
    const { calls, job } = counting('purge', 'day');
    const jobs = scheduler([job]);
    // Heure prévue : 02:00 UTC.
    at('2026-12-10T01:59:00.000Z');
    await t.db.insert(jobRuns).values({ job: 'purge', startedAt: new Date('2026-12-09T02:00:00.000Z'), status: 'ok' });
    await jobs.tick();
    expect(calls.count).toBe(0);
    at('2026-12-10T02:00:00.000Z');
    await jobs.tick();
    at('2026-12-10T23:00:00.000Z');
    await jobs.tick();
    expect(calls.count).toBe(1);
    at('2026-12-11T02:00:30.000Z');
    await jobs.tick();
    expect(calls.count).toBe(2);
    expect((await runs()).at(-1)).toMatchObject({ job: 'purge', status: 'ok', details: { rows: 1 }, finishedAt: clock, error: null });
  });

  it('rattrape une journée manquée au démarrage, avant l’heure prévue', async () => {
    const { calls, job } = counting('purge', 'day');
    at('2026-12-10T01:00:00.000Z');
    await scheduler([job]).tick();
    expect(calls.count).toBe(1);
  });

  it('respecte l’intervalle d’une tâche répétée', async () => {
    const { calls, job } = counting('monitor', 300);
    const jobs = scheduler([job]);
    await jobs.tick();
    at(new Date(START.getTime() + 299_000).toISOString());
    await jobs.tick();
    expect(calls.count).toBe(1);
    at(new Date(START.getTime() + 300_000).toISOString());
    await jobs.tick();
    expect(calls.count).toBe(2);
  });

  it('note un échec sans le détail sensible, et continue avec les autres tâches', async () => {
    const failing = counting('analytics-sync', 'day', async () => {
      throw new Error("Duplicate entry 'rasoa@example.test'");
    });
    const next = counting('purge', 'day');
    await scheduler([failing.job, next.job]).tick();
    expect(next.calls.count).toBe(1);
    const [first] = await runs();
    expect(first).toMatchObject({ job: 'analytics-sync', status: 'failed', finishedAt: clock });
    expect(first?.error).not.toContain('rasoa');
  });

  it('n’exécute pas deux fois une tâche lancée en même temps par deux instances', async () => {
    const { calls, job } = counting('purge', 'day', () => new Promise((done) => setTimeout(done, 200)));
    await Promise.all([scheduler([job]).tick(), scheduler([job]).tick()]);
    expect(calls.count).toBe(1);
    expect(await runs()).toHaveLength(1);
  });
});

describe('purge', () => {
  const daysAgo = (days: number) => new Date(START.getTime() - days * 86_400_000);

  it('supprime sessions, jetons, audit et historique au-delà de leur durée, pas avant', async () => {
    const user = await createUser(t, apiServer(t));
    const session = (revokedAt: Date | null, absoluteExpiresAt: Date) => ({
      userId: user.id,
      familyId: user.id,
      refreshTokenHash: newId().padEnd(64, '0'),
      idleExpiresAt: absoluteExpiresAt,
      absoluteExpiresAt,
      revokedAt,
    });
    await t.db.insert(sessions).values([session(daysAgo(31), daysAgo(-1)), session(null, daysAgo(31)), session(daysAgo(29), daysAgo(-1)), session(null, daysAgo(-1))]);
    await t.db.insert(userTokens).values([
      { userId: user.id, purpose: 'reset', tokenHash: 'a'.repeat(64), expiresAt: daysAgo(8) },
      { userId: user.id, purpose: 'reset', tokenHash: 'b'.repeat(64), expiresAt: daysAgo(6) },
    ]);
    await t.db.insert(auditLog).values([
      { ts: daysAgo(731), action: 'update', entity: 'places' },
      { ts: daysAgo(729), action: 'update', entity: 'places' },
    ]);
    await t.db.insert(jobRuns).values({ job: 'monitor', startedAt: daysAgo(401), status: 'ok' });

    const removed = await purgeAll({ config: testConfig(), db: t.db, ids: newId, clock: () => START });
    expect(removed).toMatchObject({ sessions: 2, tokens: 1, audit: 1, runs: 1 });
    expect(await t.db.select().from(sessions)).toHaveLength(2);
    expect(await t.db.select().from(userTokens)).toHaveLength(1);
  });

  it('supprime les traductions des fiches purgées, pas celles des autres', async () => {
    const place = (name: string, deletedAt: Date | null) => ({ name, type: 'church' as const, lat: '-18.8', lng: '47.4', deletedAt });
    await t.db.insert(places).values([place('Ancien', daysAgo(31)), place('Actuel', null)]);
    const [gone, kept] = await t.db.select({ id: places.id }).from(places).orderBy(places.id);
    if (!gone || !kept) throw new Error('lieux absents');
    const translation = (entityId: string) => ({ entityType: 'place', entityId, locale: 'fr', fields: { name: 'x' }, sourceHash: 'c'.repeat(64) });
    await t.db.insert(contentTranslations).values([translation(gone.id), translation(kept.id)]);

    await purgeAll({ config: testConfig(), db: t.db, ids: newId, clock: () => START });
    expect((await t.db.select().from(contentTranslations)).map((row) => row.entityId)).toEqual([kept.id]);
  });
});
