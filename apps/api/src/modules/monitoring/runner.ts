import type { MonitorReason, MonitorSettings, MonitorStatus } from '@fjkm/contracts';
import { formatMessage, loadMessages } from '@fjkm/i18n';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { Logger } from 'pino';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { monitorChecks, monitorIncidents, monitorResults, users } from '../../db/schema/index.js';
import type { Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import type { Mailer } from '../../lib/mailer.js';
import { emailLocale, renderEmail } from '../auth/emails.js';
import { networkProbes, type Probes } from './probe.js';
import { readSettings } from './settings.js';

export interface MonitorDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  mailer: Mailer;
  logger: Logger;
  probes?: Partial<Probes>;
}

type Check = typeof monitorChecks.$inferSelect;
interface Outcome {
  status: MonitorStatus;
  responseMs: number | null;
  httpStatus: number | null;
  sslDaysLeft: number | null;
  /** `code` ou `code:valeur` (voir `MONITOR_REASONS`). */
  error: string | null;
}

const reason = (code: MonitorReason, value?: number) => (value === undefined ? code : `${code}:${value}`);
/** `ssl_days_left` est un SMALLINT. */
const SMALLINT_MAX = 32_767;

export function createMonitor({ config, db, clock, mailer, logger, probes }: MonitorDependencies) {
  const probe: Probes = { ...networkProbes, ...probes };

  async function measure(check: Check, thresholds: MonitorSettings['thresholds']): Promise<Outcome> {
    const outcome: Outcome = { status: 'ok', responseMs: null, httpStatus: null, sslDaysLeft: null, error: null };
    const down = (error: string): Outcome => ({ ...outcome, status: 'down', error });
    try {
      if (check.kind === 'dns') Object.assign(outcome, await probe.dns(check.target, check.timeoutMs));
      if (check.kind === 'http') Object.assign(outcome, await probe.http(check.target, check.timeoutMs));
    } catch (error) {
      const name = (error as Error).name;
      if (name === 'TimeoutError' || name === 'AbortError') return down(reason('timeout'));
      return down(reason(check.kind === 'dns' ? 'dns' : 'unreachable'));
    }
    if (check.kind === 'http' && outcome.httpStatus !== check.expectedStatus) return down(reason('status', outcome.httpStatus ?? 0));

    if (check.kind !== 'dns' && check.target.startsWith('https:')) {
      const days = await probe.certificateDaysLeft(check.target, check.timeoutMs, clock());
      if (days === null && check.kind === 'ssl') return down(reason('unreachable'));
      if (days !== null) outcome.sslDaysLeft = Math.max(-SMALLINT_MAX, Math.min(days, SMALLINT_MAX));
    }
    if (outcome.responseMs !== null && outcome.responseMs > thresholds.slowMs) return { ...outcome, status: 'degraded', error: reason('slow', outcome.responseMs) };
    if (outcome.sslDaysLeft !== null && outcome.sslDaysLeft <= thresholds.sslDays) return { ...outcome, status: 'degraded', error: reason('ssl', outcome.sslDaysLeft) };
    return outcome;
  }

  /** Enregistre la mesure et ouvre ou ferme l'incident ; le verrou sur la cible évite deux incidents ouverts. */
  async function record(check: Check, outcome: Outcome): Promise<void> {
    const now = clock();
    await db.transaction(async (tx) => {
      await tx.select({ id: monitorChecks.id }).from(monitorChecks).where(eq(monitorChecks.id, check.id)).for('update');
      await tx.insert(monitorResults).values({ checkId: check.id, ts: now, ...outcome });
      const [open] = await tx
        .select()
        .from(monitorIncidents)
        .where(and(eq(monitorIncidents.checkId, check.id), isNull(monitorIncidents.endedAt)))
        .for('update');
      if (outcome.status === 'ok') {
        if (open) await tx.update(monitorIncidents).set({ endedAt: now }).where(eq(monitorIncidents.id, open.id));
        return;
      }
      const summary = outcome.error ?? outcome.status;
      if (!open) await tx.insert(monitorIncidents).values({ checkId: check.id, startedAt: now, severity: outcome.status, summary });
      else if (outcome.status === 'down' && open.severity === 'degraded') {
        await tx.update(monitorIncidents).set({ severity: 'down', summary }).where(eq(monitorIncidents.id, open.id));
      }
    });
  }

  /** Une seule alerte par incident : la marque est posée avant l'envoi, retirée si aucun envoi n'a réussi. */
  async function alert(check: Check, { alerts }: MonitorSettings): Promise<void> {
    if (!alerts.enabled || alerts.emails.length === 0) return;
    const [incident] = await db
      .select()
      .from(monitorIncidents)
      .where(and(eq(monitorIncidents.checkId, check.id), isNull(monitorIncidents.endedAt), isNull(monitorIncidents.alertedAt)));
    if (!incident) return;
    const [claimed] = await db
      .update(monitorIncidents)
      .set({ alertedAt: clock() })
      .where(and(eq(monitorIncidents.id, incident.id), isNull(monitorIncidents.alertedAt)));
    if (claimed.affectedRows === 0) return;

    const known = await db.select({ email: users.email, uiLocale: users.uiLocale }).from(users).where(inArray(users.email, alerts.emails));
    const [code, value = ''] = incident.summary.split(':');
    const sent = await Promise.allSettled(
      alerts.emails.map((to) => {
        const locale = emailLocale(config, known.find((user) => user.email === to)?.uiLocale ?? null);
        const cause = formatMessage(locale, loadMessages(locale).common.monitorReason[code as MonitorReason], { value });
        return mailer.send({ to, ...renderEmail('monitorAlert', locale, { name: check.name, reason: cause, url: config.urls.admin }) });
      }),
    );
    const failed = sent.filter((result) => result.status === 'rejected');
    if (failed.length === 0) return;
    logger.error({ failed: failed.length, check: check.key }, 'alerte de supervision non envoyée');
    if (failed.length === sent.length) await db.update(monitorIncidents).set({ alertedAt: null }).where(eq(monitorIncidents.id, incident.id));
  }

  async function run(check: Check, settings: MonitorSettings): Promise<void> {
    await record(check, await measure(check, settings.thresholds));
    await alert(check, settings);
  }

  return {
    async runAll(): Promise<void> {
      const [{ value: settings }, checks] = await Promise.all([readSettings(db, config), db.select().from(monitorChecks).where(eq(monitorChecks.enabled, true))]);
      await Promise.all(checks.map((check) => run(check, settings)));
    },
    async runOne(key: string): Promise<void> {
      const [check] = await db.select().from(monitorChecks).where(eq(monitorChecks.key, key));
      if (!check) throw new AppError('NOT_FOUND');
      await run(check, (await readSettings(db, config)).value);
    },
  };
}
export type Monitor = ReturnType<typeof createMonitor>;
