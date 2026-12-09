/** Vrai pendant `next build` : l'API peut alors être arrêtée, et une page ne doit pas figer un état vide. */
export const isDevelopment = (): boolean => process.env.NODE_ENV === 'development';
export const isBuildPhase = (): boolean => process.env.NEXT_PHASE === 'phase-production-build';
