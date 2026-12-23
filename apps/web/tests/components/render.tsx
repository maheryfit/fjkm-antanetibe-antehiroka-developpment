import { loadMessages, type UiLocale } from '@fjkm/i18n';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { stubEnv, testEnv } from '../helpers';

/** Rend un composant avec les vrais messages de la langue : aucun texte simulé. */
export function renderIn(locale: UiLocale, ui: ReactElement) {
  // Les pages lisent l'adresse du site (données structurées) : l'environnement de test est défini une seule fois, dans les helpers.
  stubEnv(testEnv('http://api.test'));
  const { common, landing } = loadMessages(locale);
  return render(
    <NextIntlClientProvider locale={locale} messages={{ common, landing }} timeZone="Indian/Antananarivo">
      {ui}
    </NextIntlClientProvider>,
  );
}
