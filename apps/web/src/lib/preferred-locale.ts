const MAX_HEADER_LENGTH = 500;
const MAX_ENTRIES = 20;
const TAG = /^[A-Za-z]{1,8}(-[A-Za-z0-9]{1,8})*$/;

interface Input {
  cookie: string | undefined;
  acceptLanguage: string | undefined;
  /** Langues publiques disponibles, telles qu'écrites en base. */
  locales: readonly string[];
  source: string;
}

/** Cherche la langue du site qui correspond à une étiquette : code exact, sans tenir compte de la casse, puis langue de base (fr-CA ⇒ fr). */
function match(tag: string, locales: readonly string[]): string | undefined {
  const wanted = tag.toLowerCase();
  const exact = locales.find((code) => code.toLowerCase() === wanted);
  if (exact) return exact;
  const base = wanted.split('-')[0] ?? '';
  return locales.find((code) => code.toLowerCase() === base);
}

/** Accept-Language, par qualité décroissante ; tout ce qui est mal formé ou démesuré est ignoré. */
function ranked(header: string): string[] {
  return header
    .slice(0, MAX_HEADER_LENGTH)
    .split(',')
    .slice(0, MAX_ENTRIES)
    .flatMap((part, index) => {
      const [rawTag = '', ...params] = part.trim().split(';');
      const tag = rawTag.trim();
      if (!TAG.test(tag)) return [];
      const quality = params.map((p) => /^\s*q\s*=\s*([0-9]+(?:[.][0-9]{0,3})?)\s*$/i.exec(p)?.[1]).find((q) => q !== undefined);
      const weight = quality === undefined ? (params.some((p) => /^\s*q\s*=/i.test(p)) ? Number.NaN : 1) : Number(quality);
      return weight > 0 && weight <= 1 ? [{ tag, weight, index }] : [];
    })
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map((entry) => entry.tag);
}

/** Cookie (choix explicite) ⇒ Accept-Language ⇒ langue source. Une valeur inconnue n'est jamais reprise. */
export function pickLocale({ cookie, acceptLanguage, locales, source }: Input): string {
  const remembered = cookie === undefined ? undefined : locales.find((code) => code === cookie);
  if (remembered) return remembered;
  for (const tag of ranked(acceptLanguage ?? '')) {
    const found = match(tag, locales);
    if (found) return found;
  }
  return source;
}
