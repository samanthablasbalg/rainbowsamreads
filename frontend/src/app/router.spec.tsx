import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { getAuthMeMockHandler } from '@/api/generated/auth/auth.msw';
import {
  getBooksGetBookMockHandler,
  getBooksListBookEngagementsMockHandler,
  getBooksListBookRecommendationsMockHandler,
  getBooksListBooksMockHandler,
} from '@/api/generated/books/books.msw';
import {
  getEngagementsGetEngagementMockHandler,
  getEngagementsListEngagementsMockHandler,
  getEngagementsListProgressLogsMockHandler,
} from '@/api/generated/engagements/engagements.msw';
import {
  getInsightsGetRecommendersMockHandler,
  getInsightsGetStreakMockHandler,
  getInsightsGetTotalsMockHandler,
  getInsightsGetYearsMockHandler,
} from '@/api/generated/insights/insights.msw';
import { getRecommendersListRecommendersMockHandler } from '@/api/generated/recommenders/recommenders.msw';
import { destinations } from '@/config/destinations';
import { expectConsoleError } from '@/test/setup';
import { server } from '@/test/msw-server';
import { renderRoute, screen, waitFor, within } from '@/test/render';
import {
  buildBook,
  buildCatalogBook,
  buildCatalogPage,
  buildEngagement,
  buildYearlyTotals,
} from '@/test/data-generators';
import { ReadingStatus, type AllowedPageSize } from '@/api/generated/readingTracker.schemas';

describe('the route tree', () => {
  it('shows the shared pending state while route data loads', async () => {
    const catalogRequested = vi.fn();
    server.use(
      getAuthMeMockHandler(),
      getBooksListBooksMockHandler(async () => {
        catalogRequested();
        await delay('infinite');
        return buildCatalogPage();
      })
    );

    renderRoute('/library/catalog');

    await waitFor(() => expect(catalogRequested).toHaveBeenCalledOnce());
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });

  it.each(destinations)('$to resolves to its own page, not the catch-all', async ({ to }) => {
    server.use(
      getAuthMeMockHandler(),
      getBooksListBooksMockHandler(),
      getEngagementsListEngagementsMockHandler(),
      getInsightsGetStreakMockHandler(),
      getInsightsGetRecommendersMockHandler([]),
      getInsightsGetYearsMockHandler([new Date().getFullYear()]),
      getInsightsGetTotalsMockHandler(buildYearlyTotals())
    );

    renderRoute(to);

    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: 3_000 });
    expect(heading).not.toHaveTextContent('Page not found');
  });

  it('/insights renders the reading chart with the requested totals', async () => {
    server.use(
      getAuthMeMockHandler(),
      getInsightsGetRecommendersMockHandler([]),
      getInsightsGetYearsMockHandler([new Date().getFullYear()]),
      getInsightsGetTotalsMockHandler(buildYearlyTotals([{ minutes: 75 }]))
    );

    renderRoute('/insights');

    expect(await screen.findByRole('heading', { name: 'Reading by month' })).toBeVisible();
    const audio = await screen.findByRole('group', { name: 'audio' });
    expect(within(audio).getByText('1h 15m')).toBeVisible();
  });

  it('/library/catalog renders its book list under the library nav', async () => {
    server.use(
      getAuthMeMockHandler(),
      getBooksListBooksMockHandler(buildCatalogPage([buildCatalogBook({ title: 'Dune' })]))
    );

    renderRoute('/library/catalog');

    expect(await screen.findByRole('heading', { level: 1, name: 'Catalog' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Library' })).toBeVisible();
    expect(await screen.findByRole('listitem', { name: 'Dune' })).toBeVisible();
  });

  it('redirects an out-of-range catalog URL to page 1 before rendering the catalog', async () => {
    const books = Array.from({ length: 45 }, (_, index) =>
      buildCatalogBook({ title: `Book ${index + 1}` })
    );
    const responses: Array<{ page: number; itemCount: number }> = [];

    server.use(
      getAuthMeMockHandler(),
      getBooksListBooksMockHandler(({ request }) => {
        const searchParams = new URL(request.url).searchParams;
        const page = Number(searchParams.get('page') ?? '1');
        const pageSize = Number(searchParams.get('page_size') ?? '10') as AllowedPageSize;
        const start = (page - 1) * pageSize;
        const items = books.slice(start, start + pageSize);

        responses.push({ page, itemCount: items.length });

        return buildCatalogPage(items, {
          page,
          page_size: pageSize,
          total: books.length,
        });
      })
    );

    const { router } = renderRoute('/library/catalog?page=300&page_size=10');

    expect(await screen.findByRole('listitem', { name: 'Book 1' })).toBeVisible();
    expect(router.state.location.search).toBe('?page=1&page_size=10');
    expect(responses).toEqual([
      { page: 300, itemCount: 0 },
      { page: 1, itemCount: 10 },
    ]);
  });

  it('replaces an unsupported library page size with the default', async () => {
    const requestedPageSizes: string[] = [];

    server.use(
      getAuthMeMockHandler(),
      getBooksListBooksMockHandler(({ request }) => {
        requestedPageSizes.push(new URL(request.url).searchParams.get('page_size') ?? '');

        return buildCatalogPage([buildCatalogBook({ title: 'Dune' })], {
          page: 2,
          page_size: 10,
          total: 11,
        });
      })
    );

    const { router } = renderRoute('/library/catalog?page=2&page_size=100');

    expect(await screen.findByRole('listitem', { name: 'Dune' })).toBeVisible();
    expect(router.state.location.search).toBe('?page=2&page_size=10');
    expect(requestedPageSizes).toEqual(['10']);
  });

  it.each(['nonsense', '-10', '1.5', ''])(
    'redirects the invalid library page size "%s" to page 1 with the default page size',
    async (pageSize) => {
      const requests: Array<{ page: number; pageSize: number }> = [];

      server.use(
        getAuthMeMockHandler(),
        getBooksListBooksMockHandler(({ request }) => {
          const searchParams = new URL(request.url).searchParams;
          const page = Number(searchParams.get('page') ?? '1');
          const requestedPageSize = Number(searchParams.get('page_size') ?? '10');

          requests.push({ page, pageSize: requestedPageSize });

          return buildCatalogPage([buildCatalogBook({ title: 'Dune' })], {
            page,
            page_size: 10,
            total: 20,
          });
        })
      );

      const { router } = renderRoute(`/library/catalog?page=2&page_size=${pageSize}`);

      expect(await screen.findByRole('listitem', { name: 'Dune' })).toBeVisible();
      expect(router.state.location.search).toBe('?page=1&page_size=10');
      expect(requests).toEqual([{ page: 1, pageSize: 10 }]);
    }
  );

  it('redirects an out-of-range TBR URL to page 1 before rendering the shelf', async () => {
    const engagements = Array.from({ length: 45 }, (_, index) =>
      buildEngagement({
        title: `Book ${index + 1}`,
        status: ReadingStatus.tbr,
      })
    );
    const requests: Array<{ status: string; page: number; pageSize: number }> = [];

    server.use(
      getAuthMeMockHandler(),
      getEngagementsListEngagementsMockHandler(({ request }) => {
        const searchParams = new URL(request.url).searchParams;
        const status = searchParams.get('status') ?? '';
        const page = Number(searchParams.get('page') ?? '1');
        const pageSize = Number(searchParams.get('page_size') ?? '10') as AllowedPageSize;
        const start = (page - 1) * pageSize;

        requests.push({ status, page, pageSize });

        return {
          items: engagements.slice(start, start + pageSize),
          page,
          page_size: pageSize,
          total: engagements.length,
          pages: Math.ceil(engagements.length / pageSize),
        };
      })
    );

    const { router } = renderRoute('/library/tbr?page=300&page_size=10');

    expect(await screen.findByRole('listitem', { name: 'Book 1' })).toBeVisible();
    expect(router.state.location.search).toBe('?page=1&page_size=10');
    expect(requests).toContainEqual({
      status: ReadingStatus.tbr,
      page: 300,
      pageSize: 10,
    });
    expect(requests).toContainEqual({
      status: ReadingStatus.tbr,
      page: 1,
      pageSize: 10,
    });
  });

  it.each([
    ['/library/tbr', 'To Read', ReadingStatus.tbr],
    ['/library/finished', 'Finished', ReadingStatus.finished],
    ['/library/dnf', 'DNF', ReadingStatus.dnf],
  ])('%s renders its own shelf under the library nav', async (path, title, status) => {
    const requested: string[] = [];

    server.use(
      getAuthMeMockHandler(),
      getEngagementsListEngagementsMockHandler(({ request }) => {
        requested.push(new URL(request.url).searchParams.get('status') ?? '');

        return {
          items: [
            buildEngagement({
              title: 'Dune',
              status,
            }),
          ],
          page: 1,
          page_size: 10,
          total: 1,
          pages: 1,
        };
      })
    );

    renderRoute(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Library' })).toBeVisible();
    expect(await screen.findByRole('listitem', { name: 'Dune' })).toBeVisible();
    expect(requested).toEqual([status]);
  });

  it('/reads/:engagementId renders the read named by the URL', async () => {
    server.use(
      getAuthMeMockHandler(),
      getEngagementsGetEngagementMockHandler(buildEngagement()),
      getEngagementsListProgressLogsMockHandler([])
    );

    renderRoute('/reads/engagement-Piranesi');

    expect(await screen.findByRole('heading', { level: 1, name: 'Piranesi' })).toBeVisible();
  });

  it('/books/:bookId renders the book named by the URL', async () => {
    server.use(
      getAuthMeMockHandler(),
      getBooksGetBookMockHandler(buildBook()),
      getBooksListBookEngagementsMockHandler([]),
      getBooksListBookRecommendationsMockHandler([]),
      getRecommendersListRecommendersMockHandler([])
    );

    renderRoute('/books/book-Piranesi');

    expect(await screen.findByRole('heading', { level: 1, name: 'Piranesi' })).toBeVisible();
  });

  it('replaces an unknown book with the error boundary rather than a broken page', async () => {
    expectConsoleError('Request failed with status code 404', '<BookDetail>');
    server.use(
      getAuthMeMockHandler(),
      getBooksListBookEngagementsMockHandler([]),
      http.get('*/api/books/:bookId', () => new HttpResponse(null, { status: 404 }))
    );

    renderRoute('/books/missing');

    expect(await screen.findByRole('alert')).toBeVisible();
  });

  it('replaces a failed shelf with the error boundary and keeps the library nav', async () => {
    expectConsoleError('Request failed with status code 500', '<Catalog>');
    server.use(
      getAuthMeMockHandler(),
      http.get('*/api/books', () => new HttpResponse(null, { status: 500 }))
    );

    renderRoute('/library/catalog');

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Library' })).toBeVisible();
  });

  it('recovers a failed shelf in place when Try again is pressed', async () => {
    expectConsoleError('Request failed with status code 500', '<Catalog>');
    let attempts = 0;
    server.use(
      getAuthMeMockHandler(),
      getEngagementsListEngagementsMockHandler(),
      http.get('*/api/books', () => {
        attempts += 1;
        return attempts === 1
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json(buildCatalogPage());
      })
    );

    renderRoute('/library/catalog');

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('No books yet')).toBeVisible();
  });

  it.each(['recommendations', 'recommenders'])(
    'replaces failed %s with the error boundary and retries the request',
    async (failedRead) => {
      const user = userEvent.setup();
      expectConsoleError('Request failed with status code 500', '<BookMetadata>');
      let attempts = 0;
      const response = () => {
        attempts += 1;
        return attempts === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([]);
      };

      server.use(
        getAuthMeMockHandler(),
        getBooksGetBookMockHandler(buildBook()),
        getBooksListBookEngagementsMockHandler([]),
        http.get('*/api/books/:bookId/recommendations', () =>
          failedRead === 'recommendations' ? response() : HttpResponse.json([])
        ),
        http.get('*/api/recommenders/', () =>
          failedRead === 'recommenders' ? response() : HttpResponse.json([])
        )
      );

      renderRoute('/books/book-Piranesi');

      await user.click(await screen.findByRole('button', { name: 'Try again' }));

      expect(await screen.findByRole('combobox', { name: 'Recommender' })).toBeVisible();
      expect(attempts).toBe(2);
    }
  );

  it('/library redirects to tbr', async () => {
    server.use(getAuthMeMockHandler(), getEngagementsListEngagementsMockHandler());

    renderRoute('/library');

    expect(await screen.findByRole('heading', { level: 1, name: 'To Read' })).toBeVisible();
  });
});
