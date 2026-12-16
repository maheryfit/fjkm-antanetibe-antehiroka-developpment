import { CONNECTION_EVENTS, ERROR_LEVELS, LOG_RANGES, canDo, type AuditDto, type ConnectionLogDto, type ErrorLogDto } from '@fjkm/contracts';
import { Button, Field, ResponsiveTable, Select, useToast, type Column } from '@fjkm/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { adminEnv } from '../../config/env';
import { DEFAULT_PAGE_SIZE } from '../../config/pagination';
import { ChangeList } from '../content/ChangeList';
import { ColumnFilters, filled, type FilterSpec, type FilterValues } from '../ColumnFilters';
import styles from '../manage.module.css';
import { Pagination } from '../Pagination';

type Tab = 'connections' | 'errors' | 'audit';
const TABS: readonly Tab[] = ['connections', 'errors', 'audit'];
/** Signe et texte : jamais la couleur seule. */
const EVENT_BADGE: Record<ConnectionLogDto['event'], string> = {
  login: 'badge badge--ok',
  failed: 'badge badge--bad',
  logout: 'badge badge--flat',
  locked: 'badge badge--crit',
  refresh_reuse: 'badge badge--crit',
  password_reset: 'badge badge--warn',
  password_changed: 'badge badge--teal',
};
const LEVEL_BADGE: Record<ErrorLogDto['level'], string> = { warning: 'badge badge--warn', error: 'badge badge--bad', critical: 'badge badge--crit' };

/** Journaux de connexion et d'erreurs (BO-50 à BO-52). */
export function LogsPage() {
  const t = useTranslations('admin.logs');
  const history = useTranslations('admin.content.history');
  const bounds = useTranslations('admin.filters');
  const common = useTranslations('common');
  const format = useFormatter();
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const [tab, setTab] = useState<Tab>('connections');
  const [filters, setFilters] = useState({ range: '30', q: '', kind: '', page: 1, pageSize: DEFAULT_PAGE_SIZE, columns: {} as FilterValues });
  const change = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));
  const choose = (next: Tab) => {
    setTab(next);
    change({ kind: '', columns: {}, q: '' });
  };

  const column = (param: string, label: string): FilterSpec => ({ param, label });
  // L'audit se filtre par période et par entité seulement (voir `auditQuerySchema`) : pas de filtres par colonne.
  const specs: FilterSpec[] =
    tab === 'audit'
      ? []
      : [
          { param: 'from', label: bounds('from'), type: 'date' },
          { param: 'to', label: bounds('to'), type: 'date' },
          ...(tab === 'connections'
            ? [column('filter[account]', t('column.account')), column('filter[ip]', 'IP'), column('filter[device]', t('column.device'))]
            : [column('filter[path]', t('column.path')), column('filter[message]', t('column.message'))]),
          ...(tab === 'errors'
            ? [{ param: 'status', label: t('column.state'), type: 'select' as const, options: [{ value: 'open', label: t('isOpen') }, { value: 'resolved', label: t('isResolved') }] }]
            : []),
        ];
  /** Des dates choisies remplacent la période toute faite, et inversement. */
  const filterColumn = (param: string, value: string) =>
    change({ columns: { ...filters.columns, [param]: value }, ...((param === 'from' || param === 'to') && value && { range: '0' }) });

  // `kind` : l'évènement des connexions, le niveau des erreurs.
  // Pour l'audit, la zone de recherche porte sur le nom exact de l'entité (`persons`, `users`…).
  const shared = new URLSearchParams({
    range: filters.range,
    ...filled(specs, filters.columns),
    ...(filters.q && (tab === 'audit' ? { entity: filters.q } : { q: filters.q })),
    ...(filters.kind && tab !== 'audit' && { [tab === 'connections' ? 'event' : 'level']: filters.kind }),
  }).toString();
  const list = useQuery({
    queryKey: ['logs', tab, shared, filters.page, filters.pageSize],
    queryFn: ({ signal }) => api.get<(ConnectionLogDto | ErrorLogDto | AuditDto)[]>(`${tab === 'audit' ? '/audit' : `/logs/${tab}`}?${shared}&page=${filters.page}&pageSize=${filters.pageSize}`, { signal }),
    // Les lignes d'un onglet ne se lisent pas avec les colonnes de l'autre.
    placeholderData: (previous, query) => (query?.queryKey[1] === tab ? previous : undefined),
  });
  const totalPages = (list.data?.meta as { totalPages: number } | undefined)?.totalPages ?? 1;
  const date = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });

  async function resolve(row: ErrorLogDto, resolved: boolean) {
    try {
      await api.patch(`/logs/errors/${row.id}`, { resolved });
      toast({ text: resolved ? t('resolved') : t('reopened') });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      void queries.invalidateQueries({ queryKey: ['logs'] });
    }
  }

  const connectionColumns: Column<ConnectionLogDto>[] = [
    { key: 'ts', header: t('column.date'), cell: (row) => date(row.ts) },
    {
      key: 'who',
      header: t('column.account'),
      cell: (row) => (
        <>
          {row.userName && <strong>{row.userName} </strong>}
          <span>{row.email}</span>
        </>
      ),
    },
    { key: 'event', header: t('column.event'), cell: (row) => <span className={EVENT_BADGE[row.event]}>{t(`event.${row.event}`)}</span> },
    { key: 'ip', header: 'IP', cell: (row) => row.ip ?? '' },
    { key: 'agent', header: t('column.device'), cell: (row) => <span title={row.userAgent ?? ''}>{(row.userAgent ?? '').slice(0, 40)}</span> },
  ];
  const errorColumns: Column<ErrorLogDto>[] = [
    { key: 'last', header: t('column.lastSeen'), cell: (row) => date(row.lastSeenAt) },
    { key: 'level', header: t('column.level'), cell: (row) => <span className={LEVEL_BADGE[row.level]}>{t(`level.${row.level}`)}</span> },
    { key: 'where', header: t('column.path'), cell: (row) => `${row.source} ${row.code} ${row.path}` },
    {
      key: 'message',
      header: t('column.message'),
      cell: (row) => (
        <>
          <span>{row.message}</span>
          {row.stack && (
            <details>
              <summary>{t('stack')}</summary>
              <pre className={styles.stack}>{row.stack}</pre>
            </details>
          )}
        </>
      ),
    },
    { key: 'count', header: t('column.occurrences'), cell: (row) => row.occurrences },
    {
      key: 'state',
      header: t('column.state'),
      cell: (row) => (
        <>
          <span className={row.resolvedAt ? 'badge badge--ok' : 'badge badge--warn'}>{row.resolvedAt ? t('isResolved') : t('isOpen')}</span>
          {canDo(me?.permissions, 'logs', 'edit') && (
            <Button variant="ghost" size="sm" onClick={() => void resolve(row, !row.resolvedAt)}>
              {row.resolvedAt ? t('reopen') : t('resolve')}
            </Button>
          )}
        </>
      ),
    },
  ];

  const auditColumns: Column<AuditDto>[] = [
    { key: 'ts', header: t('column.date'), cell: (row) => date(row.ts) },
    { key: 'author', header: t('column.author'), cell: (row) => row.userName ?? history('system') },
    { key: 'action', header: t('column.action'), cell: (row) => (history.has(`action.${row.action}`) ? history(`action.${row.action}`) : row.action) },
    { key: 'entity', header: t('column.entity'), cell: (row) => (row.entityId ? `${row.entity} #${row.entityId}` : row.entity) },
    { key: 'changes', header: t('column.changes'), cell: (row) => <ChangeList changes={row.changes} /> },
  ];

  const kinds = tab === 'connections' ? CONNECTION_EVENTS : ERROR_LEVELS;
  return (
    <>
      <div role="tablist" className={styles.actions}>
        {TABS.map((key) => (
          <Button key={key} role="tab" aria-selected={tab === key} variant={tab === key ? 'primary' : 'secondary'} size="sm" onClick={() => choose(key)}>
            {t(key)}
          </Button>
        ))}
      </div>
      <div className={styles.toolbar} role="search">
        <Field label={tab === 'audit' ? t('entityFilter') : t('search')} value={filters.q} onChange={(q) => change({ q })} />
        {tab !== 'audit' && (
          <Select
            label={tab === 'connections' ? t('column.event') : t('column.level')}
            value={filters.kind}
            onChange={(kind) => change({ kind })}
            options={[{ value: '', label: t('all') }, ...kinds.map((kind) => ({ value: kind, label: t(`${tab === 'connections' ? 'event' : 'level'}.${kind}`) }))]}
          />
        )}
        <Select label={t('period')} value={filters.range} onChange={(range) => change({ range, columns: { ...filters.columns, from: '', to: '' } })} options={LOG_RANGES.map((range) => ({ value: range, label: t(`range.${range}`) }))} />
        {tab !== 'audit' && (
          <a className="btn" download href={`${adminEnv().apiBasePath}/logs/${tab}/export?${shared}`}>
            {t('export')}
          </a>
        )}
      </div>
      {tab !== 'audit' && <ColumnFilters specs={specs} values={filters.columns} onChange={filterColumn} onReset={() => change({ columns: {} })} />}
      {list.error && (
        <div className={styles.alert} role="alert">
          <span>{errorText(list.error)}</span>
          <Button variant="secondary" size="sm" onClick={() => void list.refetch()}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {list.isPending && <p role="status">{common('loading')}</p>}
      {list.data &&
        (list.data.data.length === 0 ? (
          <p className={styles.hint}>{t('empty')}</p>
        ) : tab === 'connections' ? (
          <ResponsiveTable caption={t('connections')} columns={connectionColumns} rows={list.data.data as ConnectionLogDto[]} rowKey={(row) => row.id} />
        ) : tab === 'audit' ? (
          <ResponsiveTable caption={t('audit')} columns={auditColumns} rows={list.data.data as AuditDto[]} rowKey={(row) => row.id} />
        ) : (
          <ResponsiveTable caption={t('errors')} columns={errorColumns} rows={list.data.data as ErrorLogDto[]} rowKey={(row) => row.id} />
        ))}
      <Pagination
        page={filters.page}
        totalPages={totalPages}
        total={(list.data?.meta as { total: number } | undefined)?.total ?? 0}
        pageSize={filters.pageSize}
        onPage={(page) => setFilters({ ...filters, page })}
        onPageSize={(pageSize) => change({ pageSize })}
      />
    </>
  );
}
