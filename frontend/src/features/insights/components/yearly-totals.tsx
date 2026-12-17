import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';

const chartConfig = {
  pages: {
    label: 'Pages',
    color: 'var(--category-1)',
  },
  audio: {
    label: 'Audio',
    color: 'var(--category-3)',
  },
} satisfies ChartConfig;

export function YearlyTotalsChart() {
  const chartData = [
    { month: 'January', pages: 1280, audio: 4461 },
    { month: 'February', pages: 1233, audio: 1715 },
    { month: 'March', pages: 253, audio: 570 },
    { month: 'April', pages: 955, audio: 900 },
    { month: 'May', pages: 4015, audio: 2100 },
    { month: 'June', pages: 3051, audio: 1296 },
    { month: 'July', pages: 0, audio: 0 },
    { month: 'August', pages: 0, audio: 0 },
    { month: 'September', pages: 0, audio: 0 },
    { month: 'October', pages: 0, audio: 0 },
    { month: 'November', pages: 0, audio: 0 },
    { month: 'December', pages: 0, audio: 0 },
  ];
  return (
    <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
      <AreaChart accessibilityLayer data={chartData}>
        <CartesianGrid vertical={false} />
        <Area
          dataKey="pages"
          type="bump"
          fill="var(--color-pages)"
          fillOpacity={0.25}
          stroke="var(--color-pages)"
          strokeWidth={4}
        />
        <Area
          dataKey="audio"
          type="bump"
          fill="var(--color-audio)"
          fillOpacity={0.25}
          stroke="var(--color-audio)"
          strokeWidth={4}
        />
        <XAxis
          dataKey="month"
          tickLine={false}
          tickMargin={10}
          axisLine={false}
          tickFormatter={(value) => value.slice(0, 3)}
        />
        <YAxis yAxisId="left" width="auto" dataKey="pages" />
        <YAxis
          yAxisId="right"
          orientation="right"
          width="auto"
          dataKey="audio"
          tickFormatter={(value) => formatMinutesToHoursAndMinutes(Number(value))}
        />
        <Tooltip
          formatter={(value, name, item) => {
            if (item?.dataKey === 'audio') {
              return [`${formatMinutesToHoursAndMinutes(Number(value))}`, name];
            }
            return [value, name];
          }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

function formatMinutesToHoursAndMinutes(totalMinutes: number): string {
  const sign = totalMinutes < 0 ? '-' : '';
  const absMinutes = Math.round(Math.abs(totalMinutes));
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;

  return `${sign}${hours}h ${String(minutes).padStart(2, '0')}m`;
}
