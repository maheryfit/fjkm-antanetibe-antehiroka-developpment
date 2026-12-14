import '@fjkm/design-tokens/tokens.css';
import './fonts.css';
import './prototype.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { App } from './App';
import { createApi } from './api/client';
import { AuthProvider } from './auth/AuthProvider';
import { createSessionChannel } from './auth/session-channel';
import { adminEnv } from './config/env';
import { startErrorTracking } from './error-tracking';
import { LocalizedIntl } from './i18n/LocalizedIntl';
import { pickLocale } from './i18n/locale';

const env = adminEnv();
startErrorTracking(env);
const api = createApi({ basePath: env.apiBasePath, lockName: `${env.authChannelName}-refresh` });
const channel = createSessionChannel(env.authChannelName);
// Pas de nouvel essai automatique : le client HTTP gère déjà le rafraîchissement.
const queries = new QueryClient({ defaultOptions: { queries: { staleTime: env.queryStaleSeconds * 1000, retry: false } } });

const root = document.getElementById('root');
if (!root) throw new Error('élément #root absent');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <AuthProvider api={api} channel={channel} heartbeatSeconds={env.heartbeatSeconds}>
        <LocalizedIntl fallback={pickLocale(navigator.languages, env.defaultLocale)}>
          <HashRouter>
            <App />
          </HashRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
