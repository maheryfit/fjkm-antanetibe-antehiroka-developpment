import { foreignKey, index, int, json, mysqlEnum, mysqlTable, primaryKey, uniqueIndex } from 'drizzle-orm/mysql-core';
import { asciiKey, createdAt, datetime3, hash, refId, serialId } from './columns.js';
import { users } from './users.js';

/**
 * Clés d'idempotence des créations (en-tête `Idempotency-Key`, API.md §1.4). Une ligne naît « en cours » avant la création, puis
 * garde la réponse : une requête rejouée avec la même clé reçoit cette réponse au lieu de créer un doublon. La clé est propre à
 * chaque personne (aucune ne peut deviner ou rejouer celle d'une autre) ; les lignes expirent (`IDEMPOTENCY_TTL_HOURS`).
 */
export const idempotencyKeys = mysqlTable(
  'idempotency_keys',
  {
    id: serialId(),
    userId: refId('user_id').notNull(),
    /** Valeur choisie par le client (16 à 64 caractères, ASCII). */
    idemKey: asciiKey('idem_key', 64).notNull(),
    /** Empreinte de la requête (méthode, route, paramètres, corps) : la même clé avec autre chose est refusée. */
    fingerprint: hash('fingerprint', 64).notNull(),
    state: mysqlEnum('state', ['processing', 'done']).notNull(),
    responseStatus: int('response_status', { unsigned: true }),
    /** Corps JSON rejoué (`data`, `meta`, `etag`). */
    response: json('response'),
    createdAt: createdAt(),
    expiresAt: datetime3('expires_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_idempotency_user_key').on(t.userId, t.idemKey),
    index('ix_idempotency_expires').on(t.expiresAt),
    foreignKey({ name: 'fk_idempotency_user', columns: [t.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);
