import { boolean, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { serialId, timestamps } from './columns.js';

export const roles = mysqlTable(
  'roles',
  {
    id: serialId(),
    key: varchar('key', { length: 40 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
    isLocked: boolean('is_locked').notNull().default(false),
    ...timestamps(),
  },
  (t) => [primaryKey({ columns: [t.id] }), uniqueIndex('uq_roles_key').on(t.key), uniqueIndex('uq_roles_name').on(t.name)],
);
