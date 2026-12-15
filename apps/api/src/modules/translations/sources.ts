import { createHash } from 'node:crypto';
import { CONTENT_TAGS, TRANSLATABLE_FIELDS, type ModuleId, type TranslationEntityType } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import type { AnyMySqlColumn, MySqlTable } from 'drizzle-orm/mysql-core';
import type { Database } from '../../db/client.js';
import {
  departments,
  jubilees,
  personGroups,
  persons,
  places,
  timelineCategories,
  timelineEntries,
  timelines,
} from '../../db/schema/index.js';

type Reader = Pick<Database, 'select'>;
type Table = MySqlTable & { id: AnyMySqlColumn };

interface Source {
  table: Table;
  /** Colonne qui nomme la fiche dans la file de travail. */
  title: string;
  /** Module qui porte les droits, fixe ou lu sur la frise de la fiche. */
  module: ModuleId | 'timeline';
}

/** Les champs du registre portent le nom de la propriété Drizzle de la fiche (garanti par un test). */
const SOURCES: Record<TranslationEntityType, Source> = {
  person: { table: persons, title: 'name', module: 'olona' },
  person_group: { table: personGroups, title: 'title', module: 'olona' },
  timeline: { table: timelines, title: 'title', module: 'timeline' },
  timeline_category: { table: timelineCategories, title: 'label', module: 'timeline' },
  timeline_entry: { table: timelineEntries, title: 'label', module: 'timeline' },
  department: { table: departments, title: 'title', module: 'sampana' },
  jubilee: { table: jubilees, title: 'title', module: 'jobily' },
  place: { table: places, title: 'name', module: 'toerana' },
};

const FIXED_TAGS: Partial<Record<TranslationEntityType, string>> = {
  person: CONTENT_TAGS.persons,
  person_group: CONTENT_TAGS.persons,
  department: CONTENT_TAGS.departments,
  jubilee: CONTENT_TAGS.jubilees,
  place: CONTENT_TAGS.places,
};

export const tableOf = (type: TranslationEntityType): Table => SOURCES[type].table;

/** Une fiche source : ses champs traduisibles, son module (droits) et l'étiquette de cache de la landing. */
export interface SourceRecord {
  type: TranslationEntityType;
  id: string;
  title: string;
  fields: Record<string, unknown>;
  module: ModuleId;
  tag: string;
}

/** Lit la fiche source d'une traduction ; une fiche supprimée ou absente n'existe pas pour le workflow. */
export async function readSource(db: Reader, type: TranslationEntityType, id: string): Promise<SourceRecord | undefined> {
  const source = SOURCES[type];
  const [row] = (await db.select().from(source.table).where(eq(source.table.id, id))) as Record<string, unknown>[];
  if (!row || row.deletedAt) return undefined;
  const timelineId = type === 'timeline' ? id : (row.timelineId as string | undefined);
  const frise = timelineId
    ? (await db.select({ module: timelines.module, key: timelines.key }).from(timelines).where(eq(timelines.id, timelineId)))[0]
    : undefined;
  if (source.module === 'timeline' && !frise) return undefined;
  const fields = Object.fromEntries(TRANSLATABLE_FIELDS[type].map((key) => [key, row[key] ?? null]));
  return {
    type,
    id,
    title: String(row[source.title] ?? ''),
    fields,
    module: source.module === 'timeline' ? (frise?.module as ModuleId) : source.module,
    tag: FIXED_TAGS[type] ?? CONTENT_TAGS.timeline(frise?.key as never),
  };
}

/** JSON dont les clés sont triées : deux objets égaux donnent la même empreinte. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Empreinte (SHA-256) des champs traduisibles de la source : elle change quand le texte à traduire change. */
export const sourceHash = (fields: Record<string, unknown>): string => createHash('sha256').update(canonical(fields)).digest('hex');
