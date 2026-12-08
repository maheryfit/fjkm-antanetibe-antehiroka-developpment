/** Nom d'une langue écrit dans la langue `inLocale` (`fr` en `fr` : « français »), sinon le nom de repli. Côté serveur. */
export function languageName(code: string, inLocale: string, fallback: string): string {
  try {
    const name = new Intl.DisplayNames([inLocale], { type: 'language', fallback: 'none' }).of(code);
    return name ?? fallback;
  } catch {
    return fallback;
  }
}
