import { sql } from 'drizzle-orm';
import { boolean, check, decimal, mysqlEnum, mysqlTable, primaryKey, tinyint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, ulid } from './columns.js';

export const places = mysqlTable(
  'places',
  {
    id: ulid('id').notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    type: mysqlEnum('type', ['church', 'parking', 'meeting', 'other']).notNull().default('other'),
    address: varchar('address', { length: 255 }),
    lat: decimal('lat', { precision: 9, scale: 6 }).notNull(),
    lng: decimal('lng', { precision: 9, scale: 6 }).notNull(),
    hours: varchar('hours', { length: 255 }),
    notes: varchar('notes', { length: 500 }),
    isMain: boolean('is_main').notNull().default(false),
    coordinatesConfirmed: boolean('coordinates_confirmed').notNull().default(false),
    ...contentColumns(),
    mainFlag: tinyint('main_flag').generatedAlwaysAs(
      sql`if(is_main = 1 and status = 'published' and deleted_at is null, 1, null)`,
      { mode: 'stored' },
    ),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_places_one_main').on(t.mainFlag),
    check('ck_places_lat', sql`lat BETWEEN -90 AND 90`),
    check('ck_places_lng', sql`lng BETWEEN -180 AND 180`),
    userReference('fk_places_cb', t.createdBy),
    userReference('fk_places_ub', t.updatedBy),
  ],
);
