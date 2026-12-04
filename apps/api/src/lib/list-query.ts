import { asc, desc, type AnyColumn, type SQL } from 'drizzle-orm';
import { AppError } from './errors.js';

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
