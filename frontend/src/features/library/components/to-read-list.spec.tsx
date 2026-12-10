import { server } from '@/test/msw-server';
import { render, screen } from '@/test/render';
import { buildEngagement } from '@/test/data-generators';
import { ToReadList } from './to-read-list';
import { getEngagementsListEngagementsMockHandler } from '@/api/generated/engagements/engagements.msw';

describe('ToReadList', () => {
  it('renders a row per book in the order the API returns them', async () => {
    server.use(
      getEngagementsListEngagementsMockHandler({
        items: [buildEngagement({ title: 'Dune' }), buildEngagement({ title: 'Piranesi' })],
        page: 1,
        page_size: 10,
        total: 2,
        pages: 1,
      })
    );

    render(<ToReadList />);

    expect(await screen.findByRole('listitem', { name: 'Dune' })).toBeVisible();
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Dune', 'Piranesi']);
  });

  it('shows an empty state when there are no books', async () => {
    server.use(
      getEngagementsListEngagementsMockHandler({
        items: [],
        page: 1,
        page_size: 10,
        total: 0,
        pages: 0,
      })
    );

    render(<ToReadList />);

    expect(await screen.findByText('Nothing to read yet')).toBeVisible();
  });
});
