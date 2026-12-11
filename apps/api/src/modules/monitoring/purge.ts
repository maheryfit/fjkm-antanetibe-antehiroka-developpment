import { MS_PER_DAY } from '@fjkm/contracts';
import { lt } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { monitorResults } from '../../db/schema/index.js';
import type { Clock } from '../../lib/clock.js';

/** Rétention des mesures ; les incidents sont gardés. */
export async function purgeMonitoring({ config, db, clock }: { config: Config; db: Database; clock: Clock }): Promise<number> {
  const before = new Date(clock().getTime() - config.retention.monitorDays * MS_PER_DAY);
  const [removed] = await db.delete(monitorResults).where(lt(monitorResults.ts, before));
  return removed.affectedRows;
}
