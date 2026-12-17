import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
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

export function YearlyTotalsChart() {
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
      <ChartContainer config={areaChartConfig} className="min-h-[200px] w-full">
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
            type="category"
          />
          <YAxis yAxisId="left" width={50} dataKey="pages" axisLine={false} tickLine={false} />
          <YAxis
            yAxisId="right"
            orientation="right"
            width={50}
            dataKey="audio"
            tickFormatter={(value) => formatMinutesToHoursAndMinutes(Number(value))}
            axisLine={false}
            tickLine={false}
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
      <ChartContainer config={barChartConfig} className="min-h-[200px] w-full">
        <BarChart accessibilityLayer data={chartData} margin={{ left: 55, right: 55 }}>
          <Bar
            isAnimationActive={false}
            dataKey="books"
            fill="var(--color-books)"
            fillOpacity={0.25}
            stroke="var(--color-books)"
            strokeWidth={4}
            shape={StackBar}
          />
          <XAxis
            dataKey="month"
            tickLine={false}
            tickMargin={10}
            axisLine={false}
            tickFormatter={(value) => value.slice(0, 3)}
            type="category"
            scale="point"
          />
        </BarChart>
      </ChartContainer>
    </>
  );
}

// The pieces I'd explore are:

// - BarShapeProps — gives you access to x, y, width, height, and value for each bar.
// - SVG <g> — groups multiple SVG elements together.
// - SVG <rect> — represents an individual book spine. Look at its rx and ry attributes for rounded corners.
// - barSize — controls the width of each stack.

// The key mental model is that Recharts calculates where each bar belongs, and you decide what gets
// drawn in that space. Your value tells you how many individual books to draw.

function formatMinutesToHoursAndMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (minutes === 0) return `${hours}h`;

  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

const StackBar = (props: BarShapeProps) => {
  const { x, y, width, height, value, fill } = props;
  const rectHeight = height / Number(value);
  const bookHeight = height / Number(value) - rectHeight * 0.05;
  const books = Array.from({ length: Number(value) }, (_, index) => index);

  return (
    <g>
      {books.map((num) => (
        <rect
          key={num}
          x={x}
          y={y + rectHeight * num}
          width={width}
          height={bookHeight}
          rx="15"
          fill={fill}
        />
      ))}
    </g>
  );
};
