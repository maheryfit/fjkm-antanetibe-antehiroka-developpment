import { boolean, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { caseSensitive, serialId, timestamps } from './columns.js';

/** Rakibolana : termes de référence écrits dans la langue source. */
export const glossaryTerms = mysqlTable(
  'glossary_terms',
  {
    id: serialId(),
    term: caseSensitive('term', 120).notNull(),
    doNotTranslate: boolean('do_not_translate').notNull().default(false),
    notes: varchar('notes', { length: 300 }),
    ...timestamps(),
  },
  (t) => [primaryKey({ columns: [t.id] }), uniqueIndex('uq_glossary_term').on(t.term)],
);
