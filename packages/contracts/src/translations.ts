// Ce fichier est aussi importé par la landing (`@fjkm/contracts/translations`) : aucune dépendance (ni `zod`) ici, les schémas
// de validation sont dans `translations-schemas.ts`.

/** Langues pour lesquelles des fichiers de messages d'interface sont livrés (liste fermée, AUTH §9.7). */
export const UI_LOCALES = ['mg', 'fr', 'en'] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

/** Forme BCP 47 acceptée (identique à la contrainte ck_lang_code). */
export const LOCALE_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/** Registre des champs traduisibles (DATABASE.md §3.3) : toute clé hors registre est refusée. */
export const TRANSLATABLE_FIELDS = {
  person: ['roleLabel', 'note'],
  person_group: ['title'],
  timeline: ['title', 'categoryLabel'],
  timeline_category: ['label'],
  timeline_entry: ['label', 'body', 'facts'],
  department: ['name', 'title', 'foundedText', 'info', 'blocks', 'verses'],
  jubilee: ['title', 'whenLabel', 'leadText', 'facts'],
  place: ['name', 'address', 'hours', 'notes'],
  media: ['alt', 'caption'],
} as const satisfies Record<string, readonly string[]>;
export type TranslatableEntity = keyof typeof TRANSLATABLE_FIELDS;

/** Champs jamais traduits automatiquement (versets bibliques). */
export const MACHINE_FORBIDDEN_FIELDS: Partial<Record<TranslatableEntity, readonly string[]>> = {
  department: ['verses'],
};

/**
 * Types de fiche traduisibles par le workflow. `media` (légendes des photos) en est absent pour l'instant : sa publication
 * dépend de la fiche qui porte la photo, la file de travail la traitera avec elle.
 */
export const TRANSLATION_ENTITY_TYPES = ['person', 'person_group', 'timeline', 'timeline_category', 'timeline_entry', 'department', 'jubilee', 'place'] as const;
export type TranslationEntityType = (typeof TRANSLATION_ENTITY_TYPES)[number];

/** États stockés ; « Manque » (pas de ligne) et « Périmé » (`isOutdated`) s'y ajoutent à l'affichage. */
export const TRANSLATION_REVIEW_STATUSES = ['draft', 'machine', 'approved'] as const;
export type TranslationReviewStatus = (typeof TRANSLATION_REVIEW_STATUSES)[number];
export const TRANSLATION_ORIGINS = ['human', 'machine', 'mixed'] as const;
export type TranslationOrigin = (typeof TRANSLATION_ORIGINS)[number];
export const TRANSLATION_QUEUE_STATUSES = ['missing', ...TRANSLATION_REVIEW_STATUSES] as const;

/** Taille d'un champ traduit (en JSON) : les champs structurés (faits, blocs) restent bornés. */
export const TRANSLATION_VALUE_MAX = 20_000;

/** Écarts relevés après la traduction automatique ; la proposition reste modifiable. */
export const TRANSLATION_WARNING_CODES = ['GLOSSARY_TERM_ALTERED', 'NUMBERS_CHANGED', 'LENGTH_EXCEEDED', 'EMPTY_RESULT'] as const;
export interface TranslationWarning {
  code: (typeof TRANSLATION_WARNING_CODES)[number];
  field: string;
  /** Terme du glossaire concerné (GLOSSARY_TERM_ALTERED). */
  term?: string;
}
export interface TranslationSuggestion {
  locale: string;
  fields: Record<string, unknown>;
  warnings: TranslationWarning[];
  /** Champs non proposés : versets (jamais traduits automatiquement) et champs sans texte à traduire. */
  skipped: string[];
  provider: { name: string };
  /** Présent avec `save: true` : la traduction enregistrée (état « Machine »). */
  entry?: TranslationEntry;
}
export interface TranslationProviderStatus {
  provider: string;
  enabled: boolean;
  dailyCharLimit: number;
  usedToday: number;
  /** Une traduction peut dépasser le texte source de ce facteur (1,25 = 25 %) ; 0 = aucune limite. */
  lengthTolerance: number;
}

/** Avancement du lot « suggérer les manquantes » ; il vit en mémoire de l'API et reflète le dernier lot lancé. */
export interface TranslationBatchStatus {
  running: boolean;
  locale: string | null;
  /** Fiches retenues pour ce lot. */
  total: number;
  /** Propositions enregistrées à l'état « Machine ». */
  done: number;
  /** Fiches sans texte à traduire, ou hors des droits de la personne : laissées telles quelles. */
  skipped: number;
  failed: number;
  /** Code d'erreur qui a arrêté le lot (fournisseur indisponible, plafond atteint…), ou `null`. */
  stoppedBecause: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface TranslationEntry {
  locale: string;
  reviewStatus: TranslationReviewStatus | 'missing';
  origin: TranslationOrigin | null;
  isOutdated: boolean;
  fields: Record<string, unknown>;
  mtWarnings: unknown[];
  approvedBy: string | null;
  approvedAt: string | null;
  updatedAt: string | null;
  version: number | null;
}
export interface TranslationDetail {
  entityType: TranslationEntityType;
  entityId: string;
  /** Texte source (malgache), seulement les champs du registre. */
  source: Record<string, unknown>;
  translations: TranslationEntry[];
}
export interface TranslationQueueRow {
  entityType: TranslationEntityType;
  entityId: string;
  /** Nom lisible de la fiche (texte source). */
  title: string;
  locale: string;
  reviewStatus: TranslationReviewStatus | 'missing';
  isOutdated: boolean;
  updatedAt: string | null;
}
