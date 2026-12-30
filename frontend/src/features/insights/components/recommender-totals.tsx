import { useInsightsGetRecommendersSuspense } from '@/api/generated/insights/insights';
import type { RecommendersTotalsRead } from '@/api/generated/readingTracker.schemas';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Rectangle,
  type BarShapeProps,
  type RectangleProps,
} from 'recharts';

const rowHeight = 56;
const labelHeight = 20;
const barHeight = 14;
const rowContentHeight = labelHeight + 4 + barHeight;

export function RecommenderTotalsChart({ year }: { year: number }) {
  const { data } = useInsightsGetRecommendersSuspense({ year });
  const countDigits = Math.max(2, ...data.map(({ total_books }) => String(total_books).length));

  return (
    <section className="max-w-[700px] space-y-2">
      <h2 className="text-2xl font-semibold">Recommenders</h2>
      {data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No recommended books finished in {year}.</p>
      ) : (
        <BarChart
          aria-label="Books finished by recommender"
          layout="vertical"
          style={{ width: '100%', height: data.length * rowHeight }}
          responsive
          data={data}
          margin={{ top: 0, right: 12 + countDigits * 10, bottom: 0, left: 0 }}
        >
          <XAxis type="number" domain={[0, 'dataMax']} hide />
          <YAxis type="category" dataKey="recommender" hide />
          <Tooltip
            cursor={{ fill: 'var(--muted)' }}
            wrapperStyle={{ maxWidth: '100%' }}
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border)',
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
            }}
            itemStyle={{ color: 'var(--popover-foreground)' }}
          />
          <Bar
            dataKey="total_books"
            name="Books finished"
            barSize={rowContentHeight}
            shape={RecommenderBar}
            isAnimationActive={false}
            fill="var(--category-4)"
          />
        </BarChart>
      )}
    </section>
  );
}

function RecommenderBar({ x, y, width, height, background, payload, fill }: BarShapeProps) {
  const { recommender, total_books: books }: RecommendersTotalsRead = payload;
  const barY = y + height - barHeight;
  const bar: RectangleProps = { x, y: barY, height: barHeight, fill, radius: [0, 5, 5, 0] };

  return (
    <g>
      <foreignObject x={x} y={y} width={background?.width} height={labelHeight}>
        <div className="truncate text-sm font-medium">{recommender}</div>
      </foreignObject>
      <Rectangle {...bar} width={background?.width} fillOpacity={0.12} />
      <Rectangle
        {...bar}
        role="img"
        aria-label={`${recommender}, ${books} ${books === 1 ? 'book' : 'books'}`}
        width={width}
      />
      <text
        x="100%"
        y={barY + barHeight / 2}
        textAnchor="end"
        dominantBaseline="central"
        className="fill-foreground text-sm font-semibold tabular-nums"
      >
        {books}
      </text>
    </g>
  );
}
