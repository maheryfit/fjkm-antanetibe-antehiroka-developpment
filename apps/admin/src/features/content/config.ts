import type { ModuleId } from '@fjkm/contracts';
import type { ReactNode } from 'react';
import type { Api } from '../../api/client';

/** Fiche telle que l'API la renvoie : les champs communs, plus ceux de la ressource. */
export type Dto = { id: string; version: number; status: 'draft' | 'published'; deletedAt: string | null } & Record<string, unknown>;
export interface Option {
  value: string;
  label: string;
}
export type FormValues = Record<string, unknown>;

/** Liste d'options chargée une fois (groupes, catégories, personnes) ; `key` identifie la requête. */
export interface OptionsSource {
  key: string;
  load: (api: Api) => Promise<Option[]>;
}

export type FieldKind = 'text' | 'textarea' | 'number' | 'select' | 'people' | 'list' | 'verses' | 'checkbox';
export interface FieldSpec {
  /** Nom du champ de l'API ; le libellé est `admin.content.field.<key>`. */
  key: string;
  kind: FieldKind;
  max?: number;
  maxItems?: number;
  required?: boolean;
  options?: OptionsSource;
}

export interface ColumnSpec {
  key: string;
  sortKey?: string;
  cell?: (dto: Dto) => ReactNode;
}

/** Tout ce qui distingue un écran de contenu des autres. */
export interface ResourceConfig {
  path: string;
  module: ModuleId;
  nameOf: (dto: Dto) => string;
  defaultSort: string;
  columns: ColumnSpec[];
  fields: FieldSpec[];
  /** Contenu sous le formulaire d'une fiche existante (photos) ; `reload` relit la fiche. */
  extras?: (dto: Dto, canEdit: boolean, reload: () => void) => ReactNode;
}
