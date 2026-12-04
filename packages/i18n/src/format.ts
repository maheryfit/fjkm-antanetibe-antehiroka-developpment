import { IntlMessageFormat } from 'intl-messageformat';

/** Message ICU rendu en texte brut (courriels). */
export const formatMessage = (locale: string, message: string, values: Record<string, string | number>): string =>
  String(new IntlMessageFormat(message, locale).format(values));
