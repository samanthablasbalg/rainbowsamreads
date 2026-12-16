import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { render, screen, waitFor, within } from '@/test/render';
import { useLibraryPaginationParams } from '../hooks/use-library-pagination-params';
import { getLastPage } from '../utils/library-pagination-query';
import { LibraryPagination } from './library-pagination';

function CurrentLocation() {
  const location = useLocation();

  return <output aria-label="Current location">{`${location.pathname}${location.search}`}</output>;
}

function PaginationFromUrl({ total }: { total: number }) {
  const { page, pageSize } = useLibraryPaginationParams();

  return (
    <>
      <LibraryPagination
        page={page}
        pageSize={pageSize}
        total={total}
        pages={getLastPage(total, pageSize)}
        isFetching={false}
      />
      <CurrentLocation />
    </>
  );
}

function paginationItemTexts() {
  const pagination = screen.getByRole('navigation', { name: 'pagination' });
  return within(pagination)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

describe('LibraryPagination', () => {
  it('keeps the page size and range controls when there is only one page', () => {
    render(<LibraryPagination page={1} pageSize={10} total={7} pages={1} isFetching={false} />);

    expect(screen.getByRole('combobox', { name: 'Rows per page' })).toHaveTextContent('10');
    expect(screen.getByText('1 - 7 of 7')).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'pagination' })).not.toBeInTheDocument();
  });

  it('resets to page one when the page size changes', async () => {
    const user = userEvent.setup();
    render(<PaginationFromUrl total={53} />, {
      initialEntries: ['/library/catalog?page=2&page_size=10'],
    });

    await user.click(screen.getByRole('combobox', { name: 'Rows per page' }));
    await user.click(await screen.findByRole('option', { name: '20' }));

    expect(screen.getByRole('combobox', { name: 'Rows per page' })).toHaveTextContent('20');
    expect(screen.getByText('1 - 20 of 53')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Current location' })).toHaveTextContent(
      '/library/catalog?page=1&page_size=20'
    );
  });

  it.each([
    {
      name: 'all page numbers when there are five pages',
      page: 3,
      pages: 5,
      expected: ['Previous', '1', '2', '3', '4', '5', 'Next'],
    },
    {
      name: 'a trailing ellipsis near the start',
      page: 2,
      pages: 8,
      expected: ['Previous', '1', '2', '3', '4', '5', 'More pages', 'Next'],
    },
    {
      name: 'a leading ellipsis near the end',
      page: 6,
      pages: 8,
      expected: ['Previous', 'More pages', '4', '5', '6', '7', '8', 'Next'],
    },
    {
      name: 'five page numbers and both ellipses in the middle',
      page: 9,
      pages: 16,
      expected: ['Previous', 'More pages', '7', '8', '9', '10', '11', 'More pages', 'Next'],
    },
  ])('renders $name', ({ page, pages, expected }) => {
    render(
      <LibraryPagination
        page={page}
        pageSize={10}
        total={pages * 10}
        pages={pages}
        isFetching={false}
      />
    );

    expect(paginationItemTexts()).toEqual(expected);
  });

  it('links between pages and disables links at the boundaries', async () => {
    const user = userEvent.setup();
    render(<PaginationFromUrl total={30} />, {
      initialEntries: ['/library/catalog?page=1&page_size=10'],
    });

    const pagination = within(screen.getByRole('navigation', { name: 'pagination' }));
    const firstPagePrevious = pagination.getByRole('link', { name: 'Go to previous page' });
    expect(firstPagePrevious).toHaveAttribute('aria-disabled', 'true');
    expect(firstPagePrevious).not.toHaveAttribute('href');

    const pageTwo = pagination.getByRole('link', { name: '2' });
    expect(pageTwo).toHaveAttribute('href', '/library/catalog?page=2&page_size=10');
    await user.click(pageTwo);
    expect(pagination.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page');

    const next = pagination.getByRole('link', { name: 'Go to next page' });
    expect(next).toHaveAttribute('href', '/library/catalog?page=3&page_size=10');
    await user.click(next);
    expect(pagination.getByRole('link', { name: '3' })).toHaveAttribute('aria-current', 'page');

    const lastPageNext = pagination.getByRole('link', { name: 'Go to next page' });
    expect(lastPageNext).toHaveAttribute('aria-disabled', 'true');
    expect(lastPageNext).not.toHaveAttribute('href');

    const previous = pagination.getByRole('link', { name: 'Go to previous page' });
    expect(previous).toHaveAttribute('href', '/library/catalog?page=2&page_size=10');
    await user.click(previous);
    expect(pagination.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page');
  });

  it('returns to the last page after the available data shrinks', async () => {
    const { rerender } = render(
      <>
        <LibraryPagination page={3} pageSize={10} total={21} pages={3} isFetching={false} />
        <CurrentLocation />
      </>,
      { initialEntries: ['/library/catalog?page=3&page_size=10'] }
    );

    expect(screen.getByRole('status', { name: 'Current location' })).toHaveTextContent(
      '/library/catalog?page=3&page_size=10'
    );

    rerender(
      <>
        <LibraryPagination page={3} pageSize={10} total={20} pages={2} isFetching={false} />
        <CurrentLocation />
      </>
    );

    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Current location' })).toHaveTextContent(
        '/library/catalog?page=2&page_size=10'
      )
    );
  });
});
