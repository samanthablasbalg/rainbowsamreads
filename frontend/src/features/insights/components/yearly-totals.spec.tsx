import { userEvent } from '@testing-library/user-event';
import { getInsightsGetTotalsMockHandler } from '@/api/generated/insights/insights.msw';
import { buildYearlyTotals } from '@/test/data-generators';
import { server } from '@/test/msw-server';
import { render, screen, within } from '@/test/render';
import { YearlyTotalsChart } from './yearly-totals';

function expectSummary(pages: string, audio: string, books: string) {
  expect(within(screen.getByRole('group', { name: 'pages' })).getByText(pages)).toBeVisible();
  expect(within(screen.getByRole('group', { name: 'audio' })).getByText(audio)).toBeVisible();
  expect(within(screen.getByRole('group', { name: 'books' })).getByText(books)).toBeVisible();
}

describe('YearlyTotalsChart', () => {
  it('shows both charts and all twelve months in order for an empty year', async () => {
    server.use(getInsightsGetTotalsMockHandler(buildYearlyTotals()));

    render(<YearlyTotalsChart year={2024} />);

    expect(await screen.findByRole('application', { name: 'Pages and audio' })).toBeVisible();
    const books = screen.getByRole('application', { name: 'Books finished' });
    expect(books).toBeVisible();
    const months = within(books).getAllByText(/^[A-Z][a-z]{2}$/);
    expect(months.map((month) => month.textContent).join(' ')).toBe(
      'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'
    );
    expectSummary('0', '0h', '0');
  });

  it('shows annual totals until either chart selects a month, including an empty month', async () => {
    const user = userEvent.setup();
    server.use(
      getInsightsGetTotalsMockHandler(
        buildYearlyTotals([
          { pages: 50, minutes: 10, books: 1 },
          { pages: 1234, minutes: 65, books: 2 },
        ])
      )
    );

    render(<YearlyTotalsChart year={2024} />);

    expect(await screen.findByRole('heading', { name: '2024 Totals' })).toBeVisible();
    expectSummary('1,284', '1h 15m', '3');

    await user.tab();
    expect(await screen.findByRole('heading', { name: 'January Totals' })).toBeVisible();
    expectSummary('50', '0h 10m', '1');

    await user.tab();
    expect(screen.getByRole('application', { name: 'Books finished' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('heading', { name: 'February Totals' })).toBeVisible();
    expectSummary('1,234', '1h 05m', '2');

    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('heading', { name: 'March Totals' })).toBeVisible();
    expectSummary('0', '0h', '0');
  });

  it('omits the minutes for an exact hour of audio', async () => {
    server.use(getInsightsGetTotalsMockHandler(buildYearlyTotals([{ minutes: 60 }])));

    render(<YearlyTotalsChart year={2024} />);

    const audio = await screen.findByRole('group', { name: 'audio' });
    expect(within(audio).getByText('1h')).toBeVisible();
  });
});
