import { Suspense } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import {
  getInsightsGetTotalsMockHandler,
  getInsightsGetYearsMockHandler,
} from '@/api/generated/insights/insights.msw';
import { Pending } from '@/components/common/pending';
import { buildYearlyTotals } from '@/test/data-generators';
import { Insights } from './insights';
import { readingYear } from './insights-story-data';

const year = new Date().getFullYear();
const firstYear = year - 2;
const pastTotals = {
  ...buildYearlyTotals([{ pages: 42, books: 1 }]),
  days: [
    { logged_on: `${firstYear}-01-01`, pages: 17, minutes: 0 },
    { logged_on: `${firstYear}-01-02`, pages: 25, minutes: 0 },
  ],
};

const meta = {
  component: Insights,
  decorators: [
    (Story) => (
      <Suspense fallback={<Pending />}>
        <Story />
      </Suspense>
    ),
  ],
  async beforeEach({ msw }) {
    msw.use(
      getInsightsGetYearsMockHandler([firstYear, year - 1, year]),
      getInsightsGetTotalsMockHandler(({ request }) => {
        const selected = Number(new URL(request.url).searchParams.get('year'));
        if (selected === firstYear) return pastTotals;
        return selected === year ? readingYear : buildYearlyTotals();
      })
    );
  },
  async play({ canvas }) {
    await canvas.findByRole('heading', { name: `${year} Totals` });
  },
} satisfies Meta<typeof Insights>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CurrentYear: Story = {
  globals: { viewport: { value: 'xl' } },
  async play({ canvas }) {
    const title = await canvas.findByRole('heading', { level: 1, name: 'Insights' });
    const dropdown = canvas.getByRole('combobox', { name: 'Year' });
    const activity = await canvas.findByRole('heading', { name: 'Reading activity' });
    const heading = title.getBoundingClientRect();
    const control = dropdown.getBoundingClientRect();
    expect(control.top + control.height / 2).toBeCloseTo(heading.top + heading.height / 2, 0);
    expect(control.right).toBeCloseTo(canvas.getByText('Minutes').getBoundingClientRect().right, 0);
    expect(parseFloat(getComputedStyle(title).fontSize)).toBeGreaterThan(
      parseFloat(getComputedStyle(activity).fontSize)
    );
  },
};

export const PastYear: Story = {
  globals: { viewport: { value: 'pixel8Pro' }, theme: 'dark' },
  async play({ canvas, canvasElement }) {
    await canvas.findByRole('heading', { name: `${year} Totals` });
    await userEvent.click(canvas.getByRole('combobox', { name: 'Year' }));
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('option', { name: String(firstYear) }));

    await canvas.findByRole('heading', { name: `${firstYear} Totals` });
    expect(canvas.getByRole('img', { name: 'January, 1 book' })).toBeVisible();
    const heatmap = canvas.getByRole('application', { name: '' });
    // Non-interactive heatmap cells have no accessible name. January 1 is the first cell.
    const [januaryFirst] = heatmap.querySelectorAll<SVGRectElement>('rect[rx]');
    await userEvent.hover(januaryFirst);
    expect(await canvas.findByText(`Jan 1, ${firstYear}`)).toBeVisible();
    expect(canvas.getByText('17')).toBeVisible();
  },
};

export const NoHistory: Story = {
  async beforeEach({ msw }) {
    msw.use(
      getInsightsGetYearsMockHandler([year]),
      getInsightsGetTotalsMockHandler(buildYearlyTotals())
    );
  },
};
