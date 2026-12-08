/** Scène d'un écran de chargement : jouée une fois par ouverture, réutilisée à la suivante. */
export interface LoadingScene {
  play(seconds: number, onProgress: (progress: number) => void): Promise<void>;
  stop?(): void;
  dispose(): void;
}
