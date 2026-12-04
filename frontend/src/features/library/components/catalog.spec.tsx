import { getBooksListBooksMockHandler } from '@/api/generated/books/books.msw';
import { server } from '@/test/msw-server';
import { render, screen, within } from '@/test/render';
import { buildCatalogBook, buildCatalogPage } from '@/test/data-generators';
import { Catalog } from './catalog';

describe('Catalog', () => {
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

  it('renders pagination controls when there are more than ten books', async () => {
    const titles = Array.from(
      { length: 53 },
      (_, index) => `book ${String(index + 1).padStart(2, '0')}`
    );
    server.use(
      getBooksListBooksMockHandler(
        buildCatalogPage(titles.map((title) => buildCatalogBook({ title })))
      )
    );

    render(<Catalog />);

    const pagination = await screen.findByRole('navigation', { name: 'pagination' });
    const pageItems = within(pagination).getAllByRole('button');
    expect(pageItems.length).toEqual(8); // five pages + previous + next + ellipsis
    expect(within(pagination).getByText('1')).toHaveAttribute('aria-current', 'page');
  });

  it('shows an empty state when there are no books', async () => {
    server.use(getBooksListBooksMockHandler(buildCatalogPage([])));

    render(<Catalog />);

    expect(await screen.findByText('No books yet')).toBeVisible();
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

    const pagination = await screen.findByRole('navigation', { name: 'pagination' });
    expect(within(pagination).getByText('2')).toHaveAttribute('aria-current', 'page');
    const bookList = await screen.findByRole('list', { name: 'Catalog List' });
    const rows = within(bookList).getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(
      Array.from({ length: 10 }, (_, index) => `book ${String(index + 11).padStart(2, '0')}`)
    );
  });

  it('keeps a heading in the accessibility tree', async () => {
    server.use(getBooksListBooksMockHandler(buildCatalogPage([])));

    render(<Catalog />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Catalog' })).toBeInTheDocument();
  });
});
