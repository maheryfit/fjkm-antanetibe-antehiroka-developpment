import type { RoleDto, UserDto } from '@fjkm/contracts';
import { UI_LOCALES } from '@fjkm/i18n';
import { Button, ConfirmDialog, Field, Select, Sheet, SheetActions, useToast } from '@fjkm/ui';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

type Values = { name: string; email: string; roleId: string; status: string; uiLocale: string };
const valuesOf = (user: UserDto | undefined): Values => ({
  name: user?.name ?? '',
  email: user?.email ?? '',
  roleId: user?.role.id ?? '',
  status: user?.status ?? 'active',
  uiLocale: '',
});
const REQUIRED = ['name', 'email', 'roleId'] as const;

export function UserForm({ user, roles, onClose, onChanged }: { user?: UserDto | undefined; roles: RoleDto[]; onClose: () => void; onChanged: () => void }) {
  const t = useTranslations('admin.users');
  const form = useTranslations('admin.form');
  const fields = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const toast = useToast();
  const { api } = useAuth();
  // Version de départ : sert à n'envoyer que les différences et à détecter un conflit.
  const [base, setBase] = useState(user);
  const [values, setValues] = useState(() => valuesOf(user));
  const [invalid, setInvalid] = useState<Partial<Record<keyof Values, string>>>({});
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const initial = valuesOf(base);
  const changed = (Object.keys(values) as (keyof Values)[]).filter((key) => values[key] !== initial[key]);
  const set = (key: keyof Values) => (value: string) => setValues((current) => ({ ...current, [key]: value }));
  const errorOf = (key: keyof Values) => (invalid[key] ? { error: invalid[key] } : {});

  async function run(work: () => Promise<unknown>, done: string, close: boolean) {
    setBusy(true);
    setFailure(undefined);
    try {
      await work();
      toast({ text: done });
      onChanged();
      if (close) onClose();
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.filter((item) => item.field in values) : undefined;
      if (refused?.length) setInvalid(Object.fromEntries(refused.map((item) => [item.field, fields(item.code)])));
      else setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const missing = Object.fromEntries(REQUIRED.filter((key) => !values[key].trim()).map((key) => [key, fields('required')]));
    setInvalid(missing);
    if (Object.keys(missing).length > 0) return;
    const { name, email, roleId, uiLocale } = values;
    if (!base) {
      void run(() => api.post('/users', { name, email, roleId, ...(uiLocale && { uiLocale }) }), t('created'), true);
    } else if (changed.length === 0) {
      onClose();
    } else {
      const patch = Object.fromEntries(changed.map((key) => [key, values[key]]));
      void run(() => api.patch(`/users/${base.id}`, patch, { ifMatch: base.version }), t('saved'), true);
    }
  }

  async function reload() {
    if (!base) return;
    try {
      const { data } = await api.get<UserDto>(`/users/${base.id}`);
      setBase(data);
      setValues(valuesOf(data));
      setFailure(undefined);
      onChanged();
    } catch (error) {
      setFailure(error);
    }
  }

  const conflict = failure instanceof ApiError && failure.code === 'CONFLICT_VERSION';

  return (
    <>
      <Sheet title={base ? t('editTitle') : t('createTitle')} closeLabel={form('close')} onClose={() => (changed.length > 0 ? setDiscarding(true) : onClose())}>
        {failure !== undefined && (
          <div className={styles.alert} role="alert">
            <span>{errorText(failure)}</span>
            {conflict && (
              <Button variant="secondary" size="sm" onClick={() => void reload()}>
                {form('reload')}
              </Button>
            )}
          </div>
        )}
        <form className={styles.form} noValidate onSubmit={submit}>
          <Field label={t('name')} maxLength={80} value={values.name} onChange={set('name')} {...errorOf('name')} />
          <Field label={t('email')} type="email" autoComplete="off" value={values.email} onChange={set('email')} {...errorOf('email')} />
          <Select
            label={t('role')}
            value={values.roleId}
            onChange={set('roleId')}
            options={[{ value: '', label: t('chooseRole') }, ...roles.map((role) => ({ value: role.id, label: role.name }))]}
            {...errorOf('roleId')}
          />
          {base ? (
            <Select
              label={t('status')}
              value={values.status}
              onChange={set('status')}
              options={[
                { value: 'active', label: t('statusValues.active') },
                { value: 'disabled', label: t('statusValues.disabled') },
              ]}
            />
          ) : (
            <Select
              label={t('language')}
              value={values.uiLocale}
              onChange={set('uiLocale')}
              options={[
                { value: '', label: t('defaultLanguage') },
                ...UI_LOCALES.map((locale) => ({ value: locale, label: new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale })),
              ]}
            />
          )}
          <SheetActions>
            <Button type="submit" loading={busy}>
              {form('save')}
            </Button>
          </SheetActions>
        </form>
        {base && (
          <div className={styles.actions}>
            {base.invitationPending && (
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => api.post(`/users/${base.id}/invitation`), t('resent'), false)}>
                {t('resend')}
              </Button>
            )}
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => api.post(`/users/${base.id}/revoke-sessions`), t('signedOut'), false)}>
              {t('signOutAll')}
            </Button>
          </div>
        )}
      </Sheet>
      {discarding && (
        <ConfirmDialog
          title={form('discardTitle')}
          text={form('discardText')}
          confirmLabel={form('discard')}
          cancelLabel={form('cancel')}
          onConfirm={onClose}
          onCancel={() => setDiscarding(false)}
        />
      )}
    </>
  );
}
