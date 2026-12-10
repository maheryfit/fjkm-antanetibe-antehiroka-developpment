import { emailSchema } from '@fjkm/contracts';
import { Button, Checkbox, Field } from '@fjkm/ui';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { safeNext } from '../../auth/next-path';
import { AuthPage } from './AuthPage';
import styles from './auth.module.css';

type FieldErrors = { email?: string | undefined; password?: string | undefined };

export function LoginPage() {
  const t = useTranslations('admin.login');
  const fields = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const { status, signIn } = useAuth();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [shown, setShown] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [invalid, setInvalid] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<unknown>();
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => {
      setWait(wait - 1);
      if (wait === 1) setFailure(undefined);
    }, 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (status === 'signedIn') return <Navigate replace to={safeNext(params.get('next'))} />;
  const reason = params.get('reason');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || wait > 0) return;
    const address = email.trim();
    const found: FieldErrors = {
      email: !address ? fields('required') : emailSchema.safeParse(address).success ? undefined : t('badEmail'),
      password: password ? undefined : fields('required'),
    };
    setInvalid(found);
    setFailure(undefined);
    if (found.email || found.password) {
      (found.email ? emailInput : passwordInput).current?.focus();
      return;
    }
    setBusy(true);
    try {
      await signIn({ email: address, password, remember });
    } catch (error) {
      setFailure(error);
      if (error instanceof ApiError && error.code === 'AUTH_ACCOUNT_LOCKED') setWait(error.retryAfterSeconds ?? 1);
      setPassword('');
      passwordInput.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  const watchCapsLock = (event: KeyboardEvent) => setCapsLock(event.getModifierState('CapsLock'));

  return (
    <AuthPage title={t('title')} intro={t('intro')}>
      {(reason === 'revoked' || reason === 'expired') && !failure && (
        <p className={styles.notice} role="status">
          {t(`notice.${reason === 'revoked' ? 'revoked' : 'expired'}`)}
        </p>
      )}
      {failure !== undefined && (
        <p className={styles.alert} role="alert">
          {errorText(failure, wait || undefined)}
        </p>
      )}
      <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
        <Field
          label={t('email')}
          type="email"
          autoComplete="username"
          inputRef={emailInput}
          value={email}
          onChange={setEmail}
          {...(invalid.email && { error: invalid.email })}
        />
        <div className="pw" onKeyDown={watchCapsLock} onKeyUp={watchCapsLock}>
          <Field
            label={t('password')}
            type={shown ? 'text' : 'password'}
            autoComplete="current-password"
            inputRef={passwordInput}
            value={password}
            onChange={setPassword}
            {...(invalid.password && { error: invalid.password })}
            {...(capsLock && { help: t('capsLock') })}
          />
          <button type="button" className="pw__t" aria-label={t('show')} aria-pressed={shown} onClick={() => setShown(!shown)}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10z" />
              <circle cx="10" cy="10" r="2.5" />
              {shown && <path d="M3 3l14 14" />}
            </svg>
          </button>
        </div>
        <div className="lg__row">
          <Checkbox label={t('remember')} checked={remember} onChange={setRemember} />
          <Link className={styles.link} to="/forgot">
            {t('forgot')}
          </Link>
        </div>
        <Button type="submit" loading={busy} disabled={wait > 0}>
          {t('submit')}
        </Button>
      </form>
    </AuthPage>
  );
}
