import { index, mysqlTable, primaryKey, smallint, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, serialId } from './columns.js';

/** Mpitendry zava-maneno : les musiciens de la paroisse, un par ligne, avec leur année de début. */
export const musicians = mysqlTable(
  'musicians',
  {
    id: serialId(),
    name: varchar('name', { length: 80 }).notNull(),
    yearsLabel: varchar('years_label', { length: 40 }),
    startYear: smallint('start_year', { unsigned: true }),
    ...contentColumns(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_musicians_list').on(t.status, t.deletedAt, t.startYear),
    userReference('fk_musicians_cb', t.createdBy),
    userReference('fk_musicians_ub', t.updatedBy),
  ],
);
