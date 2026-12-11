// Chargé par Next dans le navigateur avant l'application. Sans DSN, rien n'est téléchargé.
import { publicSentryDsn } from './config/sentry-client';

if (publicSentryDsn) {
  void Promise.all([import('./lib/sentry-browser'), import('@fjkm/contracts/observability')]).then(([Sentry, { PRIVACY }]) =>
    Sentry.init({ dsn: publicSentryDsn, ...PRIVACY }),
  );
}
