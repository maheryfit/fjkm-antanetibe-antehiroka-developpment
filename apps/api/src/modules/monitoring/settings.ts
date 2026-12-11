import type { MonitorSettings } from '@fjkm/contracts';
import { inArray } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { settings } from '../../db/schema/index.js';

export const SETTING_KEYS = { thresholds: 'monitor.thresholds', alerts: 'monitor.alerts' } as const;

/** Réglages enregistrés, sinon ceux de la configuration ; `version` change à chaque écriture (`ETag`). */
export async function readSettings(
  db: Pick<Database, 'select'>,
  config: Config,
  { lock = false } = {},
): Promise<{ value: MonitorSettings; version: number }> {
  const query = db.select().from(settings).where(inArray(settings.key, Object.values(SETTING_KEYS)));
  const rows = await (lock ? query.for('update') : query);
  const stored = <T>(key: string): T | undefined => rows.find((row) => row.key === key)?.value as T | undefined;
  const { slowMs, uptimeMin, sslDays } = config.monitor;
  return {
    value: {
      thresholds: stored<MonitorSettings['thresholds']>(SETTING_KEYS.thresholds) ?? { slowMs, uptimeMin, sslDays },
      alerts: stored<MonitorSettings['alerts']>(SETTING_KEYS.alerts) ?? { enabled: false, emails: [] },
    },
    version: Math.max(0, ...rows.map((row) => row.updatedAt.getTime())),
  };
}
