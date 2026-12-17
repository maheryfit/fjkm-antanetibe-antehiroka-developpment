import { TRANSLATABLE_FIELDS, type TranslationEntityType } from '@fjkm/contracts';
import { and, eq, sql } from 'drizzle-orm';
import { readSource, sourceHash } from '../../modules/translations/sources.js';
import type { Database } from '../client.js';
import { insertedId } from '../client.js';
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
} from '../schema/index.js';
import { CONTENT } from './content-data.js';
import { DEPARTMENTS, translateBlocks } from './translations-data/departments.js';
import { JUBILEES } from './translations-data/jubilees.js';
import { PEOPLE } from './translations-data/people.js';
import { PLACES } from './translations-data/places.js';
import { PERSON_GROUPS, TIMELINES, TIMELINE_CATEGORIES } from './translations-data/reference.js';
import { BUILDING } from './translations-data/timeline-building.js';
import { TOWN_CHURCH } from './translations-data/timeline-town.js';
import type { TranslationSet } from './translations-data/types.js';

/** Origine posée sur ces lignes : un brouillon rédigé à partir de la source, pas un fournisseur de traduction. */
const SEED_PROVIDER = 'seed-draft';

export interface SeededTranslations {
  created: number;
  existing: number;
  /** Fiches de la liste dont la source n'existe plus (supprimée par l'équipe) : ignorées. */
  missing: number;
}

type Ids = Map<string, string>;

/** Frises dont les fiches sont créées depuis `CONTENT` : clé de la frise → fiches dans l'ordre de la source. */
const ENTRY_SOURCES = [
  { timeline: 'town-church', entries: CONTENT.fiainana, set: TOWN_CHURCH },
  { timeline: 'building', entries: CONTENT.fiangonana, set: BUILDING },
] as const;

async function entryIds(db: Database): Promise<Ids> {
  const found: Ids = new Map();
  const rows = await db
    .select({ id: timelineEntries.id, label: timelineEntries.label, body: timelineEntries.body, timeline: timelines.key })
    .from(timelineEntries)
    .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId));
  const byContent = new Map(rows.map((row) => [`${row.timeline}\u0000${row.label}\u0000${row.body}`, row.id]));
  for (const { timeline, entries } of ENTRY_SOURCES) {
    for (const [index, entry] of entries.entries()) {
      const id = byContent.get(`${timeline}\u0000${entry.label}\u0000${entry.text}`);
      if (id) found.set(`${timeline}#${index}`, id);
    }
  }
  return found;
}

const byKey = <T extends { id: string }>(rows: T[], key: (row: T) => string): Ids => new Map(rows.map((row) => [key(row), row.id]));

/**
 * Traductions du contenu historique (fr, en…), rédigées à partir du malgache : voir `translations-data/`.
 * Chaque ligne est enregistrée « machine » (à relire) : `/public/*` ne sert que l'état « approved », donc rien n'est publié
 * avant la relecture d'une personne. Idempotent : une traduction déjà présente (relue ou corrigée) n'est jamais réécrite.
 */
export async function seedTranslations(db: Database, now: Date = new Date()): Promise<SeededTranslations> {
  const frises = await db.select({ id: timelines.id, key: timelines.key }).from(timelines);
  const friseKey = new Map(frises.map((row) => [row.id, row.key]));
  const categories = await db.select({ id: timelineCategories.id, slug: timelineCategories.slug, timelineId: timelineCategories.timelineId }).from(timelineCategories);

  const sets: { type: TranslationEntityType; data: TranslationSet; ids: Ids }[] = [
    { type: 'person_group', data: PERSON_GROUPS, ids: byKey(await db.select({ id: personGroups.id, slug: personGroups.slug }).from(personGroups), (row) => row.slug) },
    { type: 'timeline', data: TIMELINES, ids: byKey(frises, (row) => row.key) },
    { type: 'timeline_category', data: TIMELINE_CATEGORIES, ids: byKey(categories, (row) => `${friseKey.get(row.timelineId) ?? ''}/${row.slug}`) },
    { type: 'person', data: PEOPLE, ids: byKey(await db.select({ id: persons.id, slug: persons.slug }).from(persons), (row) => row.slug) },
    { type: 'timeline_entry', data: { ...TOWN_CHURCH, ...BUILDING }, ids: await entryIds(db) },
    { type: 'department', data: DEPARTMENTS, ids: byKey(await db.select({ id: departments.id, slug: departments.slug }).from(departments), (row) => row.slug) },
    { type: 'jubilee', data: JUBILEES, ids: byKey(await db.select({ id: jubilees.id, n: jubilees.n }).from(jubilees), (row) => String(row.n)) },
    { type: 'place', data: PLACES, ids: byKey(await db.select({ id: places.id, name: places.name }).from(places), (row) => row.name) },
  ];

  // Langues cibles : celles de la table `languages` qui acceptent des traductions (jamais la langue source).
  const targets = new Set(
    (await db.select({ code: languages.code }).from(languages).where(and(eq(languages.isSource, false), eq(languages.translationEnabled, true)))).map((row) => row.code),
  );

  const counts: SeededTranslations = { created: 0, existing: 0, missing: 0 };
  for (const { type, data, ids } of sets) {
    const allowed: readonly string[] = TRANSLATABLE_FIELDS[type];
    for (const [key, perLocale] of Object.entries(data)) {
      const id = ids.get(key);
      const source = id ? await readSource(db, type, id) : undefined;
      if (!id || !source) {
        counts.missing += 1;
        continue;
      }
      for (const [locale, translated] of Object.entries(perLocale)) {
        if (!targets.has(locale)) continue;
        const fields: Record<string, unknown> = { ...translated };
        if (type === 'department' && Array.isArray(source.fields.blocks) && source.fields.blocks.length > 0) {
          fields.blocks = translateBlocks(source.fields.blocks, locale);
        }
        const unknown = Object.keys(fields).filter((field) => !allowed.includes(field));
        if (unknown.length > 0) throw new Error(`champ hors registre pour ${type} ${key} : ${unknown.join(', ')}`);

        const [present] = await db
          .select({ id: contentTranslations.id })
          .from(contentTranslations)
          .where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.entityId, id), eq(contentTranslations.locale, locale)));
        if (present) {
          counts.existing += 1;
          continue;
        }
        insertedId(
          await db
            .insert(contentTranslations)
            .values({ entityType: type, entityId: id, locale, fields, reviewStatus: 'machine', origin: 'machine', mtProvider: SEED_PROVIDER, mtAt: now, sourceHash: sourceHash(source.fields), isOutdated: false, version: 1, createdAt: now, updatedAt: now })
            .onDuplicateKeyUpdate({ set: { id: sql`id` } }),
        );
        counts.created += 1;
      }
    }
  }
  return counts;
}
