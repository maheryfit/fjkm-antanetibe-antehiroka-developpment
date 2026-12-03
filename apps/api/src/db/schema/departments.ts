import { sql } from 'drizzle-orm';
import { check, index, json, mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, ulid } from './columns.js';

/** Sampana. */
export const departments = mysqlTable(
  'departments',
  {
    id: ulid('id').notNull(),
    slug: varchar('slug', { length: 60 }).notNull(),
    code: varchar('code', { length: 40 }).notNull(),
    name: varchar('name', { length: 80 }),
    title: varchar('title', { length: 160 }).notNull(),
    foundedYear: smallint('founded_year', { unsigned: true }),
    foundedText: varchar('founded_text', { length: 120 }),
    info: varchar('info', { length: 300 }),
    blocks: json('blocks'),
    verses: json('verses'),
    ...contentColumns(),
    activeSlug: varchar('active_slug', { length: 60 }).generatedAlwaysAs(sql`if(deleted_at is null, slug, null)`, {
      mode: 'stored',
    }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_departments_slug').on(t.activeSlug),
    index('ix_departments_list').on(t.status, t.deletedAt, t.foundedYear),
    check('ck_departments_year', sql`founded_year IS NULL OR founded_year BETWEEN 1800 AND 2100`),
    userReference('fk_departments_cb', t.createdBy),
    userReference('fk_departments_ub', t.updatedBy),
  ],
);
