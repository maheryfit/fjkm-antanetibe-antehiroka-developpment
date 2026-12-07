import { publicLanguageSchema, type PublicLanguage } from '@fjkm/contracts';
import { isUiLocale } from '@fjkm/i18n';
import { z } from 'zod';
import { webEnv } from '../config/env';
import { publicGetData } from './api';
import { LANDING_TAGS } from './tags';

export interface SiteLocales {
  /** Langues publiques dont les messages d'interface existent, dans l'ordre de la table. */
  languages: PublicLanguage[];
  source: string;
}

let cached: { at: number; value: SiteLocales } | undefined;
let inflight: Promise<SiteLocales> | undefined;

/** Pour le webhook (étiquette `languages`) et les tests. `keepStale` garde la dernière liste comme repli. */
export function resetLocalesCache({ keepStale = false }: { keepStale?: boolean } = {}): void {
  if (keepStale && cached) cached = { at: 0, value: cached.value };
  else cached = undefined;
  inflight = undefined;
}

const fallback = (): SiteLocales => {
  const code = webEnv().defaultLocale;
  return { languages: [{ code, nameNative: code, direction: 'ltr', isSource: true, fallbackCode: null }], source: code };
};

async function load(): Promise<SiteLocales> {
  const env = webEnv();
  try {
    const all = await publicGetData('/languages', z.array(publicLanguageSchema), { tags: [LANDING_TAGS.languages], revalidate: env.languagesRevalidateSeconds });
    // Une langue sans messages d'interface ne peut pas être affichée : elle reste hors du site.
    const languages = all.filter((language) => isUiLocale(language.code));
    const source = languages.find((language) => language.isSource)?.code;
    if (!source) throw new Error('no source language');
    return { languages, source };
  } catch {
    // API arrêtée (build, panne) : la dernière liste connue, sinon la langue par défaut seule.
    return cached?.value ?? fallback();
  }
}

/**
 * Liste des langues du site : une lecture de l'API gardée en mémoire (`LANGUAGES_REVALIDATE_SECONDS`).
 * Le proxy et les pages s'en servent à chaque requête ; la mémoire évite un appel réseau par requête.
 */
export async function siteLocales(): Promise<SiteLocales> {
  const ttl = webEnv().languagesRevalidateSeconds * 1000;
  if (cached && Date.now() - cached.at < ttl) return cached.value;
  inflight ??= load()
    .then((value) => {
      // Un repli (API arrêtée) n'est gardé que brièvement, pour réessayer vite.
      cached = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      inflight = undefined;
    });
  return inflight;
}
