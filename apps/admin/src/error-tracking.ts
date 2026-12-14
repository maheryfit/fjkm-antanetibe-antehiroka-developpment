import type { parseAdminEnv } from './config/env';

/**
 * Suivi des erreurs et des performances du back office (BO-84). Les erreurs non rattrapées, rendu compris, sont
 * captées par le SDK ; sans DSN il n'est pas téléchargé. Les Web Vitals viennent de l'intégration de navigation.
 */
export function startErrorTracking({ sentry, appEnv, release }: ReturnType<typeof parseAdminEnv>): void {
  const { dsn, tracesSampleRate } = sentry;
  if (!dsn) return;
  void Promise.all([import('./sentry-sdk'), import('@fjkm/contracts/observability')]).then(([Sentry, { PRIVACY }]) =>
    Sentry.init({
      dsn,
      environment: appEnv,
      release,
      tracesSampleRate,
      integrations: tracesSampleRate > 0 ? [Sentry.browserTracingIntegration()] : [],
      ...PRIVACY,
    }),
  );
}
