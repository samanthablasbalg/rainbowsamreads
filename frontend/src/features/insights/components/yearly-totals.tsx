import { useMediaQuery } from '@/hooks/use-media-query';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { memo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  Tooltip,
  useActiveTooltipDataPoints,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts';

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

interface MonthlyData {
  audio: number;
  books: number;
  month: string;
  pages: number;
}

export function YearlyTotalsChart() {
  const isMobile = useMediaQuery('(width < 640px)');
  const [tooltipContainer, setTooltipContainer] = useState<HTMLDivElement | null>(null);

  const chartData = [
    { month: 'January', pages: 1280, audio: 4461, books: 8 },
    { month: 'February', pages: 1233, audio: 1715, books: 6 },
    { month: 'March', pages: 253, audio: 570, books: 1 },
    { month: 'April', pages: 955, audio: 900, books: 1 },
    { month: 'May', pages: 4015, audio: 2100, books: 17 },
    { month: 'June', pages: 3051, audio: 1296, books: 5 },
    { month: 'July', pages: 0, audio: 0, books: 4 },
    { month: 'August', pages: 0, audio: 0, books: 5 },
    { month: 'September', pages: 0, audio: 0, books: 12 },
    { month: 'October', pages: 0, audio: 0, books: 2 },
    { month: 'November', pages: 0, audio: 0, books: 6 },
    { month: 'December', pages: 0, audio: 0, books: 5 },
  ];
  return (
    <>
      <section>
        <h1 className="text-2xl font-semibold">Reading by month</h1>
        <div ref={setTooltipContainer} />
        <ChartContainer
          config={areaChartConfig}
          className="grid grid-cols-1 aspect-[3.5/1] min-h-[200px] max-h-[350px] w-full"
        >
          <AreaChart accessibilityLayer data={chartData} syncId="yearly-totals" syncMethod="value">
            <CartesianGrid vertical={false} yAxisId="left" />
            <Area
              dataKey="pages"
              type="bump"
              fill="var(--color-pages)"
              fillOpacity={0.25}
              stroke="var(--color-pages)"
              strokeWidth={4}
              yAxisId="left"
            />
            <Area
              dataKey="audio"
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
              dataKey="audio"
              tickFormatter={(value) => formatMinutesToHoursAndMinutes(Number(value))}
              axisLine={false}
              tickLine={false}
              tick={{ style: { fill: 'var(--color-audio)', fontWeight: 700 } }}
            />
            <Tooltip
              portal={tooltipContainer}
              wrapperStyle={{ visibility: 'visible' }}
              content={() => <Summary />}
            />
          </AreaChart>
        </ChartContainer>
        <ChartContainer
          config={barChartConfig}
          className="grid grid-cols-1 min-h-[100px] max-h-32 sm:max-h-[200px] w-full"
        >
          <BarChart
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
            <YAxis hide padding={{ top: 30, bottom: 20 }} />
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

const StackBar = (props: BarShapeProps) => {
  const { x, y, width, height, value, fill } = props;
  const slotHeight = height / Number(value);
  const bookHeight = slotHeight * 0.7;
  const bookWidth = Math.min(width, Math.max(16, width * 0.5), 28);
  const bookX = x + (width - bookWidth) / 2;
  const books = Array.from({ length: Number(value) }, (_, index) => index);

  return (
    <g>
      {books.map((num) => (
        <rect
          key={num}
          x={bookX}
          y={y + slotHeight * num}
          width={bookWidth}
          height={bookHeight}
          rx="5"
          fill={fill}
        />
      ))}
    </g>
  );
};

const Summary = memo(function Summary() {
  const [monthData] = useActiveTooltipDataPoints<MonthlyData>() ?? [];
  const usFormatter = new Intl.NumberFormat('en-US');
  return (
    <>
      <div className="pt-3 pb-4 space-y-2 sm:pt-4 sm:pb-8 sm:space-y-3">
        <h2 className="text-center text-lg font-semibold">{monthData?.month ?? '2026'} Totals</h2>
        <div className="grid grid-cols-3 text-center divide-x divide-border w-full">
          <div className="text-category-1">
            <div className="font-heading text-xl sm:text-3xl font-semibold">
              {usFormatter.format(monthData?.pages ?? 1500)}
            </div>
            <div className="text-xs sm:text-sm font-medium">pages</div>
          </div>
          <div className="text-category-3">
            <div className="font-heading text-xl sm:text-3xl font-semibold">
              {monthData ? formatMinutesToHoursAndMinutes(monthData.audio) : '30h 25m'}
            </div>
            <div className="text-xs sm:text-sm font-medium">audio</div>
          </div>
          <div className="text-category-4">
            <div className="font-heading text-xl sm:text-3xl font-semibold">
              {usFormatter.format(monthData?.books ?? 8)}
            </div>
            <div className="text-xs sm:text-sm font-medium">books</div>
          </div>
        </div>
      </div>
    </>
  );
});
