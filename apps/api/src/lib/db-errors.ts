/** Doublon refusé par une contrainte d'unicité (Drizzle enveloppe l'erreur du pilote). */
export function isDuplicate(error: unknown): boolean {
  const found = error as { code?: string; cause?: { code?: string } } | undefined;
  return found?.code === 'ER_DUP_ENTRY' || found?.cause?.code === 'ER_DUP_ENTRY';
}
