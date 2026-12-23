import type { TranslationEntityType } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import { insertedId, type Database } from '../../db/client.js';
import { contentTranslations } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import type { Meta } from '../roles/service.js';
import { findTranslation, type Row } from './rows.js';

export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/** La traduction visée : une fiche dans une langue. */
export interface Target {
  type: TranslationEntityType;
  id: string;
  locale: string;
}

/** Qui écrit, depuis quelle requête, et à quelle heure (une seule heure par transaction). */
export interface Actor {
  auth: Auth;
  meta: Meta;
  now: Date;
}

type Insert = typeof contentTranslations.$inferInsert;
/** Ce que l'appelant fournit ; l'identité de la ligne, sa version et sa création sont posées ici. */
export type Values = Omit<Insert, 'id' | 'entityType' | 'entityId' | 'locale' | 'version' | 'createdBy' | 'createdAt'>;

/** Ouvre une transaction, verrouille la ligne visée (si elle existe) et passe à `work` la transaction, l'heure et la ligne. */
export function withLockedRow<T>(db: Database, clock: Clock, target: Target, work: (tx: Tx, now: Date, current: Row | undefined) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => work(tx, clock(), await findTranslation(tx, target.type, target.id, target.locale, true)), { isolationLevel: 'read committed' });
}

/** Une ligne du journal d'audit pour une traduction. */
export function auditTranslation(tx: Tx, actor: Actor, action: string, rowId: string, target: Target, extra: Record<string, unknown> = {}): Promise<void> {
  const changes = { entityType: target.type, entityId: target.id, locale: target.locale, ...extra };
  return writeAudit(tx, { userId: actor.auth.userId, action, entity: 'translations', entityId: rowId, ip: actor.meta.ip, requestId: actor.meta.requestId, changes }, actor.now);
}

/** Crée ou remplace la ligne (version suivante) puis journalise « translate » : commun à la saisie et à la proposition automatique. */
export async function upsertTranslation(tx: Tx, actor: Actor, target: Target, current: Row | undefined, values: Values, extra: Record<string, unknown>): Promise<void> {
  let rowId: string;
  if (current) {
    await tx.update(contentTranslations).set({ ...values, version: current.version + 1 }).where(eq(contentTranslations.id, current.id));
    rowId = current.id;
  } else {
    const created = { ...values, entityType: target.type, entityId: target.id, locale: target.locale, version: 1, createdBy: actor.auth.userId, createdAt: actor.now };
    rowId = insertedId(await tx.insert(contentTranslations).values(created));
  }
  await auditTranslation(tx, actor, 'translate', rowId, target, extra);
}

/** Supprime la ligne de traduction ; la fiche source n'est pas touchée. */
export async function deleteRow(tx: Tx, current: Row): Promise<void> {
  await tx.delete(contentTranslations).where(eq(contentTranslations.id, current.id));
}

/** Change l'état de relecture d'une ligne existante : version suivante, auteur et heure de modification. */
export async function setReview(tx: Tx, actor: Actor, current: Row, patch: Pick<Insert, 'reviewStatus' | 'approvedBy' | 'approvedAt'>): Promise<void> {
  await tx
    .update(contentTranslations)
    .set({ ...patch, version: current.version + 1, updatedBy: actor.auth.userId, updatedAt: actor.now })
    .where(eq(contentTranslations.id, current.id));
}
