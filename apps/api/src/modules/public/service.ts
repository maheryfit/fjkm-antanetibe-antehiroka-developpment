import { PUBLIC_PATHS, publicSiteSchema, type PublicMeta, type PublicSite, type SitemapEntry } from '@fjkm/contracts';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { contentTranslations, departments, jubilees, pastors, persons, places, settings, timelineEntries, timelines } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { listPublicLanguages, type Resolved } from './locale.js';

const PUBLISHED = 'published' as const;

/** `meta` d'une réponse sans traduction propre : la source, signalée comme repli si une autre langue est demandée. */
export const sourceMeta = ({ language, source }: Resolved): PublicMeta => ({
  requestedLocale: language.code,
  locale: source.code,
  fallback: language.code !== source.code,
  availableLocales: [source.code],
});

export function createPublicService({ db, config }: { db: Database; config: Config }) {
  async function site(): Promise<PublicSite> {
    const found = await db.select().from(settings).where(inArray(settings.key, ['site.profile', 'site.narrative', 'site.olona', 'site.jubilees', 'site.book']));
    const byKey = new Map(found.map((row) => [row.key, row.value]));
    const parsed = publicSiteSchema.safeParse({
      profile: byKey.get('site.profile'),
      narrative: byKey.get('site.narrative'),
      olona: byKey.get('site.olona'),
      jubilees: byKey.get('site.jubilees'),
      book: byKey.get('site.book'),
    });
    if (!parsed.success) throw new AppError('NOT_FOUND');
    return parsed.data;
  }

  /** Une ligne par page de la landing ; `languages` = langues où la page existe vraiment (source, plus traductions approuvées). */
  async function sitemap(): Promise<SitemapEntry[]> {
    const publicLanguages = await listPublicLanguages(db);
    const source = publicLanguages.find((language) => language.isSource)?.code ?? '';
    const everywhere = publicLanguages.map((language) => language.code);
    const others = publicLanguages.filter((language) => !language.isSource).map((language) => language.code);

    const approved = others.length === 0 ? [] : await db
      .select({ type: contentTranslations.entityType, id: contentTranslations.entityId, locale: contentTranslations.locale, at: contentTranslations.approvedAt })
      .from(contentTranslations)
      .where(and(eq(contentTranslations.reviewStatus, 'approved'), inArray(contentTranslations.locale, others), config.translation.serveOutdated ? undefined : eq(contentTranslations.isOutdated, false)));
    const translated = new Map<string, { locales: Set<string>; at: Date | null }>();
    for (const row of approved) {
      const slot = translated.get(`${row.type}:${row.id}`) ?? { locales: new Set<string>(), at: null };
      slot.locales.add(row.locale);
      if (row.at && (!slot.at || row.at > slot.at)) slot.at = row.at;
      translated.set(`${row.type}:${row.id}`, slot);
    }

    const entries: SitemapEntry[] = [];
    let newest: Date | null = null;
    const page = (path: string, modified: Date | null, languages: string[]) => {
      if (modified && (!newest || modified > newest)) newest = modified;
      entries.push({ path, lastModified: (modified ?? new Date(0)).toISOString(), languages });
    };
    const detail = (path: string, type: string, id: string, updatedAt: Date) => {
      const slot = translated.get(`${type}:${id}`);
      const at = slot?.at && slot.at > updatedAt ? slot.at : updatedAt;
      // Dans l'ordre d'affichage du sélecteur.
      const languages = [source, ...others.filter((code) => slot?.locales.has(code))];
      page(path, at, languages);
      return at;
    };
    // Une liste existe dans une langue dès qu'une de ses fiches y est traduite ; sinon la page se déclare en repli
    // (noindex) et n'est pas annoncée. Même règle que la `meta` des listes.
    const withAny = (keys: string[]) => [source, ...others.filter((code) => keys.some((key) => translated.get(key)?.locales.has(code)))];
    const listOf = (path: string, latest: Date | null | undefined, languages: string[]) => {
      if (latest) page(path, latest, languages);
    };
    const people = await db.select({ id: persons.id, slug: persons.slug, at: persons.updatedAt }).from(persons).where(and(eq(persons.status, PUBLISHED), isNull(persons.deletedAt)));
    const people_at = people.map((row) => detail(`${PUBLIC_PATHS.persons}/${row.slug}`, 'person', row.id, row.at));
    const stories = await db
      .select({ id: timelineEntries.id, key: timelines.key, at: timelineEntries.updatedAt })
      .from(timelineEntries)
      .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId))
      .where(and(eq(timelineEntries.status, PUBLISHED), isNull(timelineEntries.deletedAt)));
    const story_at = new Map<string, Date>();
    for (const row of stories) {
      const base = PUBLIC_PATHS.timelines[row.key as keyof typeof PUBLIC_PATHS.timelines];
      if (!base) continue;
      const at = detail(`${base}/${row.id}`, 'timeline_entry', row.id, row.at);
      if (!story_at.has(base) || at > (story_at.get(base) as Date)) story_at.set(base, at);
    }
    const units = await db.select({ id: departments.id, slug: departments.slug, at: departments.updatedAt }).from(departments).where(and(eq(departments.status, PUBLISHED), isNull(departments.deletedAt)));
    const units_at = units.map((row) => detail(`${PUBLIC_PATHS.departments}/${row.slug}`, 'department', row.id, row.at));

    const newestOf = (dates: Date[]) => dates.reduce<Date | null>((best, date) => (!best || date > best ? date : best), null);
    const published = async (table: typeof pastors | typeof jubilees | typeof places) =>
      db.select({ id: table.id, at: table.updatedAt }).from(table).where(and(eq(table.status, PUBLISHED), isNull(table.deletedAt)));
    const storyKeys = (key: 'town-church' | 'building') => stories.filter((row) => row.key === key).map((row) => `timeline_entry:${row.id}`);
    for (const key of ['town-church', 'building'] as const) {
      const path = PUBLIC_PATHS.timelines[key];
      listOf(path, story_at.get(path), withAny(storyKeys(key)));
    }
    listOf(PUBLIC_PATHS.persons, newestOf(people_at), withAny(people.map((row) => `person:${row.id}`)));
    // Des noms propres : rien à traduire, la page existe dans toutes les langues.
    listOf(PUBLIC_PATHS.pastors, newestOf((await published(pastors)).map((row) => row.at)), everywhere);
    listOf(PUBLIC_PATHS.departments, newestOf(units_at), withAny(units.map((row) => `department:${row.id}`)));
    const feasts = await published(jubilees);
    listOf(PUBLIC_PATHS.jubilees, newestOf(feasts.map((row) => row.at)), withAny(feasts.map((row) => `jubilee:${row.id}`)));
    const spots = await published(places);
    listOf(PUBLIC_PATHS.place, newestOf(spots.map((row) => row.at)), withAny(spots.map((row) => `place:${row.id}`)));
    // L'accueil n'a que des textes en langue source (v1).
    page(PUBLIC_PATHS.home, newest, [source]);
    return entries.sort((a, b) => a.path.localeCompare(b.path));
  }

  return { site, sitemap, languages: () => listPublicLanguages(db) };
}
export type PublicService = ReturnType<typeof createPublicService>;
