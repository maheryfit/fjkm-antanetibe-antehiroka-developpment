import { canDo, type ActionId } from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, ResponsiveTable, Select, useToast, type Column } from '@fjkm/ui';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';
import type { Dto, Option, ResourceConfig } from './config';
import { ResourceForm } from './ResourceForm';

const PAGE_SIZE = 20;
const STATUS_ICONS = { draft: '✎', published: '✓' } as const;

export function ResourcePage({ config }: { config: ResourceConfig }) {
  const t = useTranslations('admin.content');
  const form = useTranslations('admin.form');
  const pages = useTranslations('admin.pagination');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const may = (action: ActionId) => canDo(me?.permissions, config.module, action);
  const [filters, setFilters] = useState({ q: '', status: '', sort: config.defaultSort, page: 1, trash: false });
  const [editing, setEditing] = useState<Dto | 'new'>();
  const [removing, setRemoving] = useState<Dto>();
  const [failure, setFailure] = useState<unknown>();
  const change = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  const sources = config.fields.flatMap((field) => (field.options ? [field.options] : []));
  const loaded = useQueries({ queries: sources.map((source) => ({ queryKey: ['options', source.key], queryFn: () => source.load(api), staleTime: Infinity })) });
  const options: Record<string, Option[]> = Object.fromEntries(sources.map((source, index) => [source.key, loaded[index]?.data ?? []]));

  const search = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(PAGE_SIZE),
    sort: filters.sort,
    ...(filters.q && { q: filters.q }),
    ...(filters.status && { status: filters.status }),
    ...(filters.trash && { deleted: 'true' }),
  }).toString();
  const list = useQuery({
    queryKey: ['content', config.path, search],
    queryFn: ({ signal }) => api.get<Dto[]>(`${config.path}?${search}`, { signal }),
    placeholderData: keepPreviousData,
  });
  const totalPages = (list.data?.meta as { totalPages: number } | undefined)?.totalPages ?? 1;
  const refresh = () => void queries.invalidateQueries({ queryKey: ['content', config.path] });

  async function attempt(work: () => Promise<unknown>) {
    setFailure(undefined);
    try {
      await work();
    } catch (error) {
      setFailure(error);
    } finally {
      refresh();
    }
  }

  const post = (dto: Dto, action: 'restore' | 'publish' | 'unpublish', done: string) =>
    attempt(async () => {
      await api.post(`${config.path}/${dto.id}/${action}`);
      toast({ text: done });
    });

  async function remove(dto: Dto) {
    setRemoving(undefined);
    await attempt(async () => {
      await api.del(`${config.path}/${dto.id}`, { ifMatch: dto.version });
      toast({ text: t('deleted'), action: { label: t('undo'), run: () => void post(dto, 'restore', t('restored')) } });
    });
  }

  const columns: Column<Dto>[] = [
    ...config.columns.map((column) => ({
      key: column.key,
      header: t(`field.${column.key}`),
      ...(column.sortKey && { sortKey: column.sortKey }),
      cell: column.cell ?? ((dto: Dto) => String(dto[column.key] ?? '')),
    })),
    {
      key: 'status',
      header: t('status.label'),
      cell: (dto) => (
        <>
          <span aria-hidden="true">{STATUS_ICONS[dto.status]} </span>
          <span>{t(`status.${dto.status}`)}</span>
        </>
      ),
    },
    {
      key: 'actions',
      header: t('actions.label'),
      cell: (dto) => (
        <div className={styles.actions}>
          {filters.trash ? (
            may('delete') && (
              <Button variant="secondary" size="sm" onClick={() => void post(dto, 'restore', t('restored'))}>
                {t('actions.restore')}
              </Button>
            )
          ) : (
            <>
              {may('edit') && (
                <Button variant="secondary" size="sm" onClick={() => setEditing(dto)}>
                  {t('actions.edit')}
                </Button>
              )}
              {may('publish') && (
                <Button variant="ghost" size="sm" onClick={() => void post(dto, dto.status === 'published' ? 'unpublish' : 'publish', dto.status === 'published' ? t('unpublished') : t('published'))}>
                  {dto.status === 'published' ? t('actions.unpublish') : t('actions.publish')}
                </Button>
              )}
              {may('delete') && (
                <Button variant="ghost" size="sm" onClick={() => setRemoving(dto)}>
                  {t('actions.delete')}
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  const problem = failure ?? list.error;

  return (
    <>
      {may('delete') && (
        <div role="tablist" className={styles.actions}>
          {[false, true].map((trash) => (
            <Button key={String(trash)} role="tab" aria-selected={filters.trash === trash} variant={filters.trash === trash ? 'primary' : 'secondary'} size="sm" onClick={() => change({ trash })}>
              {trash ? t('tabs.trash') : t('tabs.list')}
            </Button>
          ))}
        </div>
      )}
      <div className={styles.toolbar} role="search">
        <Field label={t('search')} value={filters.q} onChange={(q) => change({ q })} />
        {!filters.trash && (
          <Select
            label={t('statusFilter')}
            value={filters.status}
            onChange={(status) => change({ status })}
            options={[{ value: '', label: t('allStatuses') }, { value: 'draft', label: t('status.draft') }, { value: 'published', label: t('status.published') }]}
          />
        )}
        {may('create') && !filters.trash && <Button onClick={() => setEditing('new')}>{t('add')}</Button>}
      </div>
      {problem !== null && problem !== undefined && (
        <div className={styles.alert} role="alert">
          <span>{errorText(problem)}</span>
          <Button variant="secondary" size="sm" onClick={() => void list.refetch()}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {list.isPending && <p role="status">{common('loading')}</p>}
      {list.data &&
        (list.data.data.length === 0 ? (
          <p className={styles.hint}>{filters.trash ? t('emptyTrash') : t('empty')}</p>
        ) : (
          <ResponsiveTable caption={t('search')} columns={columns} rows={list.data.data} rowKey={(dto) => dto.id} sort={filters.sort} onSort={(sort) => change({ sort })} />
        ))}
      <nav className={styles.pagination} aria-label={pages('label')}>
        <Button variant="secondary" size="sm" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>
          {pages('previous')}
        </Button>
        <span aria-current="page">{pages('page', { page: filters.page, total: Math.max(totalPages, 1) })}</span>
        <Button variant="secondary" size="sm" disabled={filters.page >= totalPages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>
          {pages('next')}
        </Button>
      </nav>
      {editing && <ResourceForm config={config} dto={editing === 'new' ? undefined : editing} options={options} canEdit={may('edit')} onClose={() => setEditing(undefined)} onChanged={refresh} />}
      {removing && (
        <ConfirmDialog
          title={t('deleteTitle', { name: config.nameOf(removing) })}
          text={t('deleteText')}
          confirmLabel={t('actions.delete')}
          cancelLabel={form('cancel')}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </>
  );
}
