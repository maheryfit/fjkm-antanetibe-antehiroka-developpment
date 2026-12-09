import { foreignKey, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { localeCode, refId } from './columns.js';
import { glossaryTerms } from './glossary-terms.js';
import { languages } from './languages.js';

export const glossaryTranslations = mysqlTable(
  'glossary_translations',
  {
    termId: refId('term_id').notNull(),
    locale: localeCode('locale').notNull(),
    targetTerm: varchar('target_term', { length: 120 }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.termId, t.locale] }),
    foreignKey({ name: 'fk_gt_term', columns: [t.termId], foreignColumns: [glossaryTerms.id] }).onDelete('cascade'),
    foreignKey({ name: 'fk_gt_locale', columns: [t.locale], foreignColumns: [languages.code] }).onDelete('cascade'),
  ],
);
