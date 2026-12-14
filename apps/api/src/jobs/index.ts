import { syncAnalytics } from '../modules/analytics/sync.js';
import type { PurgeDependencies } from '../modules/content/purge.js';
import type { Monitor } from '../modules/monitoring/runner.js';
import { purgeAll } from './purge.js';
import type { Job } from './scheduler.js';

/** Tâches de l'API : supervision, synchronisation GA4 et rétention. */
export function buildJobs({ monitor, onAnalyticsSynced, ...deps }: PurgeDependencies & { monitor: Monitor; onAnalyticsSynced?: () => Promise<void> }): Job[] {
  const { config } = deps;
  const jobs: Job[] = [];
  if (config.monitor.enabled) jobs.push({ name: 'monitor-run', every: config.monitor.intervalSeconds, run: () => monitor.runAll() });
  if (config.analytics.configured) {
    jobs.push({
      name: 'analytics-sync',
      every: 'day',
      run: async () => {
        const result = await syncAnalytics({ ...deps, onSynced: onAnalyticsSynced });
        if (result.status === 'failed') throw new Error(`GA4 : ${result.error}`);
        return result;
      },
    });
  }
  jobs.push({ name: 'purge', every: 'day', run: () => purgeAll(deps) });
  return jobs;
}
