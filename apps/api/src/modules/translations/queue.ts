import { TRANSLATION_ENTITY_TYPES, type TranslationEntityType, type TranslationQueueQuery, type TranslationQueueRow } from '@fjkm/contracts';
import { getTableColumns, getTableName, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { iso } from './rows.js';
import { tableOf } from './sources.js';

/** Fiches comptées dans la file de travail : publiées et non supprimées quand la fiche a un statut. */
const QUEUE_TITLES: Record<TranslationEntityType, { title: string; published: boolean }> = {
  person: { title: 'name', published: true },
  person_group: { title: 'title', published: false },
  timeline: { title: 'title', published: false },
  timeline_category: { title: 'label', published: false },
  timeline_entry: { title: 'label', published: true },
  department: { title: 'title', published: true },
  jubilee: { title: 'title', published: true },
  place: { title: 'name', published: true },
};

/** Les fiches d'un type, chacune avec l'état de sa traduction dans la langue demandée (jointure à gauche : « manque » compris). */
function selectFor(type: TranslationEntityType, locale: string): SQL {
  const table = tableOf(type);
  const { title, published } = QUEUE_TITLES[type];
  const titleColumn = (getTableColumns(table) as Record<string, { name: string }>)[title]?.name ?? title;
  const name = sql.identifier(getTableName(table));
  // `type` vient de la liste fermée du registre : jamais d'une entrée utilisateur.
  const literal = sql.raw(`'${type}'`);
  return sql`SELECT ${literal} AS entity_type, t.id AS entity_id, t.${sql.identifier(titleColumn)} AS title, ct.review_status AS review_status, ct.is_outdated AS is_outdated, ct.updated_at AS updated_at
    FROM ${name} AS t
    LEFT JOIN content_translations ct ON ct.entity_type = ${literal} AND ct.entity_id = t.id AND ct.locale = ${locale}
    ${published ? sql`WHERE t.deleted_at IS NULL AND t.status = 'published'` : sql``}`;
}

/** Les conditions de recherche de la file (état, fiches périmées, type, texte du titre). */
function filtersFor(query: TranslationQueueQuery): SQL[] {
  const filters: SQL[] = [sql`1 = 1`];
  if (query.status === 'missing') filters.push(sql`review_status IS NULL`);
  else if (query.status) filters.push(sql`review_status = ${query.status}`);
  if (query.outdated !== undefined) filters.push(sql`COALESCE(is_outdated, 0) = ${query.outdated ? 1 : 0}`);
  if (query.entityType) filters.push(sql`entity_type = ${query.entityType}`);
  // LOCATE suit la collation (casse et accents ignorés) et ne connaît pas de caractère joker.
  if (query.q) filters.push(sql`LOCATE(${query.q}, title) > 0`);
  return filters;
}

const rowOf = (row: Record<string, unknown>, locale: string): TranslationQueueRow => ({
  entityType: row.entity_type as TranslationEntityType,
  entityId: String(row.entity_id),
  title: String(row.title ?? ''),
  locale,
  reviewStatus: (row.review_status as TranslationQueueRow['reviewStatus'] | null) ?? 'missing',
  isOutdated: Boolean(row.is_outdated),
  updatedAt: iso(row.updated_at),
});

/** File de travail d'une langue : une ligne par fiche, avec l'état de sa traduction (« manque » compris). */
export async function translationQueue(db: Database, query: TranslationQueueQuery) {
  const parts = TRANSLATION_ENTITY_TYPES.map((type) => selectFor(type, query.locale));
  const from = sql`(${sql.join(parts, sql` UNION ALL `)}) AS q WHERE ${sql.join(filtersFor(query), sql` AND `)}`;
  const [found] = (await db.execute(sql`SELECT * FROM ${from} ORDER BY title, entity_type, entity_id LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`)) as unknown as [Record<string, unknown>[]];
  const [counted] = (await db.execute(sql`SELECT COUNT(*) AS total FROM ${from}`)) as unknown as [{ total: number | string }[]];
  const total = Number(counted[0]?.total ?? 0);
  return { data: found.map((row) => rowOf(row, query.locale)), meta: { page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) } };
}
