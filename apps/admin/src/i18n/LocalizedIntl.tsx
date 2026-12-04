import { loadMessages, type UiLocale } from '@fjkm/i18n';
import { useEffect, useMemo, type ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { useAuth } from '../auth/AuthProvider';
import { DISPLAY_TIMEZONE } from '../config/env';

/** La langue choisie dans le profil l'emporte sur celle du navigateur. */
export function LocalizedIntl({ fallback, children }: { fallback: UiLocale; children: ReactNode }) {
  const locale = useAuth().me?.user.uiLocale ?? fallback;
  const messages = useMemo(() => {
    const { common, admin } = loadMessages(locale);
    return { common, admin };
  }, [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${messages.admin.title} · ${messages.common.appName}`;
  }, [locale, messages]);

  return (
    <IntlProvider locale={locale} messages={messages} timeZone={DISPLAY_TIMEZONE}>
      {children}
    </IntlProvider>
  );
}
