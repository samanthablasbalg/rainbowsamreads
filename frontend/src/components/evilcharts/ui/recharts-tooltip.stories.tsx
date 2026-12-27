import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bar, BarChart, XAxis } from 'recharts';
import { ChartContainer } from './recharts-chart';
import { ChartTooltip, ChartTooltipContent } from './recharts-tooltip';

const meta = {
  component: ChartTooltip,
  args: { defaultIndex: 1, content: <ChartTooltipContent /> },
  render: (args) => (
    <ChartContainer
      className="max-w-md"
      config={{
        new: { label: 'New visitors', colors: { light: ['var(--category-4)'] } },
        returning: { label: 'Returning visitors', colors: { light: ['var(--category-5)'] } },
      }}
    >
      <BarChart
        data={[
          { month: 'Jan', new: 30, returning: 11 },
          { month: 'Feb', new: 23, returning: 26 },
          { month: 'Mar', new: 12, returning: 6 },
        ]}
      >
        <XAxis dataKey="month" />
        <Bar dataKey="new" fill="var(--color-new-0)" />
        <Bar dataKey="returning" fill="var(--color-returning-0)" />
        <ChartTooltip {...args} />
      </BarChart>
    </ChartContainer>
  ),
} satisfies Meta<typeof ChartTooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const FrostedGlass: Story = {
  args: { content: <ChartTooltipContent variant="frosted-glass" indicator="line" /> },
};
