import { ReadingActivityChart } from './reading-activity';
import { YearlyTotalsChart } from './yearly-totals';

export function Insights() {
  return (
    <div className="space-y-10">
      <h1 className="sr-only">Insights</h1>
      <YearlyTotalsChart />
      <ReadingActivityChart />
    </div>
  );
}
