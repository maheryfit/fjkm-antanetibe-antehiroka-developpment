import type { Database } from '../db/client.js';
import { auditLog } from '../db/schema/index.js';

export interface AuditEntry {
  userId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  /** Différences { champ: [avant, après] } ; les clés sensibles sont masquées à l'écriture. */
  changes?: Record<string, unknown>;
  ip?: string | null;
  requestId?: string | null;
}

const SENSITIVE = /password|token|secret/i;
const MASK = '[masqué]';

/** Aucune valeur de mot de passe, de jeton ou de secret n'entre dans le journal. */
export function maskSensitive(changes: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, SENSITIVE.test(key) ? MASK : value]));
}

/** Champs dont la valeur diffère (comparaison par valeur, structures comprises). */
export function diff(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: readonly string[],
): Record<string, [unknown, unknown]> {
  return Object.fromEntries(
    fields.filter((key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null)).map((key) => [key, [before[key] ?? null, after[key] ?? null]]),
  );
}

export async function writeAudit(db: Pick<Database, 'insert'>, entry: AuditEntry, id: string, ts: Date): Promise<void> {
  await db.insert(auditLog).values({ id, ts, ...entry, changes: entry.changes ? maskSensitive(entry.changes) : null });
}
