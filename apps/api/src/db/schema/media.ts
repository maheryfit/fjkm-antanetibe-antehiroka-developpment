import { index, int, mysqlEnum, mysqlTable, primaryKey, smallint, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { createdAt, refId, serialId } from './columns.js';

/** owner_id n'a pas de clé étrangère (polymorphe) : service, purge des orphelins et tests d'intégrité. */
export const media = mysqlTable(
  'media',
  {
    id: serialId(),
    ownerType: mysqlEnum('owner_type', ['person', 'pastor', 'musician', 'timeline_entry', 'department', 'jubilee']).notNull(),
    ownerId: refId('owner_id').notNull(),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mime: varchar('mime', { length: 40 }).notNull(),
    bytes: int('bytes', { unsigned: true }).notNull(),
    width: smallint('width', { unsigned: true }).notNull(),
    height: smallint('height', { unsigned: true }).notNull(),
    alt: varchar('alt', { length: 200 }),
    caption: varchar('caption', { length: 300 }),
    sortOrder: smallint('sort_order').notNull().default(0),
    createdBy: refId('created_by'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_media_owner').on(t.ownerType, t.ownerId, t.sortOrder),
    userReference('fk_media_cb', t.createdBy),
  ],
);
