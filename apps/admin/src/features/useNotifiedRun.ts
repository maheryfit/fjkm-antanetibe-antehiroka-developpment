import { useToast } from '@fjkm/ui';
import { useErrorText } from '../api/error-text';

/**
 * Lance une action et en annonce le résultat par une notification (succès : `done`, échec : le message de l'API) ; `settled`
 * s'appelle dans tous les cas (rafraîchir les listes concernées).
 */
export function useNotifiedRun(settled: () => void) {
  const toast = useToast();
  const errorText = useErrorText();
  return async function run(work: () => Promise<void>, done: string) {
    try {
      await work();
      toast({ text: done });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      settled();
    }
  };
}
