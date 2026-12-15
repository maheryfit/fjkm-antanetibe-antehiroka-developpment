import type { ActionId, MediaOwnerType, ModuleId, TranslationEntityType } from '@fjkm/contracts';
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
export interface ResourceDef extends ResourceExtras {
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
  /** Conditions propres à la ressource d'après la requête ; `undefined` : filtre non demandé. */
  filters?: (query: Input) => (SQL | undefined)[];
  /** Colonnes modifiables par l'API, dans l'ordre du journal. */
  fields: readonly string[];
  /** Identifiant d'URL fixé à la création, jamais modifié ensuite : les liens publics restent valables. */
  slug?: { column: string; from: (input: Input) => string };
  /** Champ désigné dans l'erreur `CONFLICT_UNIQUE`. */
  conflictField: string;
  /** `relations` : valeurs des liens chargés pour cette ligne, sous la clé de `relations.key`. */
  toDto: (row: Row, relations: Input) => Input;
  tags: readonly string[];
  /** Règles propres, dans la transaction d'écriture ; ce qu'elles rendent est ajouté au journal d'audit. */
  beforeSave?: (tx: Tx, input: Input, current: Row | undefined) => Promise<Input | undefined>;
  /** Idem, à la publication. */
  beforePublish?: (tx: Tx, current: Row) => Promise<Input | undefined>;
  /** Droit exigé quand le module n'a pas `create`/`delete` (toerana : ajouter ou retirer exige `edit`). */
  actions?: { create?: ActionId; delete?: ActionId };
}

/** Extensions facultatives d'une définition. */
export interface ResourceExtras {
  /** Type de propriétaire des photos de cette ressource. */
  ownerType?: MediaOwnerType;
  /** Type de traduction de la ressource : modifier la source marque ses traductions « périmées » dans la même transaction. */
  translation?: TranslationEntityType;
  /** Nom de colonne quand il diffère du champ de l'API (`text` ⇒ `body`). */
  columns?: Record<string, string>;
  /** Restriction appliquée à toute lecture et écriture (une frise parmi deux). */
  scope?: SQL;
  /** Colonnes posées à la création et jamais modifiées. */
  fixed?: Input;
  /** Colonnes calculées à partir des valeurs finales (`sortYear` d'après le libellé). */
  derived?: (values: Input) => Input;
  /** Liste de liens vers d'autres contenus, remplacée en bloc. */
  relations?: {
    key: string;
    load: (db: Pick<Database, 'select'>, ids: string[]) => Promise<Map<string, string[]>>;
    save: (tx: Tx, id: string, values: string[]) => Promise<void>;
  };
}
