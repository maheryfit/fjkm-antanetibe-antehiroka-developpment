import { cleanup, render, screen, within } from '@testing-library/react';
import { loadMessages } from '@fjkm/i18n';
import { IntlProvider } from 'use-intl';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';

afterEach(cleanup);

describe('App', () => {
  it.each(['mg', 'fr'] as const)('affiche un titre dans le repère principal (%s)', (locale) => {
    render(
      <IntlProvider locale={locale} messages={loadMessages(locale)} timeZone="Indian/Antananarivo">
        <App />
      </IntlProvider>,
    );
    const heading = within(screen.getByRole('main')).getByRole('heading', { level: 1 });
    expect(heading.textContent).toBe(loadMessages(locale).admin.title);
  });
});
