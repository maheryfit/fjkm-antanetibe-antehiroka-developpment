import { sql } from 'drizzle-orm';
import { foreignKey, index, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, refId, serialId } from './columns.js';
import { personGroups } from './person-groups.js';

/** Olona. L'index FULLTEXT ft_persons est ajouté par une migration personnalisée. */
export const persons = mysqlTable(
  'persons',
  {
    id: serialId(),
    slug: varchar('slug', { length: 120 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    roleLabel: varchar('role_label', { length: 255 }),
    yearsLabel: varchar('years_label', { length: 40 }),
    note: varchar('note', { length: 300 }),
    groupId: refId('group_id').notNull(),
    ...contentColumns(),
    activeSlug: varchar('active_slug', { length: 120 }).generatedAlwaysAs(sql`if(deleted_at is null, slug, null)`, {
      mode: 'stored',
    }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_persons_slug').on(t.activeSlug),
    index('ix_persons_list').on(t.status, t.deletedAt, t.groupId, t.name),
    foreignKey({ name: 'fk_persons_group', columns: [t.groupId], foreignColumns: [personGroups.id] }).onDelete('restrict'),
    userReference('fk_persons_cb', t.createdBy),
    userReference('fk_persons_ub', t.updatedBy),
  ],
);
