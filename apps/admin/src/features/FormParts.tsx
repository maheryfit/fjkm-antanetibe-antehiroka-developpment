import { Button, SheetActions } from '@fjkm/ui';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../api/error-text';
import styles from './manage.module.css';

/** Alerte d'un formulaire : l'échec, et « Recharger » quand un autre administrateur a modifié la fiche entre-temps. */
export function FormFailure({ failure, conflict, onReload }: { failure: unknown; conflict: boolean; onReload: () => void }) {
  const form = useTranslations('admin.form');
  const errorText = useErrorText();
  if (failure === undefined) return null;
  return (
    <div className={styles.alert} role="alert">
      <span>{errorText(failure)}</span>
      {conflict && (
        <Button variant="secondary" size="sm" onClick={onReload}>
          {form('reload')}
        </Button>
      )}
    </div>
  );
}

/** Bouton « Enregistrer » commun aux formulaires. */
export function SaveActions({ busy }: { busy: boolean }) {
  const form = useTranslations('admin.form');
  return (
    <SheetActions>
      <Button type="submit" loading={busy}>
        {form('save')}
      </Button>
    </SheetActions>
  );
}
