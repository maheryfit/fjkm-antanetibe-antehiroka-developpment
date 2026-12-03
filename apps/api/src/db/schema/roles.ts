import { boolean, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { timestamps, ulid } from './columns.js';

export const roles = mysqlTable(
  'roles',
  {
    id: ulid('id').notNull(),
    key: varchar('key', { length: 40 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
    isLocked: boolean('is_locked').notNull().default(false),
    ...timestamps(),
  },
  (t) => [primaryKey({ columns: [t.id] }), uniqueIndex('uq_roles_key').on(t.key), uniqueIndex('uq_roles_name').on(t.name)],
);
