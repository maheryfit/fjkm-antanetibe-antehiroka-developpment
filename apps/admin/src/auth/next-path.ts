/** Chemins connus de l'application : toute autre destination de `?next=` est ignorée (AUTH §4.6). */
const KNOWN_PATHS = new Set(['/', '/users', '/roles']);

export function safeNext(value: string | null): string {
  const path = value?.split(/[?#]/)[0] ?? '';
  return value && KNOWN_PATHS.has(path) ? value : '/';
}
