import { getEngagementsListEngagementsMockHandler } from '@/api/generated/engagements/engagements.msw';
import { ReadingStatus } from '@/api/generated/readingTracker.schemas';
import { server } from '@/test/msw-server';
import { render, screen } from '@/test/render';
import { buildEngagement } from '@/test/data-generators';
import { EndedReadList } from './ended-read-list';

function renderShelf(status: ReadingStatus = ReadingStatus.finished) {
  return render(
    <EndedReadList
      status={status}
      heading="Finished"
      emptyTitle="Nothing finished yet"
      emptyDescription="Books you finish reading show up here."
    />
  );
}

describe('EndedReadList', () => {
  it('renders a row per engagement in the order the API returns them', async () => {
    server.use(
      getEngagementsListEngagementsMockHandler({
        items: [buildEngagement({ title: 'Dune' }), buildEngagement({ title: 'Piranesi' })],
        page: 1,
        page_size: 10,
        total: 2,
        pages: 1,
      })
    );

    renderShelf();

    expect(await screen.findByRole('listitem', { name: 'Dune' })).toBeVisible();
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Dune', 'Piranesi']);
  });

  it('shows the empty state it was given when there are no engagements', async () => {
    server.use(
      getEngagementsListEngagementsMockHandler({
        items: [],
        page: 1,
        page_size: 10,
        total: 0,
        pages: 0,
      })
    );

    renderShelf();

    expect(await screen.findByText('Nothing finished yet')).toBeVisible();
  });
});
