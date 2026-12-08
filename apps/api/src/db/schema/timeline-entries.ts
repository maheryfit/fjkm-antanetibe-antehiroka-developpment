import { foreignKey, index, json, mysqlTable, primaryKey, smallint, text, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, refId, serialId } from './columns.js';
import { timelineCategories } from './timeline-categories.js';
import { timelines } from './timelines.js';

export const timelineEntries = mysqlTable(
  'timeline_entries',
  {
    id: serialId(),
    timelineId: refId('timeline_id').notNull(),
    categoryId: refId('category_id'),
    label: varchar('label', { length: 30 }).notNull(),
    sortYear: smallint('sort_year'),
    body: text('body').notNull(),
    facts: json('facts'),
    ...contentColumns(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_te_list').on(t.timelineId, t.status, t.deletedAt, t.sortYear),
    foreignKey({ name: 'fk_te_timeline', columns: [t.timelineId], foreignColumns: [timelines.id] }).onDelete('restrict'),
    foreignKey({ name: 'fk_te_category', columns: [t.categoryId], foreignColumns: [timelineCategories.id] }).onDelete(
      'set null',
    ),
    userReference('fk_te_cb', t.createdBy),
    userReference('fk_te_ub', t.updatedBy),
  ],
);
