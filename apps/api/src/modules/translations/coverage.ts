import type { TranslationCoverageRow, TranslatableEntity } from '@fjkm/contracts';
import { and, asc, count, eq, isNull, sql, type SQL } from 'drizzle-orm';
import type { AnyMySqlColumn } from 'drizzle-orm/mysql-core';
import type { Database } from '../../db/client.js';
import {
  contentTranslations,
  departments,
  jubilees,
  languages,
  personGroups,
  persons,
  places,
  timelineCategories,
  timelineEntries,
  timelines,
} from '../../db/schema/index.js';

interface Source {
  type: Exclude<TranslatableEntity, 'media'>;
  id: AnyMySqlColumn;
  /** Fiches comptées : publiées et non supprimées ; les données de référence sans statut comptent toutes. */
  scope?: SQL | undefined;
}
const published = (table: { status: AnyMySqlColumn; deletedAt: AnyMySqlColumn }) => and(eq(table.status, 'published'), isNull(table.deletedAt));

// ponytail: les photos (`media`) restent hors du rapport : leur publication dépend de la fiche qui les porte ; à ajouter avec la file de traduction (P2b).
const SOURCES: Source[] = [
  { type: 'person', id: persons.id, scope: published(persons) },
  { type: 'person_group', id: personGroups.id },
  { type: 'timeline', id: timelines.id },
  { type: 'timeline_category', id: timelineCategories.id },
  { type: 'timeline_entry', id: timelineEntries.id, scope: published(timelineEntries) },
  { type: 'department', id: departments.id, scope: published(departments) },
  { type: 'jubilee', id: jubilees.id, scope: published(jubilees) },
  { type: 'place', id: places.id, scope: published(places) },
];

/** Une ligne par langue traduisible et type de contenu, `missing` = fiches publiées sans traduction. */
export async function translationCoverage(db: Database): Promise<TranslationCoverageRow[]> {
  const locales = await db
    .select({ code: languages.code })
    .from(languages)
    .where(and(eq(languages.isSource, false), eq(languages.translationEnabled, true)))
    .orderBy(asc(languages.sortOrder), asc(languages.code));
  const result: TranslationCoverageRow[] = [];
  for (const source of SOURCES) {
    const table = source.id.table;
    const [{ total = 0 } = {}] = await db.select({ total: count() }).from(table).where(source.scope);
    const found = await db
      .select({
        locale: contentTranslations.locale,
        state: contentTranslations.reviewStatus,
        outdated: sql<number>`SUM(${contentTranslations.isOutdated})`,
        n: count(),
      })
      .from(contentTranslations)
      .innerJoin(table, and(eq(source.id, contentTranslations.entityId), source.scope))
      .where(eq(contentTranslations.entityType, source.type))
      .groupBy(contentTranslations.locale, contentTranslations.reviewStatus);
    for (const { code } of locales) {
      const mine = found.filter((row) => row.locale === code);
      const by = (state: string) => mine.filter((row) => row.state === state).reduce((sum, row) => sum + row.n, 0);
      const translated = mine.reduce((sum, row) => sum + row.n, 0);
      result.push({
        locale: code,
        entityType: source.type,
        total,
        approved: by('approved'),
        machine: by('machine'),
        draft: by('draft'),
        missing: total - translated,
        outdated: mine.reduce((sum, row) => sum + Number(row.outdated), 0),
      });
    }
  }
  return result.sort((a, b) => a.locale.localeCompare(b.locale) || a.entityType.localeCompare(b.entityType));
}
