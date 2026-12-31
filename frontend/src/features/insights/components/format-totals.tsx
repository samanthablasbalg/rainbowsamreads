import { useInsightsGetFormatsSuspense } from '@/api/generated/insights/insights';
import { Pie, PieChart } from 'recharts';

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
  const chartData = data.map((item) => ({
    ...item,
    ...formatConfig[item.format],
  }));

  return (
    <section className="max-w-[700px] space-y-2">
      <h2 className="text-2xl font-semibold">Formats</h2>
      <PieChart style={{ width: '100%', height: 320 }} responsive>
        <Pie
          data={chartData}
          dataKey="count"
          nameKey="label"
          innerRadius="60%"
          outerRadius="80%"
          labelLine={false}
          label={({ name, value }) => `${name} (${value})`}
        />
      </PieChart>
    </section>
  );
}
