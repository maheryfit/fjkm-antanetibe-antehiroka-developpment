import { sql } from 'drizzle-orm';
import { customType, datetime, int, mysqlEnum } from 'drizzle-orm/mysql-core';

const fixed = (type: string, name: string) => customType<{ data: string }>({ dataType: () => type })(name);

/** ULID applicatif (DATABASE.md §1). */
export const ulid = (name: string) => fixed('char(26) character set ascii collate ascii_bin', name);
/** Empreinte hexadécimale (SHA-1, SHA-256). */
export const hash = (name: string, length: 40 | 64) => fixed(`char(${length}) character set ascii`, name);
/** Code de langue BCP 47. */
export const localeCode = (name: string) => fixed('varchar(12) character set ascii collate ascii_bin', name);
/** Texte sensible à la casse et aux accents (glossaire). */
export const caseSensitive = (name: string, length: number) =>
  fixed(`varchar(${length}) character set utf8mb4 collate utf8mb4_0900_as_cs`, name);

export const datetime3 = (name: string) => datetime(name, { mode: 'date', fsp: 3 });
export const createdAt = () => datetime3('created_at').notNull().default(sql`CURRENT_TIMESTAMP(3)`);
export const updatedAt = () =>
  datetime3('updated_at').notNull().default(sql`CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)`);
export const timestamps = () => ({ createdAt: createdAt(), updatedAt: updatedAt() });
export const version = () => int('version', { unsigned: true }).notNull().default(1);

/** Colonnes communes aux contenus éditables. */
export const contentColumns = () => ({
  status: mysqlEnum('status', ['draft', 'published']).notNull().default('draft'),
  publishedAt: datetime3('published_at'),
  version: version(),
  createdBy: ulid('created_by'),
  updatedBy: ulid('updated_by'),
  ...timestamps(),
  deletedAt: datetime3('deleted_at'),
});
