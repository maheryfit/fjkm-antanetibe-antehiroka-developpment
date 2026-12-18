const DEFAULT_IDLE_TIMEOUT_MS = 3000;

/**
 * Délai maximal d'attente de l'inactivité du navigateur avant de charger les scènes 3D et les animations (LP-16) : elles ne
 * passent jamais avant le rendu, l'hydratation et la bannière de consentement. Lu par le navigateur : Next remplace
 * `process.env.NEXT_PUBLIC_…` à la construction (valeur validée par `config/env.ts`).
 */
export const sceneIdleTimeoutMs = Number(process.env.NEXT_PUBLIC_SCENE_IDLE_TIMEOUT_MS) || DEFAULT_IDLE_TIMEOUT_MS;
