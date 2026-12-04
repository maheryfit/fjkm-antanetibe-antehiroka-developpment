import type { Database } from '../db/client.js';
import { auditLog } from '../db/schema/index.js';

export interface AuditEntry {
  userId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  /** Différences { champ: [avant, après] } ; jamais de secret. */
  changes?: Record<string, unknown>;
  ip?: string | null;
  requestId?: string | null;
}

export async function writeAudit(db: Pick<Database, 'insert'>, entry: AuditEntry, id: string, ts: Date): Promise<void> {
  await db.insert(auditLog).values({ id, ts, ...entry, changes: entry.changes ?? null });
}
