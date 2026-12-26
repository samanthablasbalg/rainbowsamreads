import { ReadingActivityChart } from './reading-activity';
import { YearlyTotalsChart } from './yearly-totals';

export function Insights() {
  return (
    <div className="space-y-10">
      <YearlyTotalsChart />
      <ReadingActivityChart />
    </div>
  );
}
