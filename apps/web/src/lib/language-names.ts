/** Nom d'une langue écrit dans la langue `inLocale` (`fr` en `fr` : « français »), sinon le nom de repli. */
export function languageName(code: string, inLocale: string, fallback: string, { capitalize = false } = {}): string {
  try {
    const name = new Intl.DisplayNames([inLocale], { type: 'language', fallback: 'none' }).of(code);
    if (!name) return fallback;
    return capitalize ? name.charAt(0).toLocaleUpperCase(inLocale) + name.slice(1) : name;
  } catch {
    return fallback;
  }
}
