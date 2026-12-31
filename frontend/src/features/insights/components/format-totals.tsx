import { useInsightsGetFormatsSuspense } from '@/api/generated/insights/insights';
import { Pie, PieChart, type PieLabelRenderProps } from 'recharts';

const print = 'var(--category-1)';
const digital = 'oklch(83% 0.17 90)';
const audio = 'var(--category-5)';

const formatConfig: Record<string, { label: string; fill: string }> = {
  print: { label: 'Print', fill: print },
  digital_print: {
    label: 'Digital + Print',
    fill: `color-mix(in oklch, ${digital}, ${print})`,
  },
  digital: { label: 'Digital', fill: digital },
  audio_digital: {
    label: 'Audio + Digital',
    fill: `color-mix(in oklch, ${audio}, ${digital})`,
  },
  audio: { label: 'Audio', fill: audio },
  audio_print: {
    label: 'Audio + Print',
    fill: `color-mix(in oklch, ${audio}, ${print})`,
  },
};

export function FormatTotalsChart({ year }: { year: number }) {
  const { data } = useInsightsGetFormatsSuspense({ year });
  const chartData = data
    .filter(({ count }) => count > 0)
    .map((item) => ({ ...item, ...formatConfig[item.format] }));

  return (
    <section className="max-w-[700px] space-y-2">
      <h2 className="text-2xl font-semibold">Formats</h2>
      {chartData.length === 0 ? (
        <p className="text-sm text-muted-foreground">No books finished in {year}.</p>
      ) : (
        <PieChart
          aria-label="Books finished by format"
          className="text-black dark:text-white"
          style={{ width: '100%', height: 320 }}
          margin={{ top: 18, bottom: 18, left: 76, right: 76 }}
          responsive
        >
          <Pie
            data={chartData}
            dataKey="count"
            nameKey="label"
            innerRadius="60%"
            outerRadius="80%"
            labelLine={{ stroke: 'currentColor', strokeWidth: 1.5 }}
            label={formatLabel}
          />
        </PieChart>
      )}
    </section>
  );
}

function formatLabel({ cx, cy, x, y, name, value }: PieLabelRenderProps) {
  const label = `${name} (${value})`;
  const centered = Math.abs(x - cx) < 1;
  const left = x < cx;
  // Leave a gap between the connector and the text.
  const labelX = centered ? cx : x + (left ? -5 : 5);
  const labelY = centered ? y + (y < cy ? -10 : 10) : y;
  if (cx >= 300) {
    return (
      <text
        x={labelX}
        y={labelY}
        textAnchor={centered ? 'middle' : left ? 'end' : 'start'}
        dominantBaseline="central"
        fill="currentColor"
      >
        {label}
      </text>
    );
  }

  // Wrap towards the chart edge, keeping the label anchored to its slice.
  const width = cx - Math.abs(labelX - cx) - 4;
  const start = centered ? cx - width / 2 : left ? 4 : labelX;
  const align = centered ? 'center' : left ? 'right' : 'left';
  return (
    <foreignObject x={start} y={labelY - 24} width={width} height={48}>
      <div
        className="flex h-full items-center text-sm leading-4 text-balance"
        style={{ justifyContent: align, textAlign: align }}
      >
        <span>{label}</span>
      </div>
    </foreignObject>
  );
}
