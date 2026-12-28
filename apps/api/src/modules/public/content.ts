import {
  TRANSLATABLE_FIELDS,
  type PublicDepartment,
  type PublicDepartmentDetail,
  type PublicEntry,
  type PublicEntryDetail,
  type PublicJubilee,
  type PublicMeta,
  type PublicMusician,
  type PublicPastor,
  type PublicPerson,
  type PublicPersonDetail,
  type PublicPersonGroup,
  type PublicPhoto,
  type PublicPlace,
  type PublicTimeline,
  type PublicTimelineWithEntries,
} from '@fjkm/contracts';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { AnyMySqlColumn } from 'drizzle-orm/mysql-core';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import {
  contentTranslations,
  departments,
  jubilees,
  media,
  musicians,
  pastors,
  personGroups,
  persons,
  places,
  timelineCategories,
  timelineEntries,
  timelineEntryPersons,
  timelines,
} from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { mediaDto } from '../media/dto.js';
import { compose, type ApprovedTranslation } from './compose.js';
import type { Resolved } from './locale.js';

type Entity = keyof typeof TRANSLATABLE_FIELDS;
type OwnerType = typeof media.$inferSelect.ownerType;

/** Réponse d'une lecture : les données, la `meta` et, pour un détail, la langue servie (`Content-Language`). */
export interface Read<T> {
  data: T;
  meta: PublicMeta;
  language?: string;
}


const listOfStrings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
const listOfObjects = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const keep = <T>(value: T | null | undefined): T | null => value ?? null;

export function createPublicContent({ db, config }: { db: Database; config: Config }) {
  const published = (table: { status: AnyMySqlColumn; deletedAt: AnyMySqlColumn }) => and(eq(table.status, 'published'), isNull(table.deletedAt));

  const composeOptions = (r: Resolved, requested: string, chain: readonly string[]) => ({
    requested,
    source: r.source.code,
    fallbackChain: chain,
    serveOutdated: config.translation.serveOutdated,
  });

  async function approved(type: Entity | 'timeline_category' | 'person_group', ids: string[], locales: string[]): Promise<Map<string, ApprovedTranslation[]>> {
    const byId = new Map<string, ApprovedTranslation[]>();
    if (ids.length === 0 || locales.length === 0) return byId;
    const rows = await db
      .select({ id: contentTranslations.entityId, locale: contentTranslations.locale, fields: contentTranslations.fields, outdated: contentTranslations.isOutdated })
      .from(contentTranslations)
      .where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.reviewStatus, 'approved'), inArray(contentTranslations.entityId, ids), inArray(contentTranslations.locale, locales)));
    for (const row of rows) {
      const list = byId.get(row.id) ?? [];
      list.push({ locale: row.locale, fields: (row.fields ?? {}) as Record<string, unknown>, outdated: row.outdated });
      byId.set(row.id, list);
    }
    return byId;
  }

  interface Composed<T> {
    value: T;
    locale: string;
    fallback: boolean;
    /** Langues non sources où cette fiche est servie en entier (rempli seulement avec `wide`). */
    available: string[];
  }

  /** Chaque fiche reçoit sa propre langue : une liste peut mêler traductions et replis. */
  async function localize<T extends { id: string }>(
    type: Entity | 'timeline_category' | 'person_group',
    rows: T[],
    r: Resolved,
    options: { wide?: boolean; chain?: readonly string[]; requested?: string } = {},
  ): Promise<Composed<T>[]> {
    const fields = TRANSLATABLE_FIELDS[type as Entity] as readonly string[];
    const chain = options.chain ?? r.chain;
    const requested = options.requested ?? r.language.code;
    const others = r.all.filter((language) => !language.isSource).map((language) => language.code);
    const wanted = options.wide ? others : chain.filter((code) => code !== r.source.code);
    const translations = await approved(type, rows.map((row) => row.id), wanted);
    return rows.map((row) => {
      const found = translations.get(row.id) ?? [];
      const result = compose(row as Record<string, unknown>, found, fields, composeOptions(r, requested, chain));
      const available = options.wide
        ? others.filter((code) => compose(row as Record<string, unknown>, found, fields, composeOptions(r, code, [code, r.source.code])).locale === code)
        : [];
      return { value: result.value as T, locale: result.locale, fallback: result.fallback, available };
    });
  }

  const listMeta = (r: Resolved, items: { locale: string }[]): PublicMeta => {
    const requested = r.language.code;
    const translated = items.some((item) => item.locale === requested);
    return {
      requestedLocale: requested,
      locale: translated ? requested : r.source.code,
      fallback: !translated && requested !== r.source.code,
      availableLocales: r.all.map((language) => language.code),
    };
  };
  const detailMeta = (r: Resolved, one: Composed<unknown>): PublicMeta => ({
    requestedLocale: r.language.code,
    locale: one.locale,
    fallback: one.fallback,
    availableLocales: [r.source.code, ...one.available],
  });

  async function photosOf(ownerType: OwnerType, owners: { id: string; locale: string }[], r: Resolved): Promise<Map<string, PublicPhoto[]>> {
    const byOwner = new Map<string, PublicPhoto[]>();
    if (owners.length === 0) return byOwner;
    const rows = await db
      .select()
      .from(media)
      .where(and(eq(media.ownerType, ownerType), inArray(media.ownerId, owners.map((owner) => owner.id))))
      .orderBy(asc(media.sortOrder), asc(media.id));
    const localeOf = new Map(owners.map((owner) => [owner.id, owner.locale]));
    const translated = await approved('media', rows.map((row) => row.id), [...new Set(owners.map((owner) => owner.locale))].filter((code) => code !== r.source.code));
    for (const row of rows) {
      const dto = mediaDto(config, row);
      const locale = localeOf.get(row.ownerId) ?? r.source.code;
      const extra = translated.get(row.id)?.find((item) => item.locale === locale && (config.translation.serveOutdated || !item.outdated))?.fields ?? {};
      const text = (field: 'alt' | 'caption', own: string | null) => (typeof extra[field] === 'string' && extra[field].trim() !== '' ? extra[field] : own);
      const list = byOwner.get(row.ownerId) ?? [];
      list.push({ url: dto.url, variants: dto.variants, width: dto.width, height: dto.height, alt: text('alt', dto.alt), caption: text('caption', dto.caption) });
      byOwner.set(row.ownerId, list);
    }
    return byOwner;
  }

  const personOf = (row: typeof persons.$inferSelect) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    roleLabel: keep(row.roleLabel),
    yearsLabel: keep(row.yearsLabel),
    note: keep(row.note),
  });
  const toPerson = (p: ReturnType<typeof personOf>, c: { locale: string; fallback: boolean }): PublicPerson => ({ slug: p.slug, name: p.name, roleLabel: p.roleLabel, yearsLabel: p.yearsLabel, note: p.note, locale: c.locale, fallback: c.fallback });

  async function persons_(r: Resolved): Promise<Read<PublicPersonGroup[]>> {
    const groups = await db.select().from(personGroups).orderBy(asc(personGroups.sortOrder), asc(personGroups.slug));
    const rows = await db.select().from(persons).where(published(persons)).orderBy(asc(persons.name), asc(persons.id));
    const people = await localize('person', rows.map(personOf), r);
    // Première photo de chaque fiche, pour que les listes montrent un visage plutôt qu'un repère.
    const faces = await photosOf('person', rows.map((row, index) => ({ id: row.id, locale: people[index]?.locale ?? r.source.code })), r);
    const titles = await localize('person_group', groups.map((group) => ({ id: group.id, slug: group.slug, title: group.title })), r);
    const out: PublicPersonGroup[] = [];
    for (const group of titles) {
      const members = rows.flatMap((row, index) => (row.groupId === group.value.id ? [people[index]] : []));
      const filled = members.filter((member): member is Composed<ReturnType<typeof personOf>> => member !== undefined);
      if (filled.length === 0) continue;
      out.push({ slug: group.value.slug, title: group.value.title, locale: group.locale, fallback: group.fallback, persons: filled.map((member) => ({ ...toPerson(member.value, member), photo: faces.get(member.value.id)?.[0] ?? null })) });
    }
    return { data: out, meta: listMeta(r, people) };
  }

  async function person(r: Resolved, slug: string): Promise<Read<PublicPersonDetail>> {
    const [row] = await db.select().from(persons).where(and(published(persons), eq(persons.slug, slug)));
    if (!row) throw new AppError('NOT_FOUND');
    const [one] = await localize('person', [personOf(row)], r, { wide: true });
    if (!one) throw new AppError('NOT_FOUND');
    const [group] = await db.select({ slug: personGroups.slug }).from(personGroups).where(eq(personGroups.id, row.groupId));
    const photos = (await photosOf('person', [{ id: row.id, locale: one.locale }], r)).get(row.id) ?? [];
    const linked = await db
      .select({ key: timelines.key, id: timelineEntries.id, label: timelineEntries.label })
      .from(timelineEntryPersons)
      .innerJoin(timelineEntries, eq(timelineEntries.id, timelineEntryPersons.entryId))
      .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId))
      .where(and(eq(timelineEntryPersons.personId, row.id), published(timelineEntries)))
      .orderBy(asc(timelineEntries.sortYear), asc(timelineEntries.id));
    const entries = linked.flatMap<PublicPersonDetail['entries'][number]>(({ key, id, label }) => (key === 'town-church' || key === 'building' ? [{ timeline: key, id, label }] : []));
    return { data: { ...toPerson(one.value, one), groupSlug: group?.slug ?? '', photos, entries }, meta: detailMeta(r, one), language: one.locale };
  }

  async function pastorList(r: Resolved): Promise<Read<PublicPastor[]>> {
    const rows = await db.select().from(pastors).where(published(pastors)).orderBy(desc(pastors.isCurrent), desc(pastors.startYear), asc(pastors.name));
    const photos = await photosOf('pastor', rows.map((row) => ({ id: row.id, locale: r.source.code })), r);
    const data = rows.map((row) => ({
      name: row.name,
      yearsLabel: keep(row.yearsLabel),
      startYear: keep(row.startYear),
      endYear: keep(row.endYear),
      isCurrent: row.isCurrent,
      photos: photos.get(row.id) ?? [],
    }));
    // Des noms propres : rien à traduire, donc jamais un repli.
    return { data, meta: { requestedLocale: r.language.code, locale: r.language.code, fallback: false, availableLocales: r.all.map((language) => language.code) } };
  }

  async function musicianList(r: Resolved): Promise<Read<PublicMusician[]>> {
    const rows = await db.select().from(musicians).where(published(musicians)).orderBy(asc(musicians.startYear), asc(musicians.name));
    const photos = await photosOf('musician', rows.map((row) => ({ id: row.id, locale: r.source.code })), r);
    const data = rows.map((row) => ({ name: row.name, yearsLabel: keep(row.yearsLabel), startYear: keep(row.startYear), photos: photos.get(row.id) ?? [] }));
    // Des noms propres : rien à traduire, donc jamais un repli.
    return { data, meta: { requestedLocale: r.language.code, locale: r.language.code, fallback: false, availableLocales: r.all.map((language) => language.code) } };
  }

  async function timelineBy(key: string) {
    const [row] = await db.select().from(timelines).where(eq(timelines.key, key));
    if (!row || (row.key !== 'town-church' && row.key !== 'building')) throw new AppError('NOT_FOUND');
    return { ...row, key: row.key };
  }

  async function timelineHeads(r: Resolved, rows: Awaited<ReturnType<typeof timelineBy>>[]) {
    const heads = await localize('timeline', rows.map((row) => ({ id: row.id, key: row.key, title: row.title, categoryLabel: row.categoryLabel })), r);
    const categories = await db.select().from(timelineCategories).where(inArray(timelineCategories.timelineId, rows.map((row) => row.id))).orderBy(asc(timelineCategories.sortOrder), asc(timelineCategories.slug));
    const out: PublicTimeline[] = [];
    for (const head of heads) {
      const own = categories.filter((category) => category.timelineId === head.value.id);
      const labels = await localize('timeline_category', own.map((category) => ({ id: category.id, slug: category.slug, label: category.label })), r, { chain: [head.locale, r.source.code], requested: head.locale });
      out.push({ key: head.value.key as PublicTimeline['key'], title: head.value.title, categoryLabel: head.value.categoryLabel, categories: labels.map((label) => ({ slug: label.value.slug, label: label.value.label })), locale: head.locale, fallback: head.fallback });
    }
    return out;
  }

  const timelineList = async (r: Resolved): Promise<Read<PublicTimeline[]>> => {
    const rows = await db.select().from(timelines).orderBy(asc(timelines.key));
    const data = await timelineHeads(r, rows.flatMap((row) => (row.key === 'town-church' || row.key === 'building' ? [{ ...row, key: row.key }] : [])));
    return { data, meta: listMeta(r, data) };
  };

  const entryRows = (timelineId: string) =>
    db
      .select({ entry: timelineEntries, categorySlug: timelineCategories.slug })
      .from(timelineEntries)
      .leftJoin(timelineCategories, eq(timelineCategories.id, timelineEntries.categoryId))
      .where(and(eq(timelineEntries.timelineId, timelineId), published(timelineEntries)))
      .orderBy(asc(timelineEntries.sortYear), asc(timelineEntries.id));

  async function entriesOf(r: Resolved, rows: Awaited<ReturnType<typeof entryRows>>, wide = false) {
    const sources = rows.map(({ entry, categorySlug }) => ({ id: entry.id, label: entry.label, text: entry.body, facts: listOfStrings(entry.facts), sortYear: keep(entry.sortYear), categorySlug: keep(categorySlug) }));
    const composed = await localize('timeline_entry', sources.map(({ text, ...rest }) => ({ ...rest, body: text })), r, { wide });
    const ids = rows.map(({ entry }) => entry.id);
    const links = ids.length === 0 ? [] : await db
      .select({ entryId: timelineEntryPersons.entryId, slug: persons.slug, name: persons.name })
      .from(timelineEntryPersons)
      .innerJoin(persons, eq(persons.id, timelineEntryPersons.personId))
      .where(and(inArray(timelineEntryPersons.entryId, ids), published(persons)))
      .orderBy(asc(timelineEntryPersons.sortOrder), asc(persons.name));
    return composed.map((one): Composed<PublicEntry> => {
      const { body, ...rest } = one.value as typeof one.value & { body: string };
      const { id, ...shown } = rest;
      return {
        value: { id, ...shown, text: body, persons: links.filter((link) => link.entryId === id).map((link) => ({ slug: link.slug, name: link.name })), locale: one.locale, fallback: one.fallback },
        locale: one.locale,
        fallback: one.fallback,
        available: one.available,
      };
    });
  }

  async function timeline(r: Resolved, key: string): Promise<Read<PublicTimelineWithEntries>> {
    const row = await timelineBy(key);
    const [head] = await timelineHeads(r, [row]);
    if (!head) throw new AppError('NOT_FOUND');
    const entries = await entriesOf(r, await entryRows(row.id));
    const items = entries.map((entry) => entry.value);
    return { data: { ...head, entries: items }, meta: listMeta(r, [head, ...items]) };
  }

  async function entry(r: Resolved, key: string, id: string): Promise<Read<PublicEntryDetail>> {
    const row = await timelineBy(key);
    const all = await entryRows(row.id);
    const index = all.findIndex((item) => item.entry.id === id);
    const found = all[index];
    if (!found) throw new AppError('NOT_FOUND');
    const [one] = await entriesOf(r, [found], true);
    if (!one) throw new AppError('NOT_FOUND');
    const around = (item: (typeof all)[number] | undefined) => (item ? { id: item.entry.id, label: item.entry.label } : null);
    const photos = (await photosOf('timeline_entry', [{ id, locale: one.locale }], r)).get(id) ?? [];
    return { data: { ...one.value, photos, previous: around(all[index - 1]), next: around(all[index + 1]) }, meta: detailMeta(r, one), language: one.locale };
  }

  const departmentOf = (row: typeof departments.$inferSelect) => ({
    id: row.id,
    slug: row.slug,
    code: row.code,
    name: keep(row.name),
    title: row.title,
    foundedYear: keep(row.foundedYear),
    foundedText: keep(row.foundedText),
    info: keep(row.info),
    blocks: listOfObjects<{ h: string }>(row.blocks),
  });
  // Les versets bibliques ne sont jamais traduits : ils restent hors du registre servi.
  const toDepartment = (d: ReturnType<typeof departmentOf>, c: { locale: string; fallback: boolean }): PublicDepartment => ({
    slug: d.slug,
    code: d.code,
    name: d.name,
    title: d.title,
    foundedYear: d.foundedYear,
    foundedText: d.foundedText,
    info: d.info,
    locale: c.locale,
    fallback: c.fallback,
  });

  const departmentList = async (r: Resolved): Promise<Read<PublicDepartment[]>> => {
    const rows = await db.select().from(departments).where(published(departments)).orderBy(asc(sql`${departments.foundedYear} is null`), asc(departments.foundedYear), asc(departments.code));
    const items = await localize('department', rows.map(departmentOf), r);
    return { data: items.map((item) => toDepartment(item.value, item)), meta: listMeta(r, items) };
  };

  async function department(r: Resolved, slug: string): Promise<Read<PublicDepartmentDetail>> {
    const [row] = await db.select().from(departments).where(and(published(departments), eq(departments.slug, slug)));
    if (!row) throw new AppError('NOT_FOUND');
    const [one] = await localize('department', [departmentOf(row)], r, { wide: true });
    if (!one) throw new AppError('NOT_FOUND');
    const photos = (await photosOf('department', [{ id: row.id, locale: one.locale }], r)).get(row.id) ?? [];
    const verses = listOfObjects<{ text: string; ref?: string }>(row.verses);
    return { data: { ...toDepartment(one.value, one), verses, blocks: one.value.blocks, photos }, meta: detailMeta(r, one), language: one.locale };
  }

  const jubileeList = async (r: Resolved): Promise<Read<PublicJubilee[]>> => {
    const rows = await db.select().from(jubilees).where(published(jubilees)).orderBy(asc(jubilees.n));
    const items = await localize('jubilee', rows.map((row) => ({ id: row.id, n: row.n, title: row.title, whenLabel: keep(row.whenLabel), leadText: keep(row.leadText), facts: listOfStrings(row.facts) })), r);
    const photos = await photosOf('jubilee', items.map((item) => ({ id: item.value.id, locale: item.locale })), r);
    const data = items.map(({ value: { id, ...rest }, locale, fallback }): PublicJubilee => ({ ...rest, photos: photos.get(id) ?? [], locale, fallback }));
    return { data, meta: listMeta(r, items) };
  };

  const placeOf = (row: typeof places.$inferSelect) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    address: keep(row.address),
    lat: Number(row.lat),
    lng: Number(row.lng),
    hours: keep(row.hours),
    notes: keep(row.notes),
    isMain: row.isMain,
    coordinatesConfirmed: row.coordinatesConfirmed,
  });
  const placeList = async (r: Resolved, main: boolean): Promise<Read<PublicPlace[]>> => {
    const rows = await db.select().from(places).where(and(published(places), main ? eq(places.isMain, true) : undefined)).orderBy(desc(places.isMain), asc(places.name));
    const items = await localize('place', rows.map(placeOf), r, { wide: main });
    const data = items.map(({ value: p, locale, fallback }): PublicPlace => ({ name: p.name, type: p.type, address: p.address, lat: p.lat, lng: p.lng, hours: p.hours, notes: p.notes, isMain: p.isMain, coordinatesConfirmed: p.coordinatesConfirmed, locale, fallback }));
    return { data, meta: listMeta(r, items) };
  };

  return {
    persons: persons_,
    person,
    pastors: pastorList,
    musicians: musicianList,
    timelines: timelineList,
    timeline,
    entry,
    departments: departmentList,
    department,
    jubilees: jubileeList,
    places: (r: Resolved) => placeList(r, false),
    mainPlace: async (r: Resolved): Promise<Read<PublicPlace>> => {
      const { data, meta } = await placeList(r, true);
      const [only] = data;
      if (!only) throw new AppError('NOT_FOUND');
      return { data: only, meta, language: only.locale };
    },
  };
}
export type PublicContent = ReturnType<typeof createPublicContent>;
