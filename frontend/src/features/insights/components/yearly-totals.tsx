import { useMediaQuery } from '@/hooks/use-media-query';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { memo, useId, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Dot,
  LabelList,
  Rectangle,
  Tooltip,
  useActiveTooltipDataPoints,
  useActiveTooltipLabel,
  XAxis,
  YAxis,
  type ActiveDotProps,
  type BarShapeProps,
} from 'recharts';
import { useInsightsGetTotalsSuspense } from '@/api/generated/insights/insights';
import type { ReadingTotalsRead, YearlyTotalsRead } from '@/api/generated/readingTracker.schemas';

const areaChartConfig = {
  pages: {
    label: 'Pages',
    color: 'var(--category-1)',
  },
  audio: {
    label: 'Audio',
    color: 'var(--category-3)',
  },
} satisfies ChartConfig;

const barChartConfig = {
  books: {
    label: 'Books',
    color: 'var(--category-4)',
  },
} satisfies ChartConfig;

const bookChartPadding = { top: 30, bottom: 20 };
const maxBookWidth = 28;

export function YearlyTotalsChart() {
  const isMobile = useMediaQuery('(width < 640px)');
  const [tooltipContainer, setTooltipContainer] = useState<HTMLDivElement | null>(null);

  const year = new Date().getFullYear();
  const { data: allData } = useInsightsGetTotalsSuspense({ year: year });
  const chartData = allData.months.map((totals, index) => ({
    ...totals,
    month: new Date(year, index, 1).toLocaleDateString('en-US', {
      month: 'long',
    }),
  }));
  const mostBooks = Math.max(...chartData.map((month) => month.books));
  const bookChartHeight =
    bookChartPadding.top + mostBooks * (maxBookWidth / 2) + bookChartPadding.bottom;

  return (
    <>
      <section>
        <h1 className="text-2xl font-semibold">Reading by month</h1>
        <div ref={setTooltipContainer} />
        <ChartContainer
          config={areaChartConfig}
          className="grid grid-cols-1 aspect-[3.5/1] min-h-[200px] max-h-[350px] w-full"
        >
          <AreaChart
            aria-label="Pages and audio"
            accessibilityLayer
            data={chartData}
            syncId="yearly-totals"
            syncMethod="value"
          >
            <CartesianGrid vertical={false} yAxisId="left" />
            <Area
              dataKey="pages"
              activeDot={(props) => <ActivePoint {...props} unit="page" />}
              type="bump"
              fill="var(--color-pages)"
              fillOpacity={0.25}
              stroke="var(--color-pages)"
              strokeWidth={4}
              yAxisId="left"
            />
            <Area
              dataKey="minutes"
              activeDot={(props) => <ActivePoint {...props} unit="minute" />}
              type="bump"
              fill="var(--color-audio)"
              fillOpacity={0.25}
              stroke="var(--color-audio)"
              strokeWidth={4}
              yAxisId="right"
            />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => value.slice(0, 3)}
              type="category"
              hide
            />
            <YAxis
              yAxisId="left"
              width={isMobile ? 40 : 50}
              dataKey="pages"
              axisLine={false}
              tickLine={false}
              tick={{ style: { fill: 'var(--color-pages)', fontWeight: 700 } }}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              width={isMobile ? 40 : 50}
              dataKey="minutes"
              tickFormatter={(value) => formatMinutesToHoursAndMinutes(Number(value))}
              axisLine={false}
              tickLine={false}
              tick={{ style: { fill: 'var(--color-audio)', fontWeight: 700 } }}
            />
            <Tooltip
              portal={tooltipContainer}
              wrapperStyle={{ visibility: 'visible' }}
              content={() => <Summary allData={allData} year={year} />}
            />
          </AreaChart>
        </ChartContainer>
        <ChartContainer
          config={barChartConfig}
          style={{ height: bookChartHeight }}
          className="grid grid-cols-1 min-h-[100px] max-h-32 sm:max-h-[200px] w-full"
        >
          <BarChart
            aria-label="Books finished"
            accessibilityLayer
            data={chartData}
            margin={{
              left: isMobile ? 45 : 55,
              right: isMobile ? 45 : 55,
            }}
            syncId="yearly-totals"
            syncMethod="value"
          >
            <Bar
              isAnimationActive={false}
              dataKey="books"
              fill="var(--color-books)"
              fillOpacity={0.25}
              stroke="var(--color-books)"
              strokeWidth={4}
              shape={StackBar}
              activeBar
              background={({ isActive, x, y, width, height }) =>
                isActive ? (
                  <Rectangle
                    role="img"
                    aria-label="Selected month"
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    fill="var(--muted)"
                    radius={8}
                  />
                ) : null
              }
            >
              <LabelList
                dataKey="books"
                position="bottom"
                fill="var(--color-books)"
                fontWeight={700}
              />
            </Bar>
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              interval={0}
              tickFormatter={(value) => value.slice(0, isMobile ? 1 : 3)}
              type="category"
              scale="point"
              orientation="top"
              mirror
            />
            <YAxis hide padding={bookChartPadding} />
            <Tooltip wrapperStyle={{ visibility: 'hidden' }}></Tooltip>
          </BarChart>
        </ChartContainer>
      </section>
    </>
  );
}

function formatMinutesToHoursAndMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (minutes === 0) return `${hours}h`;

  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

function ActivePoint({ value, unit, ...props }: ActiveDotProps & { unit: 'page' | 'minute' }) {
  const [, amount] = value; // Recharts supplies [baseline, plotted value] for an area.
  return <Dot {...props} role="img" aria-label={`${amount} ${unit}${amount === 1 ? '' : 's'}`} />;
}

const StackBar = (props: BarShapeProps) => {
  const { x, y, width, height, value, fill } = props;
  if (value === 0) return null;

  const bookWidth = Math.min(width, Math.max(16, width * 0.5), maxBookWidth);
  const slotHeight = Math.min(height / Number(value), bookWidth / 2);
  const bookHeight = slotHeight * 0.7;
  const bookX = x + (width - bookWidth) / 2;
  const baseline = y + height;
  const books = Array.from({ length: Number(value) }, (_, index) => index);

  return (
    <g role="img" aria-label={`${props.payload.month}, ${value} ${value === 1 ? 'book' : 'books'}`}>
      {books.map((num) => (
        <rect
          key={num}
          x={bookX}
          y={baseline - bookHeight - slotHeight * num}
          width={bookWidth}
          height={bookHeight}
          rx={bookHeight / 4}
          fill={fill}
        />
      ))}
    </g>
  );
};

function SummaryValue({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className: string;
}) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className={className}>
      <div className="font-heading text-xl sm:text-3xl font-semibold">{value}</div>
      <div id={labelId} className="text-xs sm:text-sm font-medium">
        {label}
      </div>
    </div>
  );
}

const Summary = memo(function Summary({
  allData,
  year,
}: {
  allData: YearlyTotalsRead;
  year: number;
}) {
  const month = useActiveTooltipLabel();
  const [monthData] = useActiveTooltipDataPoints<ReadingTotalsRead>() ?? [];
  const usFormatter = new Intl.NumberFormat('en-US');
  const totals = monthData ?? allData.year;
  return (
    <div className="pt-3 pb-4 space-y-2 sm:pt-4 sm:pb-8 sm:space-y-3">
      <h2 className="text-center text-lg font-semibold">{month ?? year} Totals</h2>
      <div className="grid grid-cols-3 text-center divide-x divide-border w-full">
        <SummaryValue
          label="pages"
          value={usFormatter.format(totals.pages)}
          className="text-category-1"
        />
        <SummaryValue
          label="audio"
          value={formatMinutesToHoursAndMinutes(totals.minutes)}
          className="text-category-3"
        />
        <SummaryValue
          label="books"
          value={usFormatter.format(totals.books)}
          className="text-category-4"
        />
      </div>
    </div>
  );
});
