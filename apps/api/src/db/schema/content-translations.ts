import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, json, mysqlEnum, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { datetime3, hash, localeCode, refId, serialId, timestamps, version } from './columns.js';
import { languages } from './languages.js';

/** Une ligne par (fiche, langue non source). entity_id est polymorphe : service, purge et tests d'intégrité. */
export const contentTranslations = mysqlTable(
  'content_translations',
  {
    id: serialId(),
    entityType: varchar('entity_type', { length: 30 }).notNull(),
    entityId: refId('entity_id').notNull(),
    locale: localeCode('locale').notNull(),
    fields: json('fields').notNull(),
    reviewStatus: mysqlEnum('review_status', ['draft', 'machine', 'approved']).notNull().default('draft'),
    origin: mysqlEnum('origin', ['human', 'machine', 'mixed']).notNull().default('human'),
    mtProvider: varchar('mt_provider', { length: 30 }),
    mtModel: varchar('mt_model', { length: 80 }),
    mtAt: datetime3('mt_at'),
    mtWarnings: json('mt_warnings'),
    sourceHash: hash('source_hash', 64).notNull(),
    isOutdated: boolean('is_outdated').notNull().default(false),
    approvedBy: refId('approved_by'),
    approvedAt: datetime3('approved_at'),
    version: version(),
    createdBy: refId('created_by'),
    updatedBy: refId('updated_by'),
    ...timestamps(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_ct_entity_locale').on(t.entityType, t.entityId, t.locale),
    index('ix_ct_queue').on(t.locale, t.reviewStatus, t.entityType),
    index('ix_ct_outdated').on(t.locale, t.isOutdated),
    foreignKey({ name: 'fk_ct_locale', columns: [t.locale], foreignColumns: [languages.code] }).onDelete('restrict'),
    userReference('fk_ct_ab', t.approvedBy),
    userReference('fk_ct_cb', t.createdBy),
    userReference('fk_ct_ub', t.updatedBy),
    check('ck_ct_fields', sql`JSON_TYPE(fields) = 'OBJECT'`),
    check('ck_ct_approved', sql`(review_status = 'approved') = (approved_at IS NOT NULL)`),
    check('ck_ct_machine', sql`review_status <> 'machine' OR origin = 'machine'`),
    check('ck_ct_mt', sql`origin = 'human' OR mt_provider IS NOT NULL`),
  ],
);
