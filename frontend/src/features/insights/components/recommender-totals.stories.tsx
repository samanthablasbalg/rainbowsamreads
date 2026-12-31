import { Suspense } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { getInsightsGetRecommendersMockHandler } from '@/api/generated/insights/insights.msw';
import { Pending } from '@/components/common/pending';
import { recommenderTotals } from './insights-story-data';
import { RecommenderTotalsChart } from './recommender-totals';

const meta = {
  component: RecommenderTotalsChart,
  args: { year: new Date().getFullYear() },
  decorators: [
    (Story) => (
      <Suspense fallback={<Pending />}>
        <Story />
      </Suspense>
    ),
  ],
  async beforeEach({ msw }) {
    msw.use(getInsightsGetRecommendersMockHandler(recommenderTotals));
  },
  async play({ canvas }) {
    await canvas.findByRole('heading', { name: 'Recommenders' });
  },
} satisfies Meta<typeof RecommenderTotalsChart>;

export default meta;
type Story = StoryObj<typeof meta>;

function expectAlignedCount(bar: HTMLElement, count: HTMLElement) {
  const rect = bar.getBoundingClientRect();
  const number = count.getBoundingClientRect();
  expect(number.left).toBeGreaterThan(rect.right);
  expect(number.top + number.height / 2).toBeCloseTo(rect.top + rect.height / 2, 0);
}

export const Desktop: Story = {
  globals: { viewport: { value: 'xl' } },
  async play({ canvas }) {
    const chart = await canvas.findByRole('application');
    const rows = within(chart);
    for (const { recommender, total_books } of recommenderTotals) {
      const label = await rows.findByText(recommender);
      const bar = rows.getByRole('img', { name: new RegExp(`^${recommender},`) });
      expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        bar.getBoundingClientRect().top
      );
      expectAlignedCount(bar, rows.getByText(String(total_books)));
    }
  },
};

export const RecommenderHovered: Story = {
  async play({ canvas }) {
    const chart = await canvas.findByRole('application');
    const label = await within(chart).findByText('Book club');
    const bounds = chart.getBoundingClientRect();
    const row = label.getBoundingClientRect();
    await userEvent.pointer({
      target: chart,
      coords: { clientX: bounds.left + bounds.width / 2, clientY: row.top + row.height / 2 },
    });

    const tooltip = await canvas.findByRole('status');
    expect(within(tooltip).getByText('Book club')).toBeVisible();
    const item = within(tooltip).getByRole('listitem');
    expect(within(item).getByText('Books finished')).toBeVisible();
    expect(within(item).getByText('5')).toBeVisible();
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'pixel8Pro' }, theme: 'dark' },
  async beforeEach({ msw }) {
    msw.use(
      getInsightsGetRecommendersMockHandler([
        {
          recommender: 'Neighborhood book club for readers of science fiction and fantasy',
          total_books: 12,
        },
        ...recommenderTotals,
      ])
    );
  },
  async play({ canvas }) {
    const chart = await canvas.findByRole('application', { name: 'Books finished by recommender' });
    const label = await within(chart).findByText(/^Neighborhood book club/);
    const bar = within(chart).getByRole('img', { name: /^Neighborhood book club.*, 12 books$/ });
    const count = within(chart).getByText('12');
    const nextCount = within(chart).getByText('8');
    expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      bar.getBoundingClientRect().top
    );
    expectAlignedCount(bar, count);
    expect(count.getBoundingClientRect().right).toBeCloseTo(
      nextCount.getBoundingClientRect().right,
      0
    );
  },
};

export const SingleBook: Story = {
  async beforeEach({ msw }) {
    msw.use(getInsightsGetRecommendersMockHandler([{ recommender: 'Alex', total_books: 1 }]));
  },
  async play({ canvas }) {
    const chart = await canvas.findByRole('application');
    const bar = await within(chart).findByRole('img', { name: 'Alex, 1 book' });
    expect(within(chart).getByText('Alex')).toBeVisible();
    expectAlignedCount(bar, within(chart).getByText('1'));
    expect(bar.getBoundingClientRect().height).toBeLessThanOrEqual(20);
    expect(chart.getBoundingClientRect().height).toBeLessThanOrEqual(64);
  },
};

export const EmptyYear: Story = {
  async beforeEach({ msw }) {
    msw.use(getInsightsGetRecommendersMockHandler([]));
  },
  async play({ canvas, args }) {
    expect(await canvas.findByText(`No recommended books finished in ${args.year}.`)).toBeVisible();
  },
};
