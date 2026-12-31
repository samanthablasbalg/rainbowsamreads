import { expect, userEvent, within } from 'storybook/test';
import { Suspense } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { getInsightsGetTotalsMockHandler } from '@/api/generated/insights/insights.msw';
import { Pending } from '@/components/common/pending';
import { buildYearlyTotals } from '@/test/data-generators';
import { YearlyTotalsChart } from './yearly-totals';

const typical = buildYearlyTotals([
  { pages: 842, minutes: 627, books: 4 },
  { pages: 1342, minutes: 405, books: 5 },
  { pages: 730, minutes: 812, books: 3 },
  { pages: 180, minutes: 1500, books: 2 },
  { pages: 1551, minutes: 740, books: 6 },
  { pages: 1022, minutes: 90, books: 3 },
  { pages: 925, minutes: 325, books: 4 },
  { pages: 110, minutes: 501, books: 1 },
]);

const meta = {
  component: YearlyTotalsChart,
  args: { year: new Date().getFullYear() },
  decorators: [
    (Story) => (
      <Suspense fallback={<Pending />}>
        <Story />
      </Suspense>
    ),
  ],
  async beforeEach({ msw }) {
    msw.use(getInsightsGetTotalsMockHandler(typical));
  },
  async play({ canvas }) {
    await canvas.findByRole('heading', { name: 'Reading by month' });
  },
} satisfies Meta<typeof YearlyTotalsChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  globals: { viewport: { value: 'xl' } },
  async play({ canvas }) {
    await canvas.findByRole('heading', { name: 'Reading by month' });
    const volume = canvas.getByRole('application', { name: 'Pages and audio' });
    const books = canvas.getByRole('application', { name: 'Books finished' });
    const bounds = volume.getBoundingClientRect();
    const middle = bounds.left + bounds.width / 2;
    for (const pages of within(volume).getAllByText(/^\d+$/)) {
      expect(pages.getBoundingClientRect().right).toBeLessThan(middle);
    }
    for (const hours of within(volume).getAllByText(/^\d+h/)) {
      expect(hours.getBoundingClientRect().left).toBeGreaterThan(middle);
    }
    const counts = within(books).getAllByText(/^\d+$/);
    expect(counts.map((count) => Number(count.textContent))).toEqual(
      typical.months.map((month) => month.books)
    );
    const january = within(books).getByRole('img', { name: 'January, 4 books' });
    expect(january.querySelectorAll('rect')).toHaveLength(4);
  },
};

export const MonthHovered: Story = {
  globals: { viewport: { value: 'xl' } },
  async play({ canvas }) {
    const stack = await canvas.findByRole('img', { name: 'February, 5 books' });
    const bounds = stack.getBoundingClientRect();
    const clientX = bounds.left + bounds.width / 2;
    const clientY = bounds.top + bounds.height / 2;
    await userEvent.pointer({ target: stack, coords: { clientX, clientY } });

    expect(await canvas.findByRole('heading', { name: 'February Totals' })).toBeVisible();
    const highlight = canvas.getByRole('img', { name: 'Selected month' });
    const pages = canvas.getByRole('img', { name: '1342 pages' });
    const audio = canvas.getByRole('img', { name: '405 minutes' });
    for (const marker of [highlight, pages, audio]) {
      expect(marker).toBeVisible();
      const { left, width } = marker.getBoundingClientRect();
      expect(left + width / 2).toBeCloseTo(clientX, 0);
    }
  },
};

export const MonthClicked: Story = {
  async play({ canvas }) {
    const books = await canvas.findByRole('application', { name: 'Books finished' });
    const stack = await canvas.findByRole('img', { name: 'February, 5 books' });

    await userEvent.click(stack);

    // Recharts 3.8 drew a focus outline around the entire SVG layer on click.
    const focused = books.ownerDocument.activeElement;
    expect(books.contains(focused)).toBe(true);
    expect(focused).toHaveStyle('outline-style: none');
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'pixel8Pro' }, theme: 'dark' },
  async play({ canvas }) {
    const books = await canvas.findByRole('application', { name: 'Books finished' });
    const months = within(books).getAllByText(/^[A-Z]$/);
    expect(months.map((month) => month.textContent).join('')).toBe('JFMAMJJASOND');
  },
};

export const EmptyYear: Story = {
  async beforeEach({ msw }) {
    msw.use(getInsightsGetTotalsMockHandler(buildYearlyTotals()));
  },
};

export const SparseYear: Story = {
  globals: { viewport: { value: 'pixel8Pro' }, theme: 'dark' },
  async beforeEach({ msw }) {
    msw.use(
      getInsightsGetTotalsMockHandler(
        buildYearlyTotals([{ pages: 12 }, {}, { minutes: 7 }, {}, { books: 1 }, { books: 3 }])
      )
    );
  },
  async play({ canvas }) {
    const single = await canvas.findByRole('img', { name: 'May, 1 book' });
    const stack = canvas.getByRole('img', { name: 'June, 3 books' });
    const book = single.getBoundingClientRect();
    expect(book.height).toBeLessThan(book.width / 2);
    expect(stack.getBoundingClientRect().bottom).toBeCloseTo(book.bottom, 0);
  },
};

export const LargeTotals: Story = {
  globals: { viewport: { value: 'pixel8Pro' } },
  async beforeEach({ msw }) {
    msw.use(
      getInsightsGetTotalsMockHandler(
        buildYearlyTotals([
          { pages: 12500, minutes: 12015, books: 30 },
          { pages: 320, minutes: 65, books: 1 },
        ])
      )
    );
  },
};
