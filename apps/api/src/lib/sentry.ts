import { PRIVACY } from '@fjkm/contracts/observability';
import * as Sentry from '@sentry/node';
import type { Config } from '../config/env.js';

/** Réglages du SDK ; `undefined` sans DSN : il n'est pas initialisé et chaque capture ne fait rien. */
export function sentryOptions(config: Config): Sentry.NodeOptions | undefined {
  const { dsn, environment, release, tracesSampleRate } = config.sentry;
  if (!dsn) return undefined;
  return { dsn, environment, release, tracesSampleRate, ...PRIVACY };
}

export const captureFailure = (error: unknown, tags: Record<string, string>): void => {
  Sentry.captureException(error, { tags });
};
