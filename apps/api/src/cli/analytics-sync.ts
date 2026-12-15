import { createLogger } from '../lib/logger.js';
import { connectRedis } from '../lib/redis.js';
import { createAnalyticsCache } from '../modules/analytics/cache.js';
import { syncAnalytics } from '../modules/analytics/sync.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  // Cette commande tourne dans son propre processus : elle vide elle-même le cache partagé (Redis) après avoir écrit.
  const cache = createAnalyticsCache({ config: deps.config, clock: deps.clock, logger: createLogger(deps.config), connect: connectRedis });
  const result = await syncAnalytics({ ...deps, onSynced: cache.invalidate }).finally(() => cache.close());
  if (result.status === 'failed') throw new Error(`Synchronisation GA4 en échec : ${result.error}`);
  if (result.status === 'not_configured') return 'Analytics : GA4 n’est pas configuré, rien à synchroniser.';
  if (result.status === 'busy') return 'Analytics : une synchronisation est déjà en cours.';
  return `Analytics : ${result.rows} ligne(s) synchronisée(s).`;
});
