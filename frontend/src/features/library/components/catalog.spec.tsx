import userEvent from '@testing-library/user-event';
import {
  getBooksDeleteBookMockHandler,
  getBooksListBooksMockHandler,
} from '@/api/generated/books/books.msw';
import { server } from '@/test/msw-server';
import { render, screen, waitFor, within } from '@/test/render';
import { buildCatalogBook, buildCatalogPage } from '@/test/data-generators';
import { CatalogPageReadPageSize } from '@/api/generated/readingTracker.schemas';
import { Catalog } from './catalog';

describe('Catalog', () => {
  describe('rendering', () => {
    it('renders a row per book in the order the API returns them', async () => {
      server.use(
        getBooksListBooksMockHandler(
          buildCatalogPage([
            buildCatalogBook({ title: 'Dune' }),
            buildCatalogBook({ title: 'Piranesi' }),
          ])
        )
      );

      render(<Catalog />);

      const bookList = await screen.findByRole('list', { name: 'Catalog List' });
      const rows = within(bookList).getAllByRole('listitem');
      expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Dune', 'Piranesi']);
    });

    it('shows an empty state when there are no books', async () => {
      server.use(getBooksListBooksMockHandler(buildCatalogPage([])));

      render(<Catalog />);

      expect(await screen.findByText('No books yet')).toBeVisible();
    });

    it('keeps a heading in the accessibility tree', async () => {
      server.use(getBooksListBooksMockHandler(buildCatalogPage([])));

      render(<Catalog />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Catalog' })).toBeInTheDocument();
    });
  });

  describe('pagination controls', () => {
    it('does not render pagination controls when there are ten or fewer books', async () => {
      const titles = Array.from(
        { length: 7 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />);

      expect(await screen.findByRole('list', { name: 'Catalog List' })).toBeVisible();
      expect(screen.queryByRole('navigation', { name: 'pagination' })).not.toBeInTheDocument();
    });

    it('renders pagination controls when there are more than ten books', async () => {
      const titles = Array.from(
        { length: 73 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />);

      expect(await screen.findByRole('list', { name: 'Catalog List' })).toBeVisible();
      const pagination = await screen.findByRole('navigation', { name: 'pagination' });
      expect(pagination).toBeVisible();
      expect(within(pagination).getByRole('link', { name: '1' })).toHaveAttribute(
        'aria-current',
        'page'
      );
    });

    it('renders page size controls even when pagination controls disappear', async () => {
      const user = userEvent.setup();
      const titles = Array.from(
        { length: 13 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const searchParams = new URL(request.url).searchParams;
          const page = Number(searchParams.get('page') ?? '1');
          const requestedPageSize = Number(
            searchParams.get('page_size') ?? '10'
          ) as CatalogPageReadPageSize;
          const start = (page - 1) * requestedPageSize;

          return buildCatalogPage(books.slice(start, start + requestedPageSize), {
            page,
            page_size: requestedPageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />);

      const catalogList = await screen.findByRole('list', { name: 'Catalog List' });
      const pageSizeSelect = await screen.findByRole('combobox', { name: 'Rows per page' });
      expect(catalogList.childElementCount).toBe(10);
      expect(pageSizeSelect.textContent).toBe('10');
      await user.click(pageSizeSelect);
      await user.click(await screen.findByRole('option', { name: '20' }));
      await waitFor(() => {
        expect(within(catalogList).getAllByRole('listitem')).toHaveLength(13);
      });
      expect(pageSizeSelect.textContent).toBe('20');
      expect(screen.queryByRole('navigation', { name: 'pagination' })).not.toBeInTheDocument();
    });

    it.each(Object.values(CatalogPageReadPageSize))(
      'requests expected page size when the page parameter is "%s"',
      async (pageSize) => {
        const titles = Array.from(
          { length: 53 },
          (_, index) => `book ${String(index + 1).padStart(2, '0')}`
        );
        const books = titles.map((title) => buildCatalogBook({ title }));

        server.use(
          getBooksListBooksMockHandler(({ request }) => {
            const searchParams = new URL(request.url).searchParams;
            const page = Number(searchParams.get('page') ?? '1');
            const requestedPageSize = Number(
              searchParams.get('page_size') ?? '10'
            ) as CatalogPageReadPageSize;
            const start = (page - 1) * requestedPageSize;

            return buildCatalogPage(books.slice(start, start + requestedPageSize), {
              page,
              page_size: requestedPageSize,
              total: books.length,
            });
          })
        );

        render(<Catalog />, { initialEntries: [`/?page_size=${pageSize}`] });
        const pageSizeSelect = await screen.findByRole('combobox', { name: 'Rows per page' });
        expect(pageSizeSelect.textContent).toBe(pageSize.toString());
        expect(await screen.findByText(`1 - ${pageSize} of ${books.length}`)).toBeVisible();
        const bookList = await screen.findByRole('list', { name: 'Catalog List' });
        expect(within(bookList).getAllByRole('listitem')).toHaveLength(pageSize);
      }
    );

    it('does not show ellipses when there are fewer than five pages', async () => {
      const titles = Array.from(
        { length: 43 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />, { initialEntries: ['/?page=3'] });

      const pagination = await screen.findByRole('navigation', { name: 'pagination' });
      expect(within(pagination).queryByText('More pages')).not.toBeInTheDocument();
      const paginationItems = within(pagination).getAllByRole('listitem');
      const itemTexts = paginationItems.map((item) => item.textContent);
      expect(itemTexts).toEqual(['Previous', '1', '2', '3', '4', '5', 'Next']);
    });

    it('renders a trailing ellipsis when there are more pages ahead of the current page', async () => {
      const titles = Array.from(
        { length: 73 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />, { initialEntries: ['/?page=2'] });

      const pagination = await screen.findByRole('navigation', { name: 'pagination' });
      const paginationItems = within(pagination).getAllByRole('listitem');
      const itemTexts = paginationItems.map((item) => item.textContent);
      expect(itemTexts).toEqual(['Previous', '1', '2', '3', '4', '5', 'More pages', 'Next']);
    });

    it('renders a leading ellipsis when there are more pages earlier than the current page', async () => {
      const titles = Array.from(
        { length: 73 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />, { initialEntries: ['/?page=6'] });

      const pagination = await screen.findByRole('navigation', { name: 'pagination' });
      const paginationItems = within(pagination).getAllByRole('listitem');
      // Map over them to get an array of strings
      const itemTexts = paginationItems.map((item) => item.textContent);

      expect(itemTexts).toEqual(['Previous', 'More pages', '4', '5', '6', '7', '8', 'Next']);
    });

    it('only shows five page numbers when the current page is in the middle', async () => {
      const titles = Array.from(
        { length: 153 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />, { initialEntries: ['/?page=9'] });

      const pagination = await screen.findByRole('navigation', { name: 'pagination' });
      const paginationItems = within(pagination).getAllByRole('listitem');
      // Map over them to get an array of strings
      const itemTexts = paginationItems.map((item) => item.textContent);

      expect(itemTexts).toEqual([
        'Previous',
        'More pages',
        '7',
        '8',
        '9',
        '10',
        '11',
        'More pages',
        'Next',
      ]);
    });
  });

  describe('pagination behavior', () => {
    it('links to catalog pages and loads the linked page on click', async () => {
      const user = userEvent.setup();
      const pageSize = 10;
      const pageTitles = new Map([
        [0, 'Dune'],
        [10, 'Piranesi'],
        [20, 'Kindred'],
      ]);
      const books = Array.from({ length: 30 }, (_, index) =>
        buildCatalogBook({ title: pageTitles.get(index) ?? `Book ${index + 1}` })
      );

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const searchParams = new URL(request.url).searchParams;
          const page = Number(searchParams.get('page') ?? '1');
          const requestedPageSize = Number(
            searchParams.get('page_size') ?? '10'
          ) as CatalogPageReadPageSize;
          const start = (page - 1) * requestedPageSize;

          return buildCatalogPage(books.slice(start, start + requestedPageSize), {
            page,
            page_size: requestedPageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />, {
        initialEntries: [`/library/catalog?page=1&page_size=${pageSize}`],
      });

      const pagination = within(await screen.findByRole('navigation', { name: 'pagination' }));
      const firstPagePrevious = pagination.getByRole('link', { name: 'Go to previous page' });
      expect(firstPagePrevious).toHaveAttribute('aria-disabled', 'true');
      expect(firstPagePrevious).not.toHaveAttribute('href');

      const pageTwo = pagination.getByRole('link', { name: '2' });
      expect(pageTwo).toHaveAttribute('href', '/library/catalog?page=2&page_size=10');
      await user.click(pageTwo);
      expect(await screen.findByRole('listitem', { name: 'Piranesi' })).toBeVisible();

      const next = pagination.getByRole('link', { name: 'Go to next page' });
      expect(next).toHaveAttribute('href', '/library/catalog?page=3&page_size=10');
      await user.click(next);
      expect(await screen.findByRole('listitem', { name: 'Kindred' })).toBeVisible();

      const lastPageNext = pagination.getByRole('link', { name: 'Go to next page' });
      expect(lastPageNext).toHaveAttribute('aria-disabled', 'true');
      expect(lastPageNext).not.toHaveAttribute('href');

      const previous = pagination.getByRole('link', { name: 'Go to previous page' });
      expect(previous).toHaveAttribute('href', '/library/catalog?page=2&page_size=10');
      await user.click(previous);
      expect(await screen.findByRole('listitem', { name: 'Piranesi' })).toBeVisible();
    });

    it('navigates to the correct page when a query param is manually set', async () => {
      const titles = Array.from(
        { length: 53 },
        (_, index) => `book ${String(index + 1).padStart(2, '0')}`
      );
      const books = titles.map((title) => buildCatalogBook({ title }));
      const pageSize = 10;

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
          const start = (page - 1) * pageSize;

          return buildCatalogPage(books.slice(start, start + pageSize), {
            page,
            page_size: pageSize,
            total: books.length,
          });
        })
      );

      render(<Catalog />, { initialEntries: ['/?page=2'] });

      const pagination = within(await screen.findByRole('navigation', { name: 'pagination' }));
      expect(pagination.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page');
      const bookList = await screen.findByRole('list', { name: 'Catalog List' });
      const rows = within(bookList).getAllByRole('listitem');
      expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(
        Array.from({ length: 10 }, (_, index) => `book ${String(index + 11).padStart(2, '0')}`)
      );
    });

    it.each(['0', '-1', 'abc', '1.5', '', '9007199254740992'])(
      'requests page 1 when the page parameter is "%s"',
      async (invalidPage) => {
        const titles = Array.from(
          { length: 53 },
          (_, index) => `book ${String(index + 1).padStart(2, '0')}`
        );
        const books = titles.map((title) => buildCatalogBook({ title }));
        const pageSize = 10;

        server.use(
          getBooksListBooksMockHandler(({ request }) => {
            const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
            const start = (page - 1) * pageSize;

            return buildCatalogPage(books.slice(start, start + pageSize), {
              page,
              page_size: pageSize,
              total: books.length,
            });
          })
        );

        render(<Catalog />, { initialEntries: [`/?page=${invalidPage}`] });

        const pagination = within(await screen.findByRole('navigation', { name: 'pagination' }));
        expect(pagination.getByRole('link', { name: '1' })).toHaveAttribute('aria-current', 'page');
      }
    );

    it('returns to the previous page after deleting the only book on the last page', async () => {
      const user = userEvent.setup();
      const pageSize = 10;
      const earlierBooks = Array.from({ length: pageSize * 2 }, (_, index) =>
        buildCatalogBook({ title: `Book ${index + 1}` })
      );
      const lastBook = buildCatalogBook({ title: 'Piranesi' });
      let books = [...earlierBooks, lastBook];
      const responses: Array<{ page: number; pageSize: number; itemCount: number }> = [];

      server.use(
        getBooksListBooksMockHandler(({ request }) => {
          const searchParams = new URL(request.url).searchParams;
          const page = Number(searchParams.get('page') ?? '1');
          const requestedPageSize = Number(
            searchParams.get('page_size') ?? '10'
          ) as CatalogPageReadPageSize;
          const start = (page - 1) * requestedPageSize;
          const items = books.slice(start, start + requestedPageSize);

          responses.push({ page, pageSize: requestedPageSize, itemCount: items.length });

          return buildCatalogPage(items, {
            page,
            page_size: requestedPageSize,
            total: books.length,
          });
        }),
        getBooksDeleteBookMockHandler(({ params }) => {
          books = books.filter((book) => book.id !== params.bookId);
        })
      );

      render(<Catalog />, { initialEntries: [`/?page=3&page_size=${pageSize}`] });

      const pagination = await screen.findByRole('navigation', { name: 'pagination' });
      expect(within(pagination).getByRole('link', { name: '3' })).toHaveAttribute(
        'aria-current',
        'page'
      );
      const bookList = await screen.findByRole('list', { name: 'Catalog List' });
      const rows = within(bookList).getAllByRole('listitem');
      expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Piranesi']);

      await user.click(await screen.findByRole('button', { name: 'More actions for Piranesi' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Delete Piranesi' }));
      await user.click(await screen.findByRole('button', { name: 'Delete' }));

      expect(await screen.findByRole('listitem', { name: 'Book 11' })).toBeVisible();
      const previousPagePagination = screen.getByRole('navigation', { name: 'pagination' });
      expect(within(previousPagePagination).getByRole('link', { name: '2' })).toHaveAttribute(
        'aria-current',
        'page'
      );
      expect(screen.queryByText('No books yet')).not.toBeInTheDocument();
      await waitFor(() =>
        expect(responses).toEqual([
          { page: 3, pageSize, itemCount: 1 },
          { page: 3, pageSize, itemCount: 0 },
          { page: 2, pageSize, itemCount: 10 },
        ])
      );
    });
  });
});
