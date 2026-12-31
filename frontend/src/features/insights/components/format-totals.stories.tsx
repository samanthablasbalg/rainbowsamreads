import { Suspense } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { getInsightsGetFormatsMockHandler } from '@/api/generated/insights/insights.msw';
import { Pending } from '@/components/common/pending';
import { buildFormatTotals } from '@/test/data-generators';
import { FormatTotalsChart } from './format-totals';

const mixedYear = buildFormatTotals({
  print: 12,
  digital_print: 3,
  digital: 8,
  audio_digital: 2,
  audio: 6,
  audio_print: 1,
});

async function checkLabels(chart: HTMLElement, expected: string[]) {
  const labels = within(chart);
  // Axe can't determine the background behind the chart labels.
  const dark = chart.ownerDocument.documentElement.classList.contains('dark');
  const labelColor = dark ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)';
  // Recharts replaces the labels during the pie animation.
  const rendered = await waitFor(
    () => {
      const items = labels.getAllByText(/\(\d+\)$/);
      expect(items.map((item) => item.textContent)).toEqual(expected);
      return items.map((label) => {
        expect(label).toBeVisible();
        const style = getComputedStyle(label);
        expect(label instanceof SVGElement ? style.fill : style.color).toBe(labelColor);
        return { text: label.textContent, rect: label.getBoundingClientRect() };
      });
    },
    { timeout: 4000 }
  );
  const bounds = chart.getBoundingClientRect();
  for (const [index, { text, rect }] of rendered.entries()) {
    expect(rect.left, `${text} clipped on the left`).toBeGreaterThanOrEqual(bounds.left);
    expect(rect.right, `${text} clipped on the right`).toBeLessThanOrEqual(bounds.right);
    expect(rect.top, `${text} clipped at the top`).toBeGreaterThanOrEqual(bounds.top);
    expect(rect.bottom, `${text} clipped at the bottom`).toBeLessThanOrEqual(bounds.bottom);

    for (const other of rendered.slice(index + 1)) {
      const overlaps =
        rect.left < other.rect.right &&
        rect.right > other.rect.left &&
        rect.top < other.rect.bottom &&
        rect.bottom > other.rect.top;
      expect(overlaps, `${text} overlaps ${other.text}`).toBe(false);
    }
  }
}

const meta = {
  component: FormatTotalsChart,
  args: { year: new Date().getFullYear() },
  decorators: [
    (Story) => (
      <Suspense fallback={<Pending />}>
        <Story />
      </Suspense>
    ),
  ],
  async beforeEach({ msw }) {
    msw.use(getInsightsGetFormatsMockHandler(mixedYear));
  },
  async play({ canvas }) {
    await canvas.findByRole('heading', { name: 'Formats' });
    await checkLabels(
      await canvas.findByRole('application', { name: 'Books finished by format' }),
      [
        'Print (12)',
        'Digital + Print (3)',
        'Digital (8)',
        'Audio + Digital (2)',
        'Audio (6)',
        'Audio + Print (1)',
      ]
    );
  },
} satisfies Meta<typeof FormatTotalsChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  globals: { viewport: { value: 'xl' } },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'pixel8Pro' }, theme: 'dark' },
};

export const SingleFormat: Story = {
  async beforeEach({ msw }) {
    msw.use(getInsightsGetFormatsMockHandler(buildFormatTotals({ audio: 7 })));
  },
  async play({ canvas }) {
    await checkLabels(
      await canvas.findByRole('application', { name: 'Books finished by format' }),
      ['Audio (7)']
    );
  },
};

export const EmptyYear: Story = {
  async beforeEach({ msw }) {
    msw.use(getInsightsGetFormatsMockHandler(buildFormatTotals()));
  },
  async play({ canvas, args }) {
    await canvas.findByRole('heading', { name: 'Formats' });
    expect(canvas.getByText(`No books finished in ${args.year}.`)).toBeVisible();
    expect(canvas.queryByRole('application')).not.toBeInTheDocument();
  },
};
