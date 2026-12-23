import { useState } from 'react';

/**
 * Exécute une action en retenant son échec pour l'afficher. `settled` s'appelle ensuite, réussite ou non (par exemple pour
 * rafraîchir la liste) ; sans lui, l'appelant rafraîchit lui-même.
 */
export function useAttempt(settled?: () => void) {
  const [failure, setFailure] = useState<unknown>();
  async function attempt(work: () => Promise<unknown>) {
    setFailure(undefined);
    try {
      await work();
    } catch (error) {
      setFailure(error);
    } finally {
      settled?.();
    }
  }
  return { failure, setFailure, attempt };
}
