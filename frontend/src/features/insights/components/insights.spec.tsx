import { userEvent } from '@testing-library/user-event';
import { delay } from 'msw';
import {
  getInsightsGetRecommendersMockHandler,
  getInsightsGetTotalsMockHandler,
  getInsightsGetYearsMockHandler,
} from '@/api/generated/insights/insights.msw';
import { buildYearlyTotals } from '@/test/data-generators';
import { server } from '@/test/msw-server';
import { render, screen, within } from '@/test/render';
import { Insights } from './insights';

describe('Insights', () => {
  beforeEach(() => {
    server.use(getInsightsGetRecommendersMockHandler([]));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('uses the local calendar year for the dropdown and totals at the UTC year boundary', async () => {
    vi.stubEnv('TZ', 'America/New_York');
    vi.setSystemTime(new Date('2032-01-01T02:00:00Z'));
    let currentYear: string | null = null;
    let requestedYear: string | null = null;
    server.use(
      getInsightsGetYearsMockHandler(({ request }) => {
        currentYear = new URL(request.url).searchParams.get('current_year');
        return [2031];
      }),
      getInsightsGetTotalsMockHandler(({ request }) => {
        requestedYear = new URL(request.url).searchParams.get('year');
        return buildYearlyTotals();
      })
    );

    render(<Insights />);

    expect(await screen.findByRole('heading', { name: '2031 Totals' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveTextContent('2031');
    expect(currentYear).toBe('2031');
    expect(requestedYear).toBe('2031');
  });

  it('shows current totals while the list of years is still loading', async () => {
    server.use(
      getInsightsGetYearsMockHandler(async () => {
        await delay('infinite');
        return [];
      }),
      getInsightsGetTotalsMockHandler(buildYearlyTotals([{ pages: 32 }]))
    );

    render(<Insights />);

    const pages = await screen.findByRole('group', { name: 'pages' });
    expect(within(pages).getByText('32')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Year' })).toBeDisabled();
  });

  it('offers the full range and updates the totals when selecting a past year or a gap', async () => {
    const user = userEvent.setup();
    const year = new Date().getFullYear();
    const first = year - 3;
    const gap = year - 2;
    server.use(
      getInsightsGetYearsMockHandler([first, gap, year - 1, year]),
      getInsightsGetTotalsMockHandler(({ request }) =>
        new URL(request.url).searchParams.get('year') === String(first)
          ? buildYearlyTotals([{ pages: 72, books: 1 }])
          : buildYearlyTotals()
      )
    );

    render(<Insights />);

    expect(await screen.findByRole('heading', { name: `${year} Totals` })).toBeVisible();
    const dropdown = screen.getByRole('combobox', { name: 'Year' });
    await user.click(dropdown);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      String(first),
      String(gap),
      String(year - 1),
      String(year),
    ]);
    await user.click(await screen.findByRole('option', { name: String(first) }));

    expect(await screen.findByRole('heading', { name: `${first} Totals` })).toBeVisible();
    expect(dropdown).toHaveTextContent(String(first));
    expect(within(screen.getByRole('group', { name: 'pages' })).getByText('72')).toBeVisible();
    expect(screen.getByRole('img', { name: 'January, 1 book' })).toBeVisible();

    await user.click(dropdown);
    await user.click(await screen.findByRole('option', { name: String(gap) }));

    expect(await screen.findByRole('heading', { name: `${gap} Totals` })).toBeVisible();
    expect(within(screen.getByRole('group', { name: 'pages' })).getByText('0')).toBeVisible();
  });
});
