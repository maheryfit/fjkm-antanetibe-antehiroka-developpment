import { canDo, type Me } from '@fjkm/contracts';
import { UI_LOCALES } from '@fjkm/i18n';
import { Button, Toaster } from '@fjkm/ui';
import { useRef, useState, type MouseEvent } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { SECTIONS } from './menu';
import styles from './shell.module.css';

/** Chaque langue se nomme elle-même. */
const nameOf = (locale: string) => new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;

export function Shell() {
  const t = useTranslations('admin');
  const errorText = useErrorText();
  const { me, api, updateMe, signOut } = useAuth();
  const main = useRef<HTMLElement>(null);
  const [failure, setFailure] = useState<unknown>();

  // Le routeur utilise le fragment : le lien d'évitement déplace le focus sans naviguer.
  const skip = (event: MouseEvent) => {
    event.preventDefault();
    main.current?.focus();
  };

  async function choose(uiLocale: string) {
    setFailure(undefined);
    try {
      updateMe((await api.patch<Me>('/auth/me/preferences', { uiLocale })).data);
    } catch (error) {
      setFailure(error);
    }
  }

  return (
    <>
      <a className={styles.skip} href="#main" onClick={skip}>
        {t('skip')}
      </a>
      <header className={styles.header}>
        <p className={styles.brand}>{t('title')}</p>
        <nav aria-label={t('nav.label')}>
          <ul className={styles.menu}>
            {SECTIONS.filter(({ permission }) => canDo(me?.permissions, permission.module, permission.action)).map((section) => (
              <li key={section.path}>
                <NavLink end className={styles.link ?? ''} to={section.path}>
                  {t(`nav.${section.label}`)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.account}>
          <span>{me?.user.name}</span>
          <select
            className={styles.select}
            aria-label={t('shell.language')}
            value={me?.user.uiLocale ?? document.documentElement.lang}
            onChange={(event) => void choose(event.target.value)}
          >
            {UI_LOCALES.map((locale) => (
              <option key={locale} value={locale} lang={locale}>
                {nameOf(locale)}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={() => void signOut()}>
            {t('shell.signOut')}
          </Button>
        </div>
      </header>
      <main id="main" ref={main} className={styles.main} tabIndex={-1}>
        {failure !== undefined && <p role="alert">{errorText(failure)}</p>}
        <Toaster closeLabel={t('form.close')}>
          <Outlet />
        </Toaster>
      </main>
    </>
  );
}
