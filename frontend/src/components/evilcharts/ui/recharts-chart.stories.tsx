import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bar, BarChart, XAxis } from 'recharts';
import { ChartContainer } from './recharts-chart';

const meta = {
  component: ChartContainer,
  args: {
    className: 'h-56 max-w-md',
    config: {
      visits: { label: 'Visits', colors: { light: ['var(--category-4)'] } },
    },
    children: (
      <BarChart
        data={[
          { month: 'Jan', visits: 41 },
          { month: 'Feb', visits: 49 },
          { month: 'Mar', visits: 18 },
        ]}
      >
        <XAxis dataKey="month" />
        <Bar dataKey="visits" fill="var(--color-visits-0)" />
      </BarChart>
    ),
  },
} satisfies Meta<typeof ChartContainer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithFooter: Story = {
  args: { footer: <p className="text-center">108 visits this quarter</p> },
};
