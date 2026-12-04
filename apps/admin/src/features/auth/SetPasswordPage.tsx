import { Button, Field } from '@fjkm/ui';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { AuthPage } from './AuthPage';
import styles from './auth.module.css';

const ENDPOINTS = { reset: '/auth/password/reset', invitation: '/auth/invitations/accept' } as const;
type FieldErrors = { fresh?: string | undefined; confirm?: string | undefined };

/** Réinitialisation et invitation : le jeton arrive dans le fragment et repart dans le corps. */
export function SetPasswordPage({ purpose }: { purpose: keyof typeof ENDPOINTS }) {
  const t = useTranslations('admin.password');
  const back = useTranslations('admin.forgot');
  const fields = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const { api } = useAuth();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [fresh, setFresh] = useState('');
  const [confirm, setConfirm] = useState('');
  const [invalid, setInvalid] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | undefined>(token ? undefined : t('badLink'));
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: FieldErrors = {
      fresh: fresh ? undefined : fields('required'),
      confirm: confirm === fresh ? undefined : t('mismatch'),
    };
    setInvalid(found);
    setFailure(undefined);
    if (found.fresh || found.confirm) return;
    setBusy(true);
    try {
      await api.post(ENDPOINTS[purpose], { token, password: fresh });
      setDone(true);
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.[0] : undefined;
      if (refused?.field === 'password') setInvalid({ fresh: fields(refused.code) });
      else setFailure(refused?.field === 'token' ? t('badLink') : errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title={purpose === 'reset' ? t('resetTitle') : t('inviteTitle')}>
      {failure && (
        <p className={styles.alert} role="alert">
          {failure}
        </p>
      )}
      {done ? (
        <p className={styles.success} role="status">
          {t('done')}
        </p>
      ) : (
        token && (
          <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
            <Field label={t('fresh')} type="password" autoComplete="new-password" value={fresh} onChange={setFresh} {...(invalid.fresh && { error: invalid.fresh })} />
            <Field label={t('confirm')} type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} {...(invalid.confirm && { error: invalid.confirm })} />
            <Button type="submit" loading={busy}>
              {t('submit')}
            </Button>
          </form>
        )
      )}
      <Link className={styles.link} to="/login">
        {back('back')}
      </Link>
    </AuthPage>
  );
}
