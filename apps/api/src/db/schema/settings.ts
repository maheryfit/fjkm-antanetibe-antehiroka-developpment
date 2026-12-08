import { json, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { refId, updatedAt } from './columns.js';

/** Paramètres modifiables dans l'interface. */
export const settings = mysqlTable(
  'settings',
  {
    key: varchar('key', { length: 80 }).notNull(),
    value: json('value').notNull(),
    updatedBy: refId('updated_by'),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.key] }), userReference('fk_settings_ub', t.updatedBy)],
);
