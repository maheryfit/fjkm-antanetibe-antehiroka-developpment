import { CONTENT_MODULES, MS_PER_SECOND, canDo, type TranslationBatchStatus, type TranslationProviderStatus } from '@fjkm/contracts';
import { Button, useToast } from '@fjkm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { adminEnv } from '../../config/env';
import styles from '../manage.module.css';

const BATCH_KEY = ['translations', 'batch'];

interface Props {
  locale: string;
  /** Type de fiche choisi dans les filtres de la file ; vide = tous les types. */
  entityType: string;
}

/** Lot « suggérer les manquantes » (BO-98) : lance la traduction automatique des fiches publiées sans traduction et suit son avancement. */
export function BatchPanel({ locale, entityType }: Props) {
  const t = useTranslations('admin.translations.batch');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();

  const provider = useQuery({
    queryKey: ['translations', 'provider'],
    queryFn: ({ signal }) => api.get<TranslationProviderStatus>('/translations/provider', { signal }),
  });
  const status = useQuery({
    queryKey: BATCH_KEY,
    queryFn: ({ signal }) => api.get<TranslationBatchStatus>('/translations/batch-suggest', { signal }),
    refetchInterval: (query) => (query.state.data?.data.running ? adminEnv().translation.batchPollSeconds * MS_PER_SECOND : false),
  });
  const start = useMutation({
    mutationFn: () => api.post<TranslationBatchStatus>('/translations/batch-suggest', { locale, ...(entityType && { entityType }) }),
    onSuccess: ({ data }) => {
      queries.setQueryData(BATCH_KEY, { data });
      toast({ text: data.total === 0 ? t('nothing') : t('started') });
    },
    onError: (error) => toast({ text: errorText(error) }),
  });

  const current = status.data?.data;
  const running = current?.running === true;
  // Quand un lot se termine, la file et la couverture montrent aussitôt les nouvelles propositions.
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !running) void queries.invalidateQueries({ queryKey: ['translations'] });
    was.current = running;
  }, [running, queries]);

  const mayTranslate = [...CONTENT_MODULES, 'toerana' as const].some((module) => canDo(me?.permissions, module, 'translate'));
  if (!mayTranslate) return null;

  const enabled = provider.data?.data.enabled === true;
  const shown = current && current.startedAt !== null && current.locale === locale ? current : undefined;
  return (
    <section className={styles.toolbar} aria-label={t('start')}>
      <Button variant="secondary" onClick={() => start.mutate()} disabled={!enabled || running} loading={start.isPending}>
        {t('start')}
      </Button>
      <p className={styles.hint}>{enabled ? t('hint') : t('disabled')}</p>
      <p role="status">
        {shown &&
          (shown.running ? t('running', { done: shown.done + shown.skipped + shown.failed, total: shown.total }) : t('finished', { done: shown.done, skipped: shown.skipped, failed: shown.failed, total: shown.total }))}
        {shown?.stoppedBecause && ` ${t('stopped', { reason: common(`errors.${shown.stoppedBecause}`, { seconds: 0 }) })}`}
      </p>
    </section>
  );
}
