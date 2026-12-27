import { useInsightsGetTotalsSuspense } from '@/api/generated/insights/insights';
import {
  EvilHeatmapChart,
  type ChartConfig,
  type HeatmapDatum,
} from '@/components/evilcharts/charts/recharts-heatmap-chart';
import { Switch } from '@/components/ui/switch';
import { useState } from 'react';

function colorScale(color: string) {
  return [25, 50, 75, 100].map(
    (intensity) => `color-mix(in srgb, ${color} ${intensity}%, transparent)`
  );
}

const chartConfig = {
  pages: {
    label: 'Pages',
    colors: { light: colorScale('var(--category-1)') },
  },
  minutes: {
    label: 'Minutes',
    colors: { light: colorScale('var(--category-3)') },
  },
} satisfies ChartConfig;

export function ReadingActivityChart() {
  const year = new Date().getFullYear();
  const { data: allData } = useInsightsGetTotalsSuspense({ year: year });

  const [metric, setMetric] = useState<'pages' | 'minutes'>('pages');
  const chartData: HeatmapDatum[] = allData.days.map((day) => ({
    date: day.logged_on,
    value: day[metric],
  }));

  return (
    <section>
      <div className="flex w-full items-center justify-between">
        <h2 className="text-2xl font-semibold">Reading activity</h2>
        <div className="flex items-center gap-2 text-sm pr-6">
          <span>Pages</span>
          <Switch
            className="data-unchecked:bg-category-1 dark:data-unchecked:bg-category-1 data-checked:bg-category-3"
            aria-label={
              metric === 'pages' ? 'Show minutes instead of pages' : 'Show pages instead of minutes'
            }
            checked={metric === 'minutes'}
            onCheckedChange={(checked) => setMetric(checked ? 'minutes' : 'pages')}
          />
          <span>Minutes</span>
        </div>
      </div>
      <EvilHeatmapChart className="h-48" data={chartData} config={chartConfig} range={year}>
        <EvilHeatmapChart.Cell dataKey={metric} />
        <EvilHeatmapChart.MonthLabel />
        <EvilHeatmapChart.DayLabel />
        <EvilHeatmapChart.Tooltip />
        <EvilHeatmapChart.Legend />
      </EvilHeatmapChart>
    </section>
  );
}
