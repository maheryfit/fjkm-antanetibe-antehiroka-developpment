/** Vrai pendant `next build` : l'API peut alors être arrêtée, et une page ne doit pas figer un état vide. */
export const isBuildPhase = (): boolean => process.env.NEXT_PHASE === 'phase-production-build';
