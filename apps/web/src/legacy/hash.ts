const ENTRY = /^#taona-([hb][0-9]{1,3})$/;
const DEPARTMENT = /^#sampana-([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Adresse correspondant à un ancien lien à ancre du prototype ; `undefined` pour toute autre ancre. */
export function legacyHashPath(hash: string, locale: string): string | undefined {
  const entry = ENTRY.exec(hash)?.[1];
  // L'identifiant de l'entrée dans la base n'est connu que du serveur : une route le cherche.
  if (entry) return `/api/legacy/${entry}?lang=${encodeURIComponent(locale)}`;
  const department = DEPARTMENT.exec(hash)?.[1];
  if (department) return `/${locale}/sampana/${department}`;
  if (hash === '#olona') return `/${locale}/olona`;
  if (hash === '#jobily-tantara') return `/${locale}/jobily`;
  return undefined;
}
