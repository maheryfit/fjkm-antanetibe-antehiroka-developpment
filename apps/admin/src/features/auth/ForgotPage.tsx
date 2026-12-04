import { emailSchema } from '@fjkm/contracts';
import { Button, Field } from '@fjkm/ui';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { AuthPage } from './AuthPage';
import styles from './auth.module.css';

export function ForgotPage() {
  const t = useTranslations('admin.forgot');
  const login = useTranslations('admin.login');
  const errorText = useErrorText();
  const { api } = useAuth();
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState<string>();
  const [failure, setFailure] = useState<unknown>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    const problem = emailSchema.safeParse(address).success ? undefined : login('badEmail');
    setInvalid(problem);
    setFailure(undefined);
    if (problem) return;
    setBusy(true);
    try {
      await api.post('/auth/password/forgot', { email: address });
      setSent(true);
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title={t('title')} intro={t('intro')}>
      {failure !== undefined && (
        <p className={styles.alert} role="alert">
          {errorText(failure)}
        </p>
      )}
      {sent ? (
        <p className={styles.success} role="status">
          {t('sent')}
        </p>
      ) : (
        <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
          <Field label={login('email')} type="email" autoComplete="username" value={email} onChange={setEmail} {...(invalid && { error: invalid })} />
          <Button type="submit" loading={busy}>
            {t('submit')}
          </Button>
        </form>
      )}
      <Link className={styles.link} to="/login">
        {t('back')}
      </Link>
    </AuthPage>
  );
}
