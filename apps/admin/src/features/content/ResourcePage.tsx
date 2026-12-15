import { canDo, type ActionId } from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, ResponsiveTable, Select, useToast, type Column } from '@fjkm/ui';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { DEFAULT_PAGE_SIZE } from '../../config/pagination';
import { ColumnFilters, filled, type FilterSpec, type FilterValues } from '../ColumnFilters';
import styles from '../manage.module.css';
import { Pagination } from '../Pagination';
import type { Dto, Option, ResourceConfig } from './config';
import { ResourceForm } from './ResourceForm';

const STATUS_ICONS = { draft: '✎', published: '✓' } as const;
const STATUS_BADGE = { draft: 'badge badge--draft', published: 'badge badge--ok' } as const;

/* Row actions of the prototype: icon buttons, named for screen readers and on hover. */
const ICONS = {
  edit: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4',
  publish: 'M12 19V6M6 12l6-6 6 6M5 3h14',
  unpublish: 'M12 5v13M6 12l6 6 6-6M5 21h14',
  delete: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
  restore: 'M4 9h10a6 6 0 0 1 0 12H9M4 9l4-4M4 9l4 4',
} as const;

function RowAction({ icon, label, onClick }: { icon: keyof typeof ICONS; label: string; onClick: () => void }) {
  return (
    <button type="button" className={icon === 'delete' ? 'ib ib--danger' : 'ib'} aria-label={label} title={label} onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[icon]} />
      </svg>
    </button>
  );
}

export function ResourcePage({ config }: { config: ResourceConfig }) {
  const t = useTranslations('admin.content');
  const form = useTranslations('admin.form');
  const bounds = useTranslations('admin.filters');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const may = (action: ActionId) =>
    canDo(me?.permissions, config.module, action === 'create' || action === 'delete' ? (config.actions?.[action] ?? action) : action);
  const [filters, setFilters] = useState({ q: '', status: '', sort: config.defaultSort, page: 1, pageSize: DEFAULT_PAGE_SIZE, trash: false, columns: {} as FilterValues });
  const [editing, setEditing] = useState<Dto | 'new'>();
  const [removing, setRemoving] = useState<Dto>();
  const [failure, setFailure] = useState<unknown>();
  const change = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  const sources = config.fields.flatMap((field) => (field.options ? [field.options] : []));
  const loaded = useQueries({ queries: sources.map((source) => ({ queryKey: ['options', source.key], queryFn: () => source.load(api), staleTime: Infinity })) });
  const options: Record<string, Option[]> = Object.fromEntries(sources.map((source, index) => [source.key, loaded[index]?.data ?? []]));

  const specs: FilterSpec[] = (config.filters ?? []).map(({ param, label, type, options: source, choices }) => {
    const text = label === 'yearFrom' || label === 'yearTo' ? bounds(label) : t(`field.${label}`);
    if (source) return { param, label: text, type: 'select', options: options[source] ?? [] };
    if (choices) return { param, label: text, type: 'select', options: choices.map((value) => ({ value, label: t(`choice.${label}.${value}`) })) };
    return { param, label: text, ...(type && { type }) };
  });
  const search = new URLSearchParams({
    ...filled(specs, filters.columns),
    page: String(filters.page),
    pageSize: String(filters.pageSize),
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
        <span className={STATUS_BADGE[dto.status]}>
          <span aria-hidden="true">{STATUS_ICONS[dto.status]}</span>
          <span>{t(`status.${dto.status}`)}</span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('actions.label'),
      cell: (dto) => (
        <div className="row-actions">
          {filters.trash ? (
            may('delete') && <RowAction icon="restore" label={t('actions.restore')} onClick={() => void post(dto, 'restore', t('restored'))} />
          ) : (
            <>
              {may('edit') && <RowAction icon="edit" label={t('actions.edit')} onClick={() => setEditing(dto)} />}
              {may('publish') && (
                <RowAction
                  icon={dto.status === 'published' ? 'unpublish' : 'publish'}
                  label={dto.status === 'published' ? t('actions.unpublish') : t('actions.publish')}
                  onClick={() => void post(dto, dto.status === 'published' ? 'unpublish' : 'publish', dto.status === 'published' ? t('unpublished') : t('published'))}
                />
              )}
              {may('delete') && <RowAction icon="delete" label={t('actions.delete')} onClick={() => setRemoving(dto)} />}
            </>
          )}
        </div>
      ),
    },
  ];

  const problem = failure ?? list.error;

  return (
    <>
      {config.panel?.(may('edit'))}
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
      {specs.length > 0 && (
        <ColumnFilters
          specs={specs}
          values={filters.columns}
          onChange={(param, value) => change({ columns: { ...filters.columns, [param]: value } })}
          onReset={() => change({ columns: {} })}
        />
      )}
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
      <Pagination
        page={filters.page}
        totalPages={totalPages}
        total={(list.data?.meta as { total: number } | undefined)?.total ?? 0}
        pageSize={filters.pageSize}
        onPage={(page) => setFilters({ ...filters, page })}
        onPageSize={(pageSize) => change({ pageSize })}
      />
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
