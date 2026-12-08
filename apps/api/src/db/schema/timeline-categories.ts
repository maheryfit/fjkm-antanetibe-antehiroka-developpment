import { foreignKey, mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { refId, serialId } from './columns.js';
import { timelines } from './timelines.js';

export const timelineCategories = mysqlTable(
  'timeline_categories',
  {
    id: serialId(),
    timelineId: refId('timeline_id').notNull(),
    slug: varchar('slug', { length: 40 }).notNull(),
    label: varchar('label', { length: 80 }).notNull(),
    sortOrder: smallint('sort_order').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_tc').on(t.timelineId, t.slug),
    foreignKey({ name: 'fk_tc_timeline', columns: [t.timelineId], foreignColumns: [timelines.id] }).onDelete('cascade'),
  ],
);
