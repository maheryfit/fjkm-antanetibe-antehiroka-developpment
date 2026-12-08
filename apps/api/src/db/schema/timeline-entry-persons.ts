import { foreignKey, mysqlTable, primaryKey, smallint } from 'drizzle-orm/mysql-core';
import { refId } from './columns.js';
import { persons } from './persons.js';
import { timelineEntries } from './timeline-entries.js';

export const timelineEntryPersons = mysqlTable(
  'timeline_entry_persons',
  {
    entryId: refId('entry_id').notNull(),
    personId: refId('person_id').notNull(),
    sortOrder: smallint('sort_order').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.entryId, t.personId] }),
    foreignKey({ name: 'fk_tep_entry', columns: [t.entryId], foreignColumns: [timelineEntries.id] }).onDelete('cascade'),
    foreignKey({ name: 'fk_tep_person', columns: [t.personId], foreignColumns: [persons.id] }).onDelete('cascade'),
  ],
);
