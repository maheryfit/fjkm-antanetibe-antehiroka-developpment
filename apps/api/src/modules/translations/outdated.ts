import type { TranslationEntityType } from '@fjkm/contracts';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { contentTranslations } from '../../db/schema/index.js';
import { readSource, sourceHash } from './sources.js';

/**
 * À appeler dans la transaction qui modifie une fiche : une traduction dont l'empreinte diffère de celle de la source devient
 * « périmée » (elle reste en place et servie), et redevient à jour si la source revient à son texte d'origine.
 */
export async function markOutdated(tx: Pick<Database, 'select' | 'update'>, type: TranslationEntityType, id: string): Promise<void> {
  const source = await readSource(tx, type, id);
  if (!source) return;
  await tx
    .update(contentTranslations)
    .set({ isOutdated: sql`${contentTranslations.sourceHash} <> ${sourceHash(source.fields)}` })
    .where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.entityId, id)));
}
