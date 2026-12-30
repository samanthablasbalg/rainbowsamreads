import { Suspense } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { getInsightsGetTotalsMockHandler } from '@/api/generated/insights/insights.msw';
import { Pending } from '@/components/common/pending';
import { readingYear } from './insights-story-data';
import { ReadingActivityChart } from './reading-activity';

const year = new Date().getFullYear();

const meta = {
  component: ReadingActivityChart,
  args: { year },
  decorators: [
    (Story) => (
      <Suspense fallback={<Pending />}>
        <Story />
      </Suspense>
    ),
  ],
  async beforeEach({ msw }) {
    msw.use(getInsightsGetTotalsMockHandler(readingYear));
  },
} satisfies Meta<typeof ReadingActivityChart>;

export default meta;
type Story = StoryObj<typeof meta>;

async function checkMetric(canvasElement: HTMLElement, metric: 'Pages' | 'Minutes') {
  const canvas = within(canvasElement);
  const pages = metric === 'Pages';
  const toggle = await canvas.findByRole('switch', {
    name: pages ? 'Show minutes instead of pages' : 'Show pages instead of minutes',
    checked: !pages,
  });
  const color = getComputedStyle(toggle).getPropertyValue(pages ? '--category-1' : '--category-3');
  await waitFor(() => expect(toggle).toHaveStyle({ backgroundColor: color }));

  const chart = await canvas.findByRole('application');
  // Non-interactive cells have no accessible name. The grid starts on January 1.
  const cells = chart.querySelectorAll<SVGRectElement>('rect[rx]');
  const lightToDark = pages ? [0, 1, 2, 3] : [4, 3, 2, 1];
  for (const [level, day] of lightToDark.entries()) {
    const shade = `--color-${metric.toLowerCase()}-${level}`;
    expect(cells[day].style.fill).toBe(`var(${shade})`);
    expect(getComputedStyle(chart).getPropertyValue(shade)).toBe(
      `color-mix(in srgb, ${color} ${(level + 1) * 25}%, transparent)`
    );
  }
  expect(getComputedStyle(cells[pages ? 4 : 0]).fill).toBe(getComputedStyle(cells[5]).fill);

  await userEvent.hover(cells[1]);
  expect(await canvas.findByText(`Jan 2, ${year}`)).toBeVisible();
  expect(canvas.getByText(pages ? '25' : '90')).toBeVisible();
  expect(canvas.getAllByText(metric)).toHaveLength(2);
}

export const Pages: Story = {
  async play({ canvasElement }) {
    await checkMetric(canvasElement, 'Pages');
  },
};

export const Minutes: Story = {
  globals: { viewport: { value: 'pixel8Pro' }, theme: 'dark' },
  async play({ canvas, canvasElement }) {
    const toggle = await canvas.findByRole('switch', { name: 'Show minutes instead of pages' });
    await userEvent.click(toggle);
    await checkMetric(canvasElement, 'Minutes');
  },
};

export const BackToPages: Story = {
  globals: { theme: 'dark' },
  async play({ canvas, canvasElement }) {
    await userEvent.click(
      await canvas.findByRole('switch', { name: 'Show minutes instead of pages' })
    );
    await userEvent.click(canvas.getByRole('switch', { name: 'Show pages instead of minutes' }));
    await checkMetric(canvasElement, 'Pages');
  },
};
