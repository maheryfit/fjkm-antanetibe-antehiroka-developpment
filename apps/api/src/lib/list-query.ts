import { MS_PER_DAY } from '@fjkm/contracts';
import { and, asc, desc, gte, lt, lte, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { dayStart } from './clock.js';
import { AppError } from './errors.js';

/** « Contient », sans casse ni accents (`LOCATE` suit la collation et ne connaît pas de caractère joker). */
export const contains = (column: AnyColumn, value: unknown): SQL | undefined =>
  typeof value === 'string' && value ? sql`locate(${value}, ${column}) > 0` : undefined;

/** Instant compris entre deux jours du fuseau d'affichage, bornes incluses. */
export function withinDays(column: AnyColumn, { from, to }: { from?: string | undefined; to?: string | undefined }, timeZone: string): SQL | undefined {
  const next = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + MS_PER_DAY).toISOString().slice(0, 10);
  return and(from ? gte(column, dayStart(from, timeZone)) : undefined, to ? lt(column, dayStart(next(to), timeZone)) : undefined);
}

/** Année comprise entre `filter[yearFrom]` et `filter[yearTo]`, bornes incluses. */
export function withinYears(column: AnyColumn, query: Record<string, unknown>): SQL | undefined {
  const from = query['filter[yearFrom]'];
  const to = query['filter[yearTo]'];
  return and(typeof from === 'number' ? gte(column, from) : undefined, typeof to === 'number' ? lte(column, to) : undefined);
}

/** `?sort=-updatedAt,name` limité aux champs autorisés par la ressource. */
export function sortBy(sort: string | undefined, allowed: Record<string, AnyColumn>, fallback: string): SQL[] {
  return (sort || fallback).split(',').map((part) => {
    const descending = part.startsWith('-');
    const name = descending ? part.slice(1) : part;
    const column = Object.hasOwn(allowed, name) ? allowed[name] : undefined;
    if (!column) throw new AppError('BAD_REQUEST', { detail: 'Unknown sort field.' });
    return descending ? desc(column) : asc(column);
  });
}
