import { Suspense, useState } from 'react';
import { useInsightsGetYears } from '@/api/generated/insights/insights';
import { Pending } from '@/components/common/pending';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ReadingActivityChart } from './reading-activity';
import { YearlyTotalsChart } from './yearly-totals';
import { RecommenderTotalsChart } from './recommender-totals';
import { FormatTotalsChart } from './format-totals';

export function Insights() {
  const currentYear = new Date().getFullYear();
  const { data: years = [currentYear], isPending } = useInsightsGetYears(
    { current_year: currentYear },
    { query: { throwOnError: true } }
  );
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const year = years.includes(selectedYear) ? selectedYear : currentYear;

  return (
    <div className="space-y-10">
      <header className="flex items-center justify-between gap-4 pr-6">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Insights</h1>
        <Select
          disabled={isPending}
          value={year}
          onValueChange={(value) => setSelectedYear(value ?? currentYear)}
        >
          <SelectTrigger aria-label="Year" className="w-24 font-medium tabular-nums">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            {years.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>
      <Suspense fallback={<Pending />}>
        <YearlyTotalsChart key={year} year={year} />
        <ReadingActivityChart year={year} />
        <div className="grid gap-8 md:grid-cols-2 items-start">
          <RecommenderTotalsChart year={year} />
          <FormatTotalsChart year={year} />
        </div>
      </Suspense>
    </div>
  );
}
