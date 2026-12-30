import { Button, Skeleton } from '@fjkm/ui';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../api/error-text';
import styles from './manage.module.css';

interface Props {
  /** L'échec à afficher, s'il y en a un. */
  error?: unknown;
  /** Chargement en cours. */
  pending: boolean;
  /** Relance la requête ; sans lui, l'alerte n'a pas de bouton « Réessayer ». */
  onRetry?: () => void;
}

/** Entête commun des listes : alerte d'erreur (avec « Réessayer ») et message de chargement. */
export function QueryStatus({ error, pending, onRetry }: Props) {
  const common = useTranslations('common');
  const errorText = useErrorText();
  return (
    <>
      {error !== null && error !== undefined && (
        <div className={styles.alert} role="alert">
          <span>{errorText(error)}</span>
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {common('error.retry')}
            </Button>
          )}
        </div>
      )}
      {pending && <Skeleton variant="table" label={common('loading')} />}
    </>
  );
}
