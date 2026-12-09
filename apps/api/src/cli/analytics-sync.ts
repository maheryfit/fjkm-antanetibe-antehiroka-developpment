import { syncAnalytics } from '../modules/analytics/sync.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const result = await syncAnalytics(deps);
  if (result.status === 'failed') throw new Error(`Synchronisation GA4 en échec : ${result.error}`);
  if (result.status === 'not_configured') return 'Analytics : GA4 n’est pas configuré, rien à synchroniser.';
  if (result.status === 'busy') return 'Analytics : une synchronisation est déjà en cours.';
  return `Analytics : ${result.rows} ligne(s) synchronisée(s).`;
});
