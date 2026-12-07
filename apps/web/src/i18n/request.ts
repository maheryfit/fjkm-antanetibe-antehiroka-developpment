import { isUiLocale, loadMessages } from '@fjkm/i18n';
import { getRequestConfig } from 'next-intl/server';
import { DISPLAY_TIMEZONE } from '../config/display';
import { siteLocales } from '../lib/locales';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const { languages, source } = await siteLocales();
  const known = languages.some(({ code }) => code === requested);
  const locale = typeof requested === 'string' && known && isUiLocale(requested) ? requested : isUiLocale(source) ? source : routing.defaultLocale;
  const { common, landing } = loadMessages(locale);
  return { locale, timeZone: DISPLAY_TIMEZONE, messages: { common, landing } };
});
