import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../client.js';
import {
  departments,
  jubilees,
  pastors,
  personGroups,
  persons,
  timelineCategories,
  timelineEntries,
  timelineEntryPersons,
  timelines,
} from '../schema/index.js';
import { CONTENT, type SeedEntry } from './content-data.js';

type Ids = () => string;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface SeededCounts {
  persons: number;
  pastors: number;
  fiainana: number;
  fiangonana: number;
  departments: number;
  jubilees: number;
}

const stamps = (row: { status: 'draft' | 'published'; updatedAt: string }) => {
  const at = new Date(row.updatedAt);
  // Les dates du prototype sont les seules connues : création, modification et publication les reprennent.
  return { status: row.status, publishedAt: row.status === 'published' ? at : null, version: 1, createdAt: at, updatedAt: at };
};

async function seedEntries(tx: Tx, ids: Ids, key: 'town-church' | 'building', entries: SeedEntry[], people: Map<string, string>) {
  const [timeline] = await tx.select({ id: timelines.id }).from(timelines).where(eq(timelines.key, key));
  if (!timeline) throw new Error(`frise absente : ${key} (lancer d'abord le référentiel)`);
  const categories = new Map((await tx.select().from(timelineCategories).where(eq(timelineCategories.timelineId, timeline.id))).map((c) => [c.slug, c.id]));
  for (const entry of entries) {
    const [existing] = await tx
      .select({ id: timelineEntries.id })
      .from(timelineEntries)
      .where(and(eq(timelineEntries.timelineId, timeline.id), eq(timelineEntries.label, entry.label), eq(timelineEntries.body, entry.text)));
    if (existing) continue;
    if (entry.categorySlug && !categories.has(entry.categorySlug)) throw new Error(`catégorie inconnue : ${entry.categorySlug}`);
    const id = ids();
    const year = /(?<![0-9])(1[5-9][0-9]{2}|20[0-9]{2})(?![0-9])/.exec(entry.label);
    await tx.insert(timelineEntries).values({
      id,
      timelineId: timeline.id,
      categoryId: entry.categorySlug ? categories.get(entry.categorySlug) : null,
      label: entry.label,
      sortYear: year ? Number(year[1]) : null,
      body: entry.text,
      ...stamps(entry),
    });
    const links = entry.personSlugs.map((slug, sortOrder) => {
      const personId = people.get(slug);
      if (!personId) throw new Error(`personne inconnue : ${slug}`);
      return { entryId: id, personId, sortOrder };
    });
    if (links.length > 0) await tx.insert(timelineEntryPersons).values(links);
  }
}

const total = async (tx: Tx, table: typeof persons | typeof pastors | typeof departments | typeof jubilees) => {
  const [row] = await tx.select({ total: sql<number>`count(*)` }).from(table).where(isNull(table.deletedAt));
  return Number(row?.total ?? 0);
};

/**
 * Contenu historique de l'église, tel que le prototype le fournit (aucun texte inventé).
 * Idempotent : une ligne déjà présente (identifiant d'URL, nom, numéro ou libellé) n'est pas réécrite, pour garder les modifications de l'équipe.
 */
export async function seedContent(db: Database, ids: Ids): Promise<SeededCounts> {
  return db.transaction(async (tx) => {
    const groups = new Map((await tx.select().from(personGroups)).map((g) => [g.slug, g.id]));
    if (groups.size === 0) throw new Error('référentiel absent : lancer d’abord le chargement du référentiel (groupes d’olona, frises)');

    for (const person of CONTENT.persons) {
      const [existing] = await tx.select({ id: persons.id }).from(persons).where(eq(persons.slug, person.slug));
      if (existing) continue;
      const groupId = groups.get(person.groupSlug);
      if (!groupId) throw new Error(`groupe inconnu : ${person.groupSlug}`);
      await tx.insert(persons).values({ id: ids(), slug: person.slug, name: person.name, roleLabel: person.roleLabel, groupId, yearsLabel: person.yearsLabel, note: person.note, ...stamps(person) });
    }
    const people = new Map((await tx.select({ id: persons.id, slug: persons.slug }).from(persons)).map((p) => [p.slug, p.id]));

    for (const pastor of CONTENT.pastors) {
      const [existing] = await tx.select({ id: pastors.id }).from(pastors).where(and(eq(pastors.name, pastor.name), pastor.yearsLabel === null ? isNull(pastors.yearsLabel) : eq(pastors.yearsLabel, pastor.yearsLabel)));
      if (existing) continue;
      await tx.insert(pastors).values({ id: ids(), name: pastor.name, yearsLabel: pastor.yearsLabel, startYear: pastor.startYear, endYear: pastor.endYear, isCurrent: pastor.isCurrent, ...stamps(pastor) });
    }

    await seedEntries(tx, ids, 'town-church', CONTENT.fiainana, people);
    await seedEntries(tx, ids, 'building', CONTENT.fiangonana, people);

    for (const department of CONTENT.departments) {
      const [existing] = await tx.select({ id: departments.id }).from(departments).where(eq(departments.slug, department.slug));
      if (existing) continue;
      await tx.insert(departments).values({
        id: ids(),
        slug: department.slug,
        code: department.code,
        name: department.name,
        title: department.title,
        foundedYear: department.foundedYear,
        foundedText: department.foundedText,
        info: department.info,
        verses: department.verses,
        ...stamps(department),
      });
    }

    for (const jubilee of CONTENT.jubilees) {
      const [existing] = await tx.select({ id: jubilees.id }).from(jubilees).where(and(eq(jubilees.n, jubilee.n), isNull(jubilees.deletedAt)));
      if (existing) continue;
      await tx.insert(jubilees).values({ id: ids(), n: jubilee.n, title: jubilee.title, whenLabel: jubilee.whenLabel, leadText: jubilee.leadText, facts: jubilee.facts, ...stamps(jubilee) });
    }

    const entries = async (key: string) => {
      const [row] = await tx
        .select({ total: sql<number>`count(*)` })
        .from(timelineEntries)
        .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId))
        .where(and(eq(timelines.key, key), isNull(timelineEntries.deletedAt)));
      return Number(row?.total ?? 0);
    };
    return {
      persons: await total(tx, persons),
      pastors: await total(tx, pastors),
      fiainana: await entries('town-church'),
      fiangonana: await entries('building'),
      departments: await total(tx, departments),
      jubilees: await total(tx, jubilees),
    };
  });
}
