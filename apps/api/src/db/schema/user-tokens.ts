import { foreignKey, index, mysqlEnum, mysqlTable, primaryKey, uniqueIndex } from 'drizzle-orm/mysql-core';
import { createdAt, datetime3, hash, refId, serialId } from './columns.js';
import { users } from './users.js';

/** Invitations et réinitialisations de mot de passe. */
export const userTokens = mysqlTable(
  'user_tokens',
  {
    id: serialId(),
    userId: refId('user_id').notNull(),
    purpose: mysqlEnum('purpose', ['invite', 'reset']).notNull(),
    tokenHash: hash('token_hash', 64).notNull(),
    expiresAt: datetime3('expires_at').notNull(),
    usedAt: datetime3('used_at'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_user_tokens_hash').on(t.tokenHash),
    index('ix_user_tokens_user').on(t.userId, t.purpose),
    foreignKey({ name: 'fk_user_tokens_user', columns: [t.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);
