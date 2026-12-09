import type { Logger } from 'pino';
import type { Config } from '../config/env.js';

/** Prévient la landing que des pages publiques ont changé (étiquettes de cache). */
export interface Revalidator {
  revalidate(tags: string[]): Promise<void>;
}

/** Ne lève jamais : une panne de la landing ne doit pas faire échouer une publication. */
export function httpRevalidator(config: Config, logger: Logger): Revalidator {
  const { url, secret, timeoutMs } = config.revalidate;
  return {
    async revalidate(tags) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${secret}` },
          body: JSON.stringify({ tags }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) logger.warn({ status: response.status, tags }, 'revalidation refusée');
        await response.body?.cancel();
      } catch (error) {
        logger.warn({ err: error, tags }, 'revalidation en échec');
      }
    },
  };
}
