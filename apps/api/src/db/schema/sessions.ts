import { sql } from 'drizzle-orm';
import { boolean, foreignKey, index, mysqlEnum, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { createdAt, datetime3, hash, refId, serialId } from './columns.js';
import { users } from './users.js';

export const sessions = mysqlTable(
  'sessions',
  {
    id: serialId(),
    userId: refId('user_id').notNull(),
    familyId: refId('family_id').notNull(),
    refreshTokenHash: hash('refresh_token_hash', 64).notNull(),
    previousTokenHash: hash('previous_token_hash', 64),
    remember: boolean('remember').notNull().default(false),
    userAgent: varchar('user_agent', { length: 255 }),
    ip: varchar('ip', { length: 45 }),
    createdAt: createdAt(),
    lastUsedAt: datetime3('last_used_at').notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    idleExpiresAt: datetime3('idle_expires_at').notNull(),
    absoluteExpiresAt: datetime3('absolute_expires_at').notNull(),
    revokedAt: datetime3('revoked_at'),
    revokedReason: mysqlEnum('revoked_reason', [
      'logout', 'logout_all', 'rotated_reuse', 'password_changed',
      'user_disabled', 'role_changed', 'admin_revoked', 'expired',
    ]),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_sessions_refresh').on(t.refreshTokenHash),
    index('ix_sessions_user').on(t.userId, t.revokedAt),
    index('ix_sessions_family').on(t.familyId),
    index('ix_sessions_expiry').on(t.absoluteExpiresAt),
    foreignKey({ name: 'fk_sessions_user', columns: [t.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);
