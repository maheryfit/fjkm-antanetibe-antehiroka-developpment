import { loadMessages } from '@fjkm/i18n';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { DISPLAY_TIMEZONE } from '../config/display';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const { common, landing } = loadMessages(locale);
  return { locale, timeZone: DISPLAY_TIMEZONE, messages: { common, landing } };
});
