import type { Instrumentation } from 'next';
import { webEnv } from './config/env';

/** Refuse de démarrer avec une configuration invalide, puis branche le suivi des erreurs du serveur. */
export async function register(): Promise<void> {
  const { dsn } = webEnv().sentry;
  if (!dsn) return;
  const [Sentry, { PRIVACY }] = await Promise.all([import('@sentry/nextjs'), import('@fjkm/contracts/observability')]);
  Sentry.init({ dsn, ...PRIVACY });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!webEnv().sentry.dsn) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
