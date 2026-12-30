import { QueryClient } from '@tanstack/react-query';
import {
  getInsightsGetTotalsQueryKey,
  getInsightsGetYearsQueryKey,
} from '@/api/generated/insights/insights';
import { buildYearlyTotals } from '@/test/data-generators';
import { invalidateYearlyInsights } from './invalidate-yearly-insights';

it('invalidates the year options and totals for every cached year after a reading change', async () => {
  const client = new QueryClient();
  const options = getInsightsGetYearsQueryKey({ current_year: 2026 });
  const past = getInsightsGetTotalsQueryKey({ year: 2023 });
  const current = getInsightsGetTotalsQueryKey({ year: 2026 });
  client.setQueryData(options, [2023, 2024, 2025, 2026]);
  client.setQueryData(past, buildYearlyTotals([{ books: 1 }]));
  client.setQueryData(current, buildYearlyTotals());

  await invalidateYearlyInsights(client);

  expect(client.getQueryState(options)?.isInvalidated).toBe(true);
  expect(client.getQueryState(past)?.isInvalidated).toBe(true);
  expect(client.getQueryState(current)?.isInvalidated).toBe(true);
});
