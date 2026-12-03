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
