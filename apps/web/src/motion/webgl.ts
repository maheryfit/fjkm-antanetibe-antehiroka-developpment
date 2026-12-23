// Créer un contexte WebGL sur la page appelle le processus graphique et bloque le fil principal (plusieurs centaines de ms sur un
// téléphone modeste) : la réponse est donc calculée une seule fois, et seulement quand une scène va vraiment démarrer.
let known: boolean | undefined;

export function hasWebGL(): boolean {
  if (known !== undefined) return known;
  try {
    const canvas = document.createElement('canvas');
    known = Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    known = false;
  }
  return known;
}

/** Oublie la réponse mémorisée : les tests changent la disponibilité de WebGL d'un cas à l'autre. */
export function forgetWebGLProbe(): void {
  known = undefined;
}
