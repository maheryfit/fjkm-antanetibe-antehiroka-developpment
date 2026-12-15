import {
  CONTENT_TAGS,
  entryCreateSchema,
  entryListQuerySchema,
  entryPatchSchema,
  type ModuleId,
  type TimelineDto,
  type TimelineKey,
} from '@fjkm/contracts';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from '../../../db/client.js';
import { persons, timelineCategories, timelineEntries, timelineEntryPersons, timelines } from '../../../db/schema/index.js';
import { route, type RouteDef } from '../../../http/routes.js';
import { AppError } from '../../../lib/errors.js';
import { contains, withinYears } from '../../../lib/list-query.js';
import type { ResourceDef } from '../definition.js';

const MODULES: Record<TimelineKey, ModuleId> = { 'town-church': 'fiainana', building: 'fiangonana' };
const KEYS = Object.keys(MODULES) as TimelineKey[];

const invalid = (field: string, code: string, message: string) => new AppError('VALIDATION_ERROR', { errors: [{ field, code, message }] });
/** Année (1500–2099) isolée dans le libellé, sinon rien : « 1865 », « 1900 – 1910 » ; pas « Fanjakan’Andrianampoinimerina ». */
const yearOf = (label: unknown): number | null => {
  const found = /(?<![0-9])(1[5-9][0-9]{2}|20[0-9]{2})(?![0-9])/.exec(String(label ?? ''));
  return found ? Number(found[1]) : null;
};

export function entriesDef(key: TimelineKey): ResourceDef {
  const timelineId = sql`(select ${timelines.id} from ${timelines} where ${timelines.key} = ${key})`;
  return {
    name: 'timeline_entries',
    ownerType: 'timeline_entry',
    translation: 'timeline_entry',
    path: `/timelines/${key}/entries`,
    module: MODULES[key],
    table: timelineEntries,
    createSchema: entryCreateSchema,
    patchSchema: entryPatchSchema,
    querySchema: entryListQuerySchema,
    scope: eq(timelineEntries.timelineId, timelineId),
    fixed: { timelineId },
    columns: { text: 'body' },
    sortable: { sortYear: timelineEntries.sortYear, updatedAt: timelineEntries.updatedAt },
    defaultSort: 'sortYear',
    search: [timelineEntries.label, timelineEntries.body],
    filters: (query) => [
      typeof query['filter[category]'] === 'string' ? eq(timelineEntries.categoryId, query['filter[category]']) : undefined,
      contains(timelineEntries.label, query['filter[label]']),
      contains(timelineEntries.body, query['filter[text]']),
      withinYears(timelineEntries.sortYear, query),
    ],
    fields: ['label', 'categoryId', 'body', 'facts'],
    derived: (values) => ({ sortYear: yearOf(values.label) }),
    conflictField: 'label',
    tags: [CONTENT_TAGS.timeline(key)],
    relations: {
      key: 'personIds',
      load: async (db, ids) => {
        const found = await db
          .select({ entryId: timelineEntryPersons.entryId, personId: timelineEntryPersons.personId })
          .from(timelineEntryPersons)
          .innerJoin(persons, eq(persons.id, timelineEntryPersons.personId))
          .where(and(inArray(timelineEntryPersons.entryId, ids.length > 0 ? ids : ['']), isNull(persons.deletedAt)))
          .orderBy(asc(timelineEntryPersons.sortOrder));
        const byEntry = new Map<string, string[]>();
        for (const { entryId, personId } of found) byEntry.set(entryId, [...(byEntry.get(entryId) ?? []), personId]);
        return byEntry;
      },
      save: async (tx, id, values) => {
        await tx.delete(timelineEntryPersons).where(eq(timelineEntryPersons.entryId, id));
        if (values.length > 0) await tx.insert(timelineEntryPersons).values(values.map((personId, sortOrder) => ({ entryId: id, personId, sortOrder })));
      },
    },
    beforeSave: async (tx, input, current) => {
      const creating = current === undefined;
      if (creating || input.categoryId !== undefined) {
        if (input.categoryId == null) {
          // La ville-église classe chaque entrée ; le bâtiment, ses étapes sont facultatives.
          if (key === 'town-church') throw invalid('categoryId', input.categoryId === undefined ? 'required' : 'invalid', 'A category is required.');
        } else {
          const [category] = await tx
            .select({ id: timelineCategories.id })
            .from(timelineCategories)
            .where(and(eq(timelineCategories.id, String(input.categoryId)), eq(timelineCategories.timelineId, timelineId)));
          if (!category) throw invalid('categoryId', 'invalid', 'Unknown category for this timeline.');
        }
      }
      const people = input.personIds;
      if (Array.isArray(people) && people.length > 0) {
        const found = await tx.select({ id: persons.id }).from(persons).where(and(inArray(persons.id, people as string[]), isNull(persons.deletedAt)));
        if (found.length !== new Set(people).size) throw invalid('personIds', 'invalid', 'Unknown or deleted person.');
      }
    },
    toDto: (row, relations) => ({
      timeline: key,
      label: row.label,
      sortYear: row.sortYear ?? null,
      categoryId: row.categoryId ?? null,
      text: row.body,
      personIds: relations.personIds ?? [],
      facts: (row.facts as string[] | null) ?? [],
    }),
  };
}

export const timelineView = async (db: Pick<Database, 'select'>, keys: readonly TimelineKey[]): Promise<TimelineDto[]> => {
  const found = await db.select().from(timelines).where(inArray(timelines.key, [...keys]));
  const categories = await db.select().from(timelineCategories).orderBy(asc(timelineCategories.sortOrder), asc(timelineCategories.id));
  return found.map((timeline) => ({
    key: timeline.key as TimelineKey,
    title: timeline.title,
    categoryLabel: timeline.categoryLabel,
    categories: categories.filter((c) => c.timelineId === timeline.id).map(({ id, slug, label }) => ({ id, slug, label })),
  }));
};

/** Frises et catégories : lecture seule, avec le droit de lire l'une des deux (les catégories ne sont pas sensibles). */
export const timelineRoutes = (db: Database): RouteDef[] => [
  route({
    method: 'get',
    path: '/timelines',
    access: { anyModule: Object.values(MODULES), action: 'view' },
    handler: async () => ({ data: await timelineView(db, KEYS) }),
  }),
  ...KEYS.map((key) =>
    route({
      method: 'get',
      path: `/timelines/${key}/categories`,
      access: { module: MODULES[key], action: 'view' },
      handler: async () => ({ data: (await timelineView(db, [key]))[0]?.categories ?? [] }),
    }),
  ),
];
