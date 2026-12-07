import { loadMessages, type UiLocale } from '@fjkm/i18n';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';

/** Rend un composant avec les vrais messages de la langue : aucun texte simulé. */
export function renderIn(locale: UiLocale, ui: ReactElement) {
  const { common, landing } = loadMessages(locale);
  return render(
    <NextIntlClientProvider locale={locale} messages={{ common, landing }} timeZone="Indian/Antananarivo">
      {ui}
    </NextIntlClientProvider>,
  );
}
