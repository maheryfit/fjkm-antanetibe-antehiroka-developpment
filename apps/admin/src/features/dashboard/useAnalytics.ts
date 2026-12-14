import { MS_PER_SECOND, type AnalyticsOverview, type ButtonClicks, type CountryShare, type HeatmapRow, type Month, type MonthlySeries, type PageEngagementRow, type SyncStatus, type TranslationCoverageRow } from '@fjkm/contracts';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../auth/AuthProvider';
import { adminEnv } from '../../config/env';

export const ANALYTICS_KEY = ['analytics'] as const;

/** Les chiffres viennent de MySQL et ne changent qu'à la synchronisation : on les garde une heure (VITE_ANALYTICS_STALE_SECONDS). */
function useRead<T>(parts: readonly unknown[], path: string, enabled = true) {
  const { api } = useAuth();
  return useQuery({
    queryKey: [...ANALYTICS_KEY, ...parts],
    enabled,
    staleTime: adminEnv().analytics.staleSeconds * MS_PER_SECOND,
    queryFn: async ({ signal }) => (await api.get<T>(path, { signal })).data,
  });
}

export const useOverview = (month: Month) => useRead<AnalyticsOverview>(['overview', month], `/analytics/overview?month=${month}`);
export const useCountries = (month: Month) => useRead<CountryShare[]>(['countries', month], `/analytics/countries?month=${month}`);
export const useHeatmap = (month: Month) => useRead<HeatmapRow[]>(['heatmap', month], `/analytics/pages-heatmap?month=${month}`);
export const usePageEngagement = (month: Month) => useRead<PageEngagementRow[]>(['page-time', month], `/analytics/pages-engagement?month=${month}`);
export const useButtons = (month: Month) => useRead<ButtonClicks[]>(['buttons', month], `/analytics/buttons?month=${month}`);
export const useMonthly = (years: number[]) => useRead<MonthlySeries>(['monthly', years.join(',')], `/analytics/monthly?years=${years.join(',')}`, years.length > 0);
export const useCoverage = (enabled: boolean) => useRead<TranslationCoverageRow[]>(['coverage'], '/translations/coverage', enabled);

/** L'état se relit toujours ; pendant une synchronisation, à intervalle régulier. */
export function useSyncStatus(polling: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: [...ANALYTICS_KEY, 'status'],
    staleTime: 0,
    refetchInterval: polling ? adminEnv().analytics.statusPollSeconds * MS_PER_SECOND : false,
    queryFn: async ({ signal }) => (await api.get<SyncStatus>('/analytics/status', { signal })).data,
  });
}
