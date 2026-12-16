import { Button, Card, Field, useToast } from '@fjkm/ui';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

type FieldErrors = { current?: string | undefined; fresh?: string | undefined; confirm?: string | undefined };

/** Profil de la personne connectée (BO-07) : son compte et le changement de son mot de passe. Ouvert à toute session, sans droit de module. */
export function ProfilePage() {
  const t = useTranslations('admin.profile');
  const fields = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const toast = useToast();
  const { api, me } = useAuth();
  const [current, setCurrent] = useState('');
  const [fresh, setFresh] = useState('');
  const [confirm, setConfirm] = useState('');
  const [invalid, setInvalid] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: FieldErrors = {
      current: current ? undefined : fields('required'),
      fresh: fresh ? undefined : fields('required'),
      confirm: confirm === fresh ? undefined : t('mismatch'),
    };
    setInvalid(found);
    setFailure(undefined);
    if (found.current || found.fresh || found.confirm) return;
    setBusy(true);
    try {
      await api.post('/auth/password/change', { currentPassword: current, newPassword: fresh });
      // Les mots de passe ne restent pas en mémoire de l'écran une fois la requête partie.
      setCurrent('');
      setFresh('');
      setConfirm('');
      toast({ text: t('changed') });
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.[0] : undefined;
      if (refused?.field === 'currentPassword') setInvalid({ current: t('wrongCurrent') });
      else if (refused?.field === 'password') setInvalid({ fresh: fields(refused.code) });
      else setFailure(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="ph">
        <h1>{t('title')}</h1>
      </header>
      <Card>
        <h2>{t('account')}</h2>
        <dl>
          <dt>{t('name')}</dt>
          <dd>{me?.user.name}</dd>
          <dt>{t('email')}</dt>
          <dd>{me?.user.email}</dd>
          <dt>{t('role')}</dt>
          <dd>{me?.user.role.name}</dd>
        </dl>
      </Card>
      <Card>
        <h2>{t('changeTitle')}</h2>
        <p className={styles.hint}>{t('hint')}</p>
        {failure && <p role="alert">{failure}</p>}
        <form noValidate onSubmit={(event) => void submit(event)}>
          <Field label={t('current')} type="password" autoComplete="current-password" value={current} onChange={setCurrent} {...(invalid.current && { error: invalid.current })} />
          <Field label={t('fresh')} type="password" autoComplete="new-password" value={fresh} onChange={setFresh} {...(invalid.fresh && { error: invalid.fresh })} />
          <Field label={t('confirm')} type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} {...(invalid.confirm && { error: invalid.confirm })} />
          <Button type="submit" loading={busy}>
            {t('submit')}
          </Button>
        </form>
      </Card>
    </>
  );
}
