export interface ApprovedTranslation {
  locale: string;
  fields: Record<string, unknown>;
  outdated: boolean;
}

export interface ComposeOptions {
  requested: string;
  source: string;
  /** Langue demandée, ses replis, puis la langue source (en dernier). */
  fallbackChain: readonly string[];
  serveOutdated: boolean;
}

const filled = (value: unknown): boolean =>
  typeof value === 'string' ? value.trim() !== '' : Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;

/**
 * Compose une fiche dans une seule langue, tout ou rien : une traduction qui ne couvre pas chaque champ rempli
 * de la source est ignorée en entier, pour qu'une fiche ne mêle jamais deux langues.
 */
export function compose<T extends Record<string, unknown>>(
  source: T,
  translations: readonly ApprovedTranslation[],
  fields: readonly string[],
  options: ComposeOptions,
): { value: T; locale: string; fallback: boolean } {
  for (const locale of options.fallbackChain) {
    if (locale === options.source) break;
    const found = translations.find((item) => item.locale === locale && (options.serveOutdated || !item.outdated));
    if (!found) continue;
    if (!fields.every((field) => !filled(source[field]) || filled(found.fields[field]))) continue;
    const translated = Object.fromEntries(fields.filter((field) => filled(found.fields[field])).map((field) => [field, found.fields[field]]));
    return { value: { ...source, ...translated }, locale, fallback: locale !== options.requested };
  }
  return { value: source, locale: options.source, fallback: options.requested !== options.source };
}
