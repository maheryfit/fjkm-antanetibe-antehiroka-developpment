/** Paragraphes d'un texte éditorial (une ligne vide ou un saut de ligne sépare deux paragraphes). */
export const paragraphs = (text: string): string[] =>
  text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
