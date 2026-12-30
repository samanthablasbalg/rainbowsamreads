import type { QueryClient } from '@tanstack/react-query';
import {
  getInsightsGetTotalsQueryKey,
  getInsightsGetYearsQueryKey,
} from '@/api/generated/insights/insights';

export function invalidateYearlyInsights(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: getInsightsGetTotalsQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getInsightsGetYearsQueryKey() }),
  ]);
}
