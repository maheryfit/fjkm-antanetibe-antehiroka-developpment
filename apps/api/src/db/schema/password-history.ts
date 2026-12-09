import { foreignKey, index, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { createdAt, refId, serialId } from './columns.js';
import { users } from './users.js';

/** Anciens mots de passe (empreintes) : les derniers ne peuvent pas être repris (AUTH §8). */
export const passwordHistory = mysqlTable(
  'password_history',
  {
    id: serialId(),
    userId: refId('user_id').notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_ph_user').on(t.userId, t.createdAt),
    foreignKey({ name: 'fk_ph_user', columns: [t.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);
