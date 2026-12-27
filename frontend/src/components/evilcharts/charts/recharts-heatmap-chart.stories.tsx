import type { Meta, StoryObj } from '@storybook/react-vite';
import { EvilHeatmapChart } from './recharts-heatmap-chart';

const meta = {
  component: EvilHeatmapChart,
  args: {
    className: 'h-56 max-w-md',
    range: ['2026-01-01', '2026-03-31'],
    config: {
      visits: { label: 'Visits', colors: { light: ['#99f6e4', '#2dd4bf', '#0f766e'] } },
    },
    data: [
      { date: '2026-01-03', value: 8 },
      { date: '2026-01-18', value: 21 },
      { date: '2026-01-19', value: 12 },
      { date: '2026-02-10', value: 42 },
      { date: '2026-02-11', value: 7 },
      { date: '2026-03-02', value: 18 },
    ],
    children: [
      <EvilHeatmapChart.Cell key="cell" dataKey="visits" isClickable />,
      <EvilHeatmapChart.MonthLabel key="months" />,
      <EvilHeatmapChart.DayLabel key="days" />,
      <EvilHeatmapChart.Tooltip key="tooltip" />,
      <EvilHeatmapChart.Legend key="legend" />,
    ],
  },
} satisfies Meta<typeof EvilHeatmapChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Calendar: Story = {};
export const SelectedDay: Story = { args: { defaultSelectedDate: '2026-02-10' } };
export const Loading: Story = { args: { isLoading: true } };
