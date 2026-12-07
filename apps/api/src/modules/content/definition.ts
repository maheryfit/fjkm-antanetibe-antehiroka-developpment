import type { ModuleId } from '@fjkm/contracts';
import type { SQL } from 'drizzle-orm';
import type { AnyMySqlColumn, MySqlTable } from 'drizzle-orm/mysql-core';
import type { z } from 'zod';
import type { Database } from '../../db/client.js';

/** Colonnes communes à tout contenu éditable (`contentColumns`). */
export type ContentTable = MySqlTable & {
  id: AnyMySqlColumn;
  status: AnyMySqlColumn;
  publishedAt: AnyMySqlColumn;
  version: AnyMySqlColumn;
  createdBy: AnyMySqlColumn;
  updatedBy: AnyMySqlColumn;
  createdAt: AnyMySqlColumn;
  updatedAt: AnyMySqlColumn;
  deletedAt: AnyMySqlColumn;
};

export interface Row {
  id: string;
  status: 'draft' | 'published';
  version: number;
  publishedAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  [column: string]: unknown;
}

export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
export type Input = Record<string, unknown>;

/** Une ressource de contenu : tout ce qui la distingue des autres, le reste est dans la fabrique. */
export interface ResourceDef {
  /** Nom de l'entité dans le journal d'audit. */
  name: string;
  path: string;
  module: ModuleId;
  table: ContentTable;
  createSchema: z.ZodType;
  patchSchema: z.ZodType;
  querySchema: z.ZodType;
  sortable: Record<string, AnyMySqlColumn>;
  defaultSort: string;
  search: AnyMySqlColumn[];
  filters?: (query: Input) => SQL[];
  /** Colonnes modifiables par l'API, dans l'ordre du journal. */
  fields: readonly string[];
  /** Identifiant d'URL fixé à la création, jamais modifié ensuite : les liens publics restent valables. */
  slug?: { column: string; from: (input: Input) => string };
  /** Champ désigné dans l'erreur `CONFLICT_UNIQUE`. */
  conflictField: string;
  toDto: (row: Row) => Input;
  tags: readonly string[];
  /** Règles propres, dans la transaction d'écriture. */
  beforeSave?: (tx: Tx, input: Input, current: Row | undefined) => Promise<void>;
}
