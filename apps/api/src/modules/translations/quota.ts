import { and, eq, gte, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { auditLog, languages } from '../../db/schema/index.js';
import { writeAudit } from '../../lib/audit.js';
import { AppError } from '../../lib/errors.js';
import type { ContentDependencies } from '../content/service.js';

interface Reservation {
  userId: string;
  ip: string;
  requestId: string;
  changes: Record<string, unknown>;
}

/** Plafond quotidien de caractères envoyés au fournisseur de traduction. */
export function createQuota({ config, db, clock }: Pick<ContentDependencies, 'config' | 'db' | 'clock'>) {
  /** Caractères déjà envoyés au fournisseur aujourd'hui (jour UTC), lus dans le journal d'audit : aucune table de plus. */
  async function usedToday(reader: Pick<Database, 'select'> = db): Promise<number> {
    const now = clock();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const [row] = await reader
      .select({ chars: sql<string | null>`sum(json_extract(${auditLog.changes}, '$.chars'))` })
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'translations'), eq(auditLog.action, 'suggest'), gte(auditLog.ts, dayStart)));
    return Number(row?.chars ?? 0);
  }

  /**
   * Réserve des caractères AVANT d'appeler le fournisseur : la vérification du plafond et l'écriture de la réservation (une ligne
   * `suggest` du journal d'audit) se font sous un verrou MySQL, donc des demandes simultanées ne dépassent jamais le plafond.
   * La réservation reste acquise si l'appel échoue : un fournisseur qui plante ne rouvre pas le quota.
   * Le verrou est celui de la ligne de la langue source, tenu jusqu'à la validation de la transaction : la demande suivante
   * lit donc la réservation précédente. (Un verrou `GET_LOCK` serait relâché avant la validation.)
   */
  async function reserve(chars: number, entry: Reservation): Promise<void> {
    await db.transaction(
      async (tx) => {
        await tx.select({ code: languages.code }).from(languages).where(eq(languages.isSource, true)).for('update');
        if ((await usedToday(tx)) + chars > config.translation.dailyCharLimit) throw new AppError('TRANSLATION_QUOTA_EXCEEDED');
        const { userId, ip, requestId, changes } = entry;
        await writeAudit(tx, { userId, action: 'suggest', entity: 'translations', entityId: null, ip, requestId, changes }, clock());
      },
      { isolationLevel: 'read committed' },
    );
  }

  return { usedToday, reserve };
}

export type Quota = ReturnType<typeof createQuota>;
