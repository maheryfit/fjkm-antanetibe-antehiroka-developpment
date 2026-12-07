import { ACTIONS, canDo, MODULE_ACTIONS, MODULES, normalizeMatrix, type ActionId, type ModuleId, type PermissionMatrix, type RoleDto } from '@fjkm/contracts';
import { Button, ConfirmDialog, ResponsiveTable, Select, useToast, type Column } from '@fjkm/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';
import { RoleForm } from './RoleForm';
import { ROLES_KEY, useRoles } from './useRoles';

export function RolesPage() {
  const t = useTranslations('admin.roles');
  const form = useTranslations('admin.form');
  const modules = useTranslations('admin.modules');
  const actions = useTranslations('admin.actions');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const may = (action: ActionId) => canDo(me?.permissions, 'mpampiasa', action);
  const roles = useRoles();
  const [chosen, setChosen] = useState('');
  const [draft, setDraft] = useState<{ roleId: string; matrix: PermissionMatrix }>();
  const [naming, setNaming] = useState<'new' | 'rename'>();
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState<unknown>();

  const role = roles.data?.find((item) => item.id === chosen) ?? roles.data?.[0];
  const problem = failure ?? roles.error;
  const refresh = () => queries.invalidateQueries({ queryKey: ROLES_KEY });

  async function attempt(work: () => Promise<unknown>) {
    setFailure(undefined);
    try {
      await work();
    } catch (error) {
      setFailure(error);
    }
    await refresh();
  }

  function view(current: RoleDto, matrix: PermissionMatrix) {
    const editable = may('edit') && !current.isLocked;
    // L'API applique la même règle ; ici elle rend l'effet visible avant l'enregistrement.
    const toggle = (module: ModuleId, action: ActionId, checked: boolean) => {
      const next = { ...matrix[module], [action]: checked, ...(checked && action !== 'view' && { view: true }) };
      setDraft({ roleId: current.id, matrix: normalizeMatrix({ ...matrix, [module]: next } as Record<string, Record<string, boolean>>) });
    };
    const columns: Column<ModuleId>[] = [
      { key: 'module', header: t('module'), cell: (module) => modules(module) },
      ...ACTIONS.map((action) => ({
        key: action,
        header: actions(action),
        cell: (module: ModuleId) =>
          MODULE_ACTIONS[module].includes(action) ? (
            <input
              type="checkbox"
              className={styles.box}
              aria-label={t('cell', { module: modules(module), action: actions(action) })}
              checked={canDo(matrix, module, action)}
              disabled={!editable}
              onChange={(event) => toggle(module, action, event.target.checked)}
            />
          ) : (
            <span aria-hidden="true">—</span>
          ),
      })),
    ];
    return (
      <>
        <p className={styles.hint}>{t('members', { count: current.userCount })}</p>
        {current.isLocked && <p className={styles.hint}>{t('locked')}</p>}
        <ResponsiveTable caption={t('matrix')} columns={columns} rows={[...MODULES]} rowKey={(module) => module} />
        {editable && (
          <div className={styles.actions}>
            <Button
              disabled={draft?.roleId !== current.id}
              onClick={() =>
                void attempt(async () => {
                  await api.put(`/roles/${current.id}/permissions`, { permissions: matrix });
                  setDraft(undefined);
                  toast({ text: t('saved') });
                })
              }
            >
              {t('saveRights')}
            </Button>
            <Button variant="secondary" onClick={() => setNaming('rename')}>
              {t('rename')}
            </Button>
            {may('delete') && (
              <Button variant="ghost" onClick={() => setRemoving(true)}>
                {t('delete')}
              </Button>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className={styles.toolbar}>
        <Select
          label={t('choose')}
          value={role?.id ?? ''}
          onChange={(id) => {
            setChosen(id);
            setDraft(undefined);
            setFailure(undefined);
          }}
          options={(roles.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
        {may('create') && <Button onClick={() => setNaming('new')}>{t('add')}</Button>}
      </div>
      {problem !== null && problem !== undefined && (
        <div className={styles.alert} role="alert">
          <span>{errorText(problem)}</span>
        </div>
      )}
      {roles.isPending && <p role="status">{common('loading')}</p>}
      {role && view(role, draft?.roleId === role.id ? draft.matrix : role.permissions)}
      {naming && (
        <RoleForm
          role={naming === 'rename' ? role : undefined}
          roles={roles.data ?? []}
          onClose={() => setNaming(undefined)}
          onSaved={(saved) => {
            setChosen(saved.id);
            void refresh();
          }}
        />
      )}
      {removing && role && (
        <ConfirmDialog
          title={t('deleteTitle', { name: role.name })}
          text={t('deleteText')}
          confirmLabel={t('delete')}
          cancelLabel={form('cancel')}
          onCancel={() => setRemoving(false)}
          onConfirm={() => {
            setRemoving(false);
            void attempt(async () => {
              await api.del(`/roles/${role.id}`);
              setChosen('');
              toast({ text: t('deleted') });
            });
          }}
        />
      )}
    </>
  );
}
