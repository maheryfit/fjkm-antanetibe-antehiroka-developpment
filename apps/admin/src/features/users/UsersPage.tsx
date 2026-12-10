import { canDo, type ActionId, type UserDto } from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, ResponsiveTable, Select, useToast, type Column } from '@fjkm/ui';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';
import { useRoles } from '../roles/useRoles';
import { UserForm } from './UserForm';

const PAGE_SIZES = [10, 25, 50, 100];
const STATUS_ICONS = { active: '✓', disabled: '⏸', pending: '✉' } as const;
const statusOf = (user: UserDto) => (user.status === 'disabled' ? 'disabled' : user.invitationPending ? 'pending' : 'active');

export function UsersPage() {
  const t = useTranslations('admin.users');
  const form = useTranslations('admin.form');
  const pages = useTranslations('admin.pagination');
  const common = useTranslations('common');
  const format = useFormatter();
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const may = (action: ActionId) => canDo(me?.permissions, 'mpampiasa', action);
  const [filters, setFilters] = useState({ q: '', role: '', status: '', sort: 'name', page: 1, pageSize: 25 });
  const [editing, setEditing] = useState<UserDto | 'new'>();
  const [removing, setRemoving] = useState<UserDto>();
  const [failure, setFailure] = useState<unknown>();
  const roles = useRoles();
  const change = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  const search = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(filters.pageSize),
    sort: filters.sort,
    ...(filters.q && { q: filters.q }),
    ...(filters.role && { 'filter[role]': filters.role }),
    ...(filters.status && { status: filters.status }),
  }).toString();
  const users = useQuery({
    queryKey: ['users', search],
    queryFn: ({ signal }) => api.get<UserDto[]>(`/users?${search}`, { signal }),
    placeholderData: keepPreviousData,
  });
  const totalPages = (users.data?.meta as { totalPages: number } | undefined)?.totalPages ?? 1;
  const refresh = () => void queries.invalidateQueries({ queryKey: ['users'] });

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

  async function remove(user: UserDto) {
    setRemoving(undefined);
    await attempt(async () => {
      await api.del(`/users/${user.id}`, { ifMatch: user.version });
      const restore = () =>
        void attempt(async () => {
          await api.post(`/users/${user.id}/restore`);
          toast({ text: t('restored') });
        });
      toast({ text: t('deleted'), action: { label: t('undo'), run: restore } });
    });
  }

  const columns: Column<UserDto>[] = [
    { key: 'name', header: t('name'), sortKey: 'name', cell: (user) => user.name },
    { key: 'email', header: t('email'), sortKey: 'email', cell: (user) => user.email },
    { key: 'role', header: t('role'), cell: (user) => user.role.name },
    {
      key: 'status',
      header: t('status'),
      sortKey: 'status',
      cell: (user) => (
        <span className="badge">
          <span aria-hidden="true">{STATUS_ICONS[statusOf(user)]}</span>
          <span>{t(`statusValues.${statusOf(user)}`)}</span>
        </span>
      ),
    },
    {
      key: 'lastLogin',
      header: t('lastLogin'),
      sortKey: 'lastLoginAt',
      cell: (user) => (user.lastLoginAt ? format.dateTime(new Date(user.lastLoginAt), { dateStyle: 'medium', timeStyle: 'short' }) : t('never')),
    },
    {
      key: 'actions',
      header: t('actions'),
      cell: (user) => (
        <div className={styles.actions}>
          {may('edit') && (
            <Button variant="secondary" size="sm" onClick={() => setEditing(user)}>
              {t('edit')}
            </Button>
          )}
          {may('delete') && user.id !== me?.user.id && (
            <Button variant="ghost" size="sm" onClick={() => setRemoving(user)}>
              {t('delete')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const problem = failure ?? users.error;

  return (
    <>
      <div className={styles.toolbar} role="search">
        <Field label={t('search')} value={filters.q} onChange={(q) => change({ q })} />
        <Select
          label={t('role')}
          value={filters.role}
          onChange={(role) => change({ role })}
          options={[{ value: '', label: t('allRoles') }, ...(roles.data ?? []).map((role) => ({ value: role.id, label: role.name }))]}
        />
        <Select
          label={t('status')}
          value={filters.status}
          onChange={(status) => change({ status })}
          options={[
            { value: '', label: t('allStatuses') },
            { value: 'active', label: t('statusValues.active') },
            { value: 'disabled', label: t('statusValues.disabled') },
          ]}
        />
        {may('create') && <Button onClick={() => setEditing('new')}>{t('add')}</Button>}
      </div>
      {problem !== null && problem !== undefined && (
        <div className={styles.alert} role="alert">
          <span>{errorText(problem)}</span>
          <Button variant="secondary" size="sm" onClick={() => void users.refetch()}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {users.isPending && <p role="status">{common('loading')}</p>}
      {users.data &&
        (users.data.data.length === 0 ? (
          <p className={styles.hint}>{t('empty')}</p>
        ) : (
          <ResponsiveTable caption={t('search')} columns={columns} rows={users.data.data} rowKey={(user) => user.id} sort={filters.sort} onSort={(sort) => change({ sort })} />
        ))}
      <nav className={styles.pagination} aria-label={pages('label')}>
        <Button variant="secondary" size="sm" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>
          {pages('previous')}
        </Button>
        <span aria-current="page">{pages('page', { page: filters.page, total: Math.max(totalPages, 1) })}</span>
        <Button variant="secondary" size="sm" disabled={filters.page >= totalPages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>
          {pages('next')}
        </Button>
        <Select
          label={pages('size')}
          value={String(filters.pageSize)}
          onChange={(size) => change({ pageSize: Number(size) })}
          options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))}
        />
      </nav>
      {editing && (
        <UserForm user={editing === 'new' ? undefined : editing} roles={roles.data ?? []} onClose={() => setEditing(undefined)} onChanged={refresh} />
      )}
      {removing && (
        <ConfirmDialog
          title={t('deleteTitle', { name: removing.name })}
          text={t('deleteText')}
          confirmLabel={t('delete')}
          cancelLabel={form('cancel')}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </>
  );
}
