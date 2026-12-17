import { TRANSLATION_ENTITY_TYPES, TRANSLATION_QUEUE_STATUSES, type TranslationCoverageRow, type TranslationEntityType, type TranslationQueueRow } from '@fjkm/contracts';
import { Button, Checkbox, Field, ResponsiveTable, Select, type Column } from '@fjkm/ui';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { adminEnv } from '../../config/env';
import { DEFAULT_PAGE_SIZE } from '../../config/pagination';
import styles from '../manage.module.css';
import { Pagination } from '../Pagination';
import { BatchPanel } from './BatchPanel';
import { StateBadges } from './StateBadges';
import { TranslationEditor } from './TranslationEditor';

interface Open {
  entityType: TranslationEntityType;
  entityId: string;
  title: string;
}

/** File de travail des traductions (BO-95) : une ligne par fiche publiée, avec l'état dans la langue choisie. */
export function TranslationsPage() {
  const t = useTranslations('admin.translations');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { api } = useAuth();
  const [picked, setPicked] = useState('');
  const [filters, setFilters] = useState({ status: '', entityType: '', outdated: false, q: '', page: 1, pageSize: DEFAULT_PAGE_SIZE });
  const [open, setOpen] = useState<Open>();
  const change = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  const coverage = useQuery({
    queryKey: ['translations', 'coverage'],
    queryFn: ({ signal }) => api.get<TranslationCoverageRow[]>('/translations/coverage', { signal }),
  });
  const locales = useMemo(() => [...new Set((coverage.data?.data ?? []).map((row) => row.locale))], [coverage.data]);
  const locale = picked && locales.includes(picked) ? picked : (locales[0] ?? '');
  const totals = (coverage.data?.data ?? []).filter((row) => row.locale === locale).reduce((sum, row) => ({ approved: sum.approved + row.approved, total: sum.total + row.total }), { approved: 0, total: 0 });

  const query = new URLSearchParams({
    locale,
    ...(filters.status && { status: filters.status }),
    ...(filters.entityType && { entityType: filters.entityType }),
    ...(filters.outdated && { outdated: 'true' }),
    ...(filters.q && { q: filters.q }),
    page: String(filters.page),
    pageSize: String(filters.pageSize),
  }).toString();
  const queue = useQuery({
    queryKey: ['translations', 'queue', query],
    queryFn: ({ signal }) => api.get<TranslationQueueRow[]>(`/translations?${query}`, { signal }),
    enabled: locale !== '',
  });
  const meta = queue.data?.meta as { total: number; totalPages: number } | undefined;

  const columns: Column<TranslationQueueRow>[] = [
    { key: 'title', header: t('column.title'), cell: (row) => <strong>{row.title}</strong> },
    { key: 'type', header: t('column.type'), cell: (row) => t(`type.${row.entityType}`) },
    { key: 'state', header: t('column.state'), cell: (row) => <StateBadges status={row.reviewStatus} outdated={row.isOutdated} /> },
    {
      key: 'open',
      header: t('column.actions'),
      cell: (row) => (
        <Button variant="secondary" size="sm" onClick={() => setOpen({ entityType: row.entityType, entityId: row.entityId, title: row.title })}>
          {t('open')}
        </Button>
      ),
    },
  ];

  if (coverage.isPending) return <p role="status">{common('loading')}</p>;
  if (coverage.error) return <p role="alert">{errorText(coverage.error)}</p>;
  if (locale === '') return <p className={styles.hint}>{t('noLocale')}</p>;
  if (open) return <TranslationEditor key={`${open.entityType}-${open.entityId}-${locale}`} {...open} locale={locale} onClose={() => setOpen(undefined)} />;

  return (
    <>
      <div className={styles.toolbar} role="search">
        <Select label={t('locale')} value={locale} onChange={(next) => (setPicked(next), change({}))} options={locales.map((code) => ({ value: code, label: code }))} />
        <Select
          label={t('statusLabel')}
          value={filters.status}
          onChange={(status) => change({ status })}
          options={[{ value: '', label: t('all') }, ...TRANSLATION_QUEUE_STATUSES.map((status) => ({ value: status, label: t(`state.${status}`) }))]}
        />
        <Select
          label={t('typeLabel')}
          value={filters.entityType}
          onChange={(entityType) => change({ entityType })}
          options={[{ value: '', label: t('all') }, ...TRANSLATION_ENTITY_TYPES.map((type) => ({ value: type, label: t(`type.${type}`) }))]}
        />
        <Field label={t('search')} value={filters.q} onChange={(q) => change({ q })} />
        <Checkbox label={t('outdatedOnly')} checked={filters.outdated} onChange={(outdated) => change({ outdated })} />
      </div>
      <p className={styles.hint}>{t('coverage', totals)}</p>
      {adminEnv().translation.suggestEnabled && <BatchPanel locale={locale} entityType={filters.entityType} />}
      {queue.error && (
        <div className={styles.alert} role="alert">
          <span>{errorText(queue.error)}</span>
          <Button variant="secondary" size="sm" onClick={() => void queue.refetch()}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {queue.isPending && <p role="status">{common('loading')}</p>}
      {queue.data &&
        (queue.data.data.length === 0 ? (
          <p className={styles.hint}>{t('empty')}</p>
        ) : (
          <ResponsiveTable caption={t('queue')} columns={columns} rows={queue.data.data} rowKey={(row) => `${row.entityType}-${row.entityId}`} />
        ))}
      <Pagination
        page={filters.page}
        totalPages={meta?.totalPages ?? 1}
        total={meta?.total ?? 0}
        pageSize={filters.pageSize}
        onPage={(page) => setFilters({ ...filters, page })}
        onPageSize={(pageSize) => change({ pageSize })}
      />
    </>
  );
}
