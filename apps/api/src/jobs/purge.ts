import { MS_PER_DAY } from '@fjkm/contracts';
import { lt, or } from 'drizzle-orm';
import { auditLog, idempotencyKeys, jobRuns, sessions, userTokens } from '../db/schema/index.js';
import { purgeDeleted, type PurgeDependencies } from '../modules/content/purge.js';
import { purgeLogs } from '../modules/logs/purge.js';
import { purgeMonitoring } from '../modules/monitoring/purge.js';

/** Toute la rétention (DATABASE.md §6) : tâche planifiée et commande `content:purge`. */
export async function purgeAll(deps: PurgeDependencies) {
  const { config, db, clock } = deps;
  const before = (days: number) => new Date(clock().getTime() - days * MS_PER_DAY);
  const { retention } = config;

  const content = await purgeDeleted(deps, retention.softDeleteDays);
  const logs = await purgeLogs(deps);
  const measures = await purgeMonitoring(deps);
  const sessionLimit = before(retention.sessionDays);
  const [gone] = await db
    .delete(sessions)
    .where(or(lt(sessions.revokedAt, sessionLimit), lt(sessions.idleExpiresAt, sessionLimit), lt(sessions.absoluteExpiresAt, sessionLimit)));
  const [tokens] = await db.delete(userTokens).where(lt(userTokens.expiresAt, before(retention.tokenDays)));
  const [audit] = await db.delete(auditLog).where(lt(auditLog.ts, before(retention.auditDays)));
  // Une clé d'idempotence expirée ne rejoue plus rien : elle n'a plus aucune raison d'être gardée.
  const [keys] = await db.delete(idempotencyKeys).where(lt(idempotencyKeys.expiresAt, clock()));
  // L'historique des tâches suit la durée des mesures de supervision.
  const [runs] = await db.delete(jobRuns).where(lt(jobRuns.startedAt, before(retention.monitorDays)));

  return {
    ...content,
    ...logs,
    measures,
    sessions: gone.affectedRows,
    tokens: tokens.affectedRows,
    audit: audit.affectedRows,
    idempotencyKeys: keys.affectedRows,
    runs: runs.affectedRows,
  };
}
