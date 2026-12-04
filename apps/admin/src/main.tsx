import '@fjkm/design-tokens/tokens.css';
import './base.css';
import { loadMessages } from '@fjkm/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { IntlProvider } from 'use-intl';
import { App } from './App';
import { createApi } from './api/client';
import { AuthProvider } from './auth/AuthProvider';
import { createSessionChannel } from './auth/session-channel';
import { DISPLAY_TIMEZONE, adminEnv } from './config/env';
import { pickLocale } from './i18n/locale';

const env = adminEnv();
const api = createApi({ basePath: env.apiBasePath, lockName: `${env.authChannelName}-refresh` });
const channel = createSessionChannel(env.authChannelName);
// Pas de nouvel essai automatique : le client HTTP gère déjà le rafraîchissement.
const queries = new QueryClient({ defaultOptions: { queries: { staleTime: env.queryStaleSeconds * 1000, retry: false } } });
const locale = pickLocale(navigator.languages, env.defaultLocale);
const { common, admin } = loadMessages(locale);
document.documentElement.lang = locale;
document.title = `${admin.title} · ${common.appName}`;

const root = document.getElementById('root');
if (!root) throw new Error('élément #root absent');

createRoot(root).render(
  <StrictMode>
    <IntlProvider locale={locale} messages={{ common, admin }} timeZone={DISPLAY_TIMEZONE}>
      <QueryClientProvider client={queries}>
        <AuthProvider api={api} channel={channel} heartbeatSeconds={env.heartbeatSeconds}>
          <HashRouter>
            <App />
          </HashRouter>
        </AuthProvider>
      </QueryClientProvider>
    </IntlProvider>
  </StrictMode>,
);
