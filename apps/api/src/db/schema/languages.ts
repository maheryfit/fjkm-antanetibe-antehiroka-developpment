import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, mysqlEnum, mysqlTable, primaryKey, smallint, tinyint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { localeCode, timestamps } from './columns.js';

/** Langues du contenu : une langue de plus = une ligne de plus. */
export const languages = mysqlTable(
  'languages',
  {
    code: localeCode('code').notNull(),
    nameNative: varchar('name_native', { length: 60 }).notNull(),
    nameEn: varchar('name_en', { length: 60 }).notNull(),
    direction: mysqlEnum('direction', ['ltr', 'rtl']).notNull().default('ltr'),
    isSource: boolean('is_source').notNull().default(false),
    sourceFlag: tinyint('source_flag').generatedAlwaysAs(sql`if(is_source = 1, 1, null)`, { mode: 'stored' }),
    fallbackCode: localeCode('fallback_code'),
    translationEnabled: boolean('translation_enabled').notNull().default(true),
    publicEnabled: boolean('public_enabled').notNull().default(false),
    sortOrder: smallint('sort_order').notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    primaryKey({ columns: [t.code] }),
    uniqueIndex('uq_languages_one_source').on(t.sourceFlag),
    foreignKey({ name: 'fk_lang_fallback', columns: [t.fallbackCode], foreignColumns: [t.code] }).onDelete('restrict'),
    // La colonne est en ascii_bin : l'expression régulière distingue la casse.
    check('ck_lang_code', sql`code REGEXP '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'`),
    check('ck_lang_no_self_fallback', sql`fallback_code IS NULL OR fallback_code <> code`),
    check('ck_lang_source', sql`is_source = 0 OR (public_enabled = 1 AND translation_enabled = 0 AND fallback_code IS NULL)`),
  ],
);
