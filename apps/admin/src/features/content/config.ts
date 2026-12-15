import type { ActionId, ModuleId } from '@fjkm/contracts';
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

/** `year` : quatre chiffres (1500 à 2100) ; `blocks` : sections libres de la page d'un sampana (titre, paragraphe, informations, puces, suite). */
export type FieldKind = 'text' | 'textarea' | 'number' | 'year' | 'select' | 'people' | 'list' | 'verses' | 'blocks' | 'checkbox';
export interface FieldSpec {
  /** Nom du champ de l'API ; le libellé est `admin.content.field.<key>`. */
  key: string;
  kind: FieldKind;
  max?: number;
  maxItems?: number;
  required?: boolean;
  options?: OptionsSource;
  /** Valeurs fixes d'une liste ; le libellé est `admin.content.choice.<key>.<value>`. */
  choices?: readonly string[];
  /** Nombre à virgule, éventuellement négatif (coordonnées). */
  decimal?: boolean;
}

export interface ColumnSpec {
  key: string;
  sortKey?: string;
  cell?: (dto: Dto) => ReactNode;
}

/** Filtre d'une colonne de la liste. `label` : colonne (`admin.content.field.<label>`) ou borne d'années. */
export interface ColumnFilter {
  param: string;
  label: string;
  type?: 'text' | 'number' | 'year';
  /** Liste chargée : `key` d'une source des champs. */
  options?: string;
  /** Valeurs fixes ; le libellé est `admin.content.choice.<label>.<value>`. */
  choices?: readonly string[];
}

/** Tout ce qui distingue un écran de contenu des autres. */
export interface ResourceConfig {
  path: string;
  module: ModuleId;
  /** Droit exigé quand le module n'a pas `create`/`delete` (toerana : ajouter ou retirer exige `edit`). */
  actions?: { create?: ActionId; delete?: ActionId };
  nameOf: (dto: Dto) => string;
  defaultSort: string;
  columns: ColumnSpec[];
  filters?: ColumnFilter[];
  fields: FieldSpec[];
  /** Panneau au-dessus de la liste (titre et catégories d'une frise) ; `canEdit` : droit de modifier du module. */
  panel?: (canEdit: boolean) => ReactNode;
  /** Contenu au-dessus des champs, qui lit et modifie la saisie (carte d'un lieu). */
  preview?: (values: FormValues, set: (key: string, value: unknown) => void) => ReactNode;
  /** Contenu sous le formulaire d'une fiche existante (photos) ; `reload` relit la fiche. */
  extras?: (dto: Dto, canEdit: boolean, reload: () => void) => ReactNode;
}
