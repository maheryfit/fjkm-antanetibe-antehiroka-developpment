import { and, eq, gt, gte, sql } from 'drizzle-orm';
import type { Logger } from 'pino';
import type { Config } from '../config/env.js';
import { insertedId, type Database } from '../db/client.js';
import { jobRuns } from '../db/schema/index.js';
import type { Clock } from '../lib/clock.js';
import { captureFailure } from '../lib/sentry.js';
import { describeError } from '../modules/logs/recorder.js';

export interface Job {
  name: string;
  /** Une fois par jour à l'heure prévue, ou toutes les `n` secondes. */
  every: 'day' | number;
  run: () => Promise<unknown>;
}

const ERROR_MAX = 500;
const DAY_MS = 86_400_000;

/**
 * Lance les tâches dues et les note dans `job_runs`. L'historique dit ce qui est dû : un redémarrage ne rejoue rien et
 * rattrape ce qui a été manqué ; un verrou MySQL par tâche empêche deux instances de la lancer en même temps.
 */
interface SchedulerDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  logger: Logger;
  jobs: Job[];
  /** Mesure de chaque exécution (métriques). */
  onRun?: (job: string, status: 'ok' | 'failed', seconds: number) => void;
}

export function createScheduler({ config, db, clock, logger, jobs, onRun }: SchedulerDependencies) {
  /** Dernière heure prévue passée. */
  function dailyMark(now: Date): Date {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), config.jobs.dailyHourUtc);
    return new Date(today <= now.getTime() ? today : today - DAY_MS);
  }

  async function due({ name, every }: Job): Promise<boolean> {
    const now = clock();
    const since = every === 'day' ? gte(jobRuns.startedAt, dailyMark(now)) : gt(jobRuns.startedAt, new Date(now.getTime() - every * 1000));
    const [recent] = await db.select({ id: jobRuns.id }).from(jobRuns).where(and(eq(jobRuns.job, name), since)).limit(1);
    return !recent;
  }

  async function execute(job: Job): Promise<void> {
    const id = insertedId(await db.insert(jobRuns).values({ job: job.name, startedAt: clock(), status: 'running' }));
    const finish = (values: Partial<typeof jobRuns.$inferInsert>) => db.update(jobRuns).set({ finishedAt: clock(), ...values }).where(eq(jobRuns.id, id));
    const started = performance.now();
    const measured = (status: 'ok' | 'failed') => onRun?.(job.name, status, (performance.now() - started) / 1000);
    try {
      const details = await job.run();
      await finish({ status: 'ok', details: details ?? null });
      measured('ok');
    } catch (error) {
      logger.error({ err: error, job: job.name }, 'tâche planifiée en échec');
      captureFailure(error, { job: job.name });
      await finish({ status: 'failed', error: describeError(error).message.slice(0, ERROR_MAX) });
      measured('failed');
    }
  }

  async function runIfDue(job: Job): Promise<void> {
    const lock = `fjkm:job:${job.name}`;
    await db.transaction(async (tx) => {
      const [granted] = (await tx.execute(sql`SELECT GET_LOCK(${lock}, 0) AS got`)) as unknown as [{ got: number | string | null }[]];
      if (Number(granted[0]?.got) !== 1) return;
      try {
        if (await due(job)) await execute(job);
      } finally {
        await tx.execute(sql`SELECT RELEASE_LOCK(${lock})`);
      }
    });
  }

  return {
    async tick(): Promise<void> {
      for (const job of jobs) {
        await runIfDue(job).catch((error: unknown) => logger.error({ err: error, job: job.name }, 'planification en échec'));
      }
    },
  };
}
