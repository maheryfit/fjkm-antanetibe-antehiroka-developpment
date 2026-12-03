import '@fjkm/design-tokens/tokens.css';
import './base.css';
import { loadMessages } from '@fjkm/i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { IntlProvider } from 'use-intl';
import { App } from './App';
import { DISPLAY_TIMEZONE, adminEnv } from './config/env';
import { pickLocale } from './i18n/locale';

const locale = pickLocale(navigator.languages, adminEnv().defaultLocale);
const { common, admin } = loadMessages(locale);
document.documentElement.lang = locale;
document.title = `${admin.title} · ${common.appName}`;

const root = document.getElementById('root');
if (!root) throw new Error('élément #root absent');

createRoot(root).render(
  <StrictMode>
    <IntlProvider locale={locale} messages={{ common, admin }} timeZone={DISPLAY_TIMEZONE}>
      <App />
    </IntlProvider>
  </StrictMode>,
);
