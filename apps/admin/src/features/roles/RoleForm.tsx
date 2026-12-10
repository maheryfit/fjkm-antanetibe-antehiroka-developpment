import type { RoleDto } from '@fjkm/contracts';
import { Button, Field, Select, Sheet, SheetActions, useToast } from '@fjkm/ui';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

/** Sans `role` : création, éventuellement copiée ; avec `role` : renommage. */
export function RoleForm({ role, roles, onClose, onSaved }: { role?: RoleDto | undefined; roles: RoleDto[]; onClose: () => void; onSaved: (saved: RoleDto) => void }) {
  const t = useTranslations('admin.roles');
  const form = useTranslations('admin.form');
  const fields = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const toast = useToast();
  const { api } = useAuth();
  const [name, setName] = useState(role?.name ?? '');
  const [copyFrom, setCopyFrom] = useState('');
  const [invalid, setInvalid] = useState<string>();
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(undefined);
    setInvalid(name.trim() ? undefined : fields('required'));
    if (!name.trim()) return;
    setBusy(true);
    try {
      const { data } = role
        ? await api.patch<RoleDto>(`/roles/${role.id}`, { name })
        : await api.post<RoleDto>('/roles', { name, ...(copyFrom && { copyFromRoleId: copyFrom }) });
      toast({ text: role ? t('renamed') : t('created') });
      onSaved(data);
      onClose();
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.find((item) => item.field === 'name') : undefined;
      if (refused) setInvalid(fields(refused.code));
      else setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={role ? t('rename') : t('add')} closeLabel={form('close')} onClose={onClose}>
      {failure !== undefined && (
        <p className={styles.alert} role="alert">
          {errorText(failure)}
        </p>
      )}
      <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
        <Field label={t('name')} maxLength={80} value={name} onChange={setName} {...(invalid && { error: invalid })} />
        {!role && (
          <Select
            label={t('copyFrom')}
            value={copyFrom}
            onChange={setCopyFrom}
            options={[{ value: '', label: t('none') }, ...roles.map((item) => ({ value: item.id, label: item.name }))]}
          />
        )}
        <SheetActions>
          <Button type="submit" loading={busy}>
            {form('save')}
          </Button>
        </SheetActions>
      </form>
    </Sheet>
  );
}
