import { useInsightsGetTotalsSuspense } from '@/api/generated/insights/insights';
import {
  EvilHeatmapChart,
  type ChartConfig,
  type HeatmapDatum,
} from '@/components/evilcharts/charts/recharts-heatmap-chart';

const chartConfig = {
  contributions: {
    label: 'Contributions',
    colors: {
      light: ['#9be9a8', '#40c463', '#30a14e', '#216e39'],
      dark: ['#0e4429', '#006d32', '#26a641', '#39d353'],
    },
  },
} satisfies ChartConfig;

export function ReadingActivityChart() {
  const year = new Date().getFullYear();
  const { data: allData } = useInsightsGetTotalsSuspense({ year: year });

  const pagesData: HeatmapDatum[] = allData.days.map(({ logged_on: date, pages: value }) => ({
    date,
    value,
  }));
  //   const minutesData: HeatmapDatum[] = allData.days.map(({ logged_on: date, minutes: value }) => ({
  //     date,
  //     value,
  //   }));

  return (
    <section>
      <div>
        <h1 className="text-2xl font-semibold">Reading activity</h1>
      </div>
      <EvilHeatmapChart className="h-48" data={pagesData} config={chartConfig}>
        <EvilHeatmapChart.Cell dataKey="contributions" />
        <EvilHeatmapChart.MonthLabel />
        <EvilHeatmapChart.DayLabel />
        <EvilHeatmapChart.Tooltip />
        <EvilHeatmapChart.Legend />
      </EvilHeatmapChart>
    </section>
  );
}
