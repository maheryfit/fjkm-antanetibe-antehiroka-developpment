import { Button, useToast } from '@fjkm/ui';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from './dashboard.module.css';

type Started = { status: 'started' | 'running' | 'not_configured' } | { status: 'fresh'; syncedAt: string };

/** Lance la synchronisation avec GA4 ; la page suit ensuite l'état jusqu'à la fin. */
/** `ready` : l'état est connu ; sans lui, on ne saurait pas reconnaître la fin du passage lancé. */
export function SyncButton({ syncing, ready, onStarted }: { syncing: boolean; ready: boolean; onStarted: () => void }) {
  const t = useTranslations('admin.dashboard');
  const errorText = useErrorText();
  const toast = useToast();
  const { api } = useAuth();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<unknown>();

  async function click() {
    setPending(true);
    setFailure(undefined);
    try {
      const { status } = (await api.post<Started>('/analytics/sync')).data;
      if (status === 'started') {
        toast({ text: t('syncStarted') });
        onStarted();
      } else if (status === 'running') {
        toast({ text: t('syncRunning') });
        onStarted();
      } else toast({ text: status === 'fresh' ? t('syncFresh') : t('syncNotConfigured') });
    } catch (error) {
      setFailure(error);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.sync}>
      <Button onClick={click} disabled={!ready || pending || syncing}>
        {syncing ? t('syncing') : t('sync')}
      </Button>
      {failure !== undefined && <p role="alert">{errorText(failure)}</p>}
    </div>
  );
}
