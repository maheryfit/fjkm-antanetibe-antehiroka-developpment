import { and, isNotNull, lt } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { connectionLogs, errorLogs } from '../../db/schema/index.js';
import type { Clock } from '../../lib/clock.js';

const DAY_MS = 86_400_000;

/** Rétention (BO-53) : les erreurs encore ouvertes sont gardées quel que soit leur âge. */
export async function purgeLogs({ config, db, clock }: { config: Config; db: Database; clock: Clock }): Promise<{ connections: number; errors: number }> {
  const before = (days: number) => new Date(clock().getTime() - days * DAY_MS);
  const [connections] = await db.delete(connectionLogs).where(lt(connectionLogs.ts, before(config.retention.connectionLogDays)));
  const [errors] = await db.delete(errorLogs).where(and(isNotNull(errorLogs.resolvedAt), lt(errorLogs.resolvedAt, before(config.retention.errorLogDays))));
  return { connections: connections.affectedRows, errors: errors.affectedRows };
}
