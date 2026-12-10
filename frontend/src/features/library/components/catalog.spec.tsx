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
