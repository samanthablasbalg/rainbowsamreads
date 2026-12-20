import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bar, BarChart, XAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from './chart';

const meta = {
  component: ChartContainer,
  args: {
    className: 'max-w-lg',
    config: {
      print: { label: 'Print', color: 'var(--category-1)' },
      audio: { label: 'Audio', color: 'var(--category-3)' },
    },
    children: (
      <BarChart
        data={[
          { month: 'Jan', print: 3, audio: 1 },
          { month: 'Feb', print: 1, audio: 4 },
          { month: 'Mar', print: 2, audio: 0 },
        ]}
      >
        <XAxis dataKey="month" />
        <Bar dataKey="print" fill="var(--color-print)" />
        <Bar dataKey="audio" fill="var(--color-audio)" />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
      </BarChart>
    ),
  },
} satisfies Meta<typeof ChartContainer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const GroupedBars: Story = {};
