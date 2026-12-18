import { formatMessage, isUiLocale, loadMessages, UI_LOCALES, type UiLocale } from '@fjkm/i18n';
import type { Config } from '../../config/env.js';

export type EmailKind = 'invite' | 'reset' | 'passwordChanged' | 'monitorAlert' | 'securityRefreshReuse' | 'securityFailureSpike' | 'securityIpFailures';

/** Langue du destinataire, sinon la langue par défaut. */
export function emailLocale(config: Config, uiLocale: string | null): UiLocale {
  const wanted = [uiLocale ?? '', config.i18n.defaultLocale].find(isUiLocale);
  return wanted ?? UI_LOCALES[0];
}

export function renderEmail(kind: EmailKind, locale: UiLocale, values: Record<string, string | number>) {
  const message = loadMessages(locale).common.email[kind];
  return {
    subject: formatMessage(locale, message.subject, values),
    text: formatMessage(locale, message.body, values),
  };
}

/** Lien du back office : le jeton reste dans le fragment, jamais envoyé au serveur. */
export const adminLink = (config: Config, page: 'reset' | 'invitation', token: string): string =>
  `${config.urls.admin.replace(/\/$/, '')}/#/${page}?token=${token}`;
