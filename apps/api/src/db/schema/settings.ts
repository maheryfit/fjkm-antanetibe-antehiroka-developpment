import { json, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { ulid, updatedAt } from './columns.js';

/** Paramètres modifiables dans l'interface. */
export const settings = mysqlTable(
  'settings',
  {
    key: varchar('key', { length: 80 }).notNull(),
    value: json('value').notNull(),
    updatedBy: ulid('updated_by'),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.key] }), userReference('fk_settings_ub', t.updatedBy)],
);
