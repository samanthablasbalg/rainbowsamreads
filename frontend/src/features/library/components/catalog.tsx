import { useBooksListBooksSuspense } from '@/api/generated/books/books';
import { EmptyState } from '@/components/common/empty-state';
import { CatalogRow } from './catalog-row';

import { LibraryPagination } from './library-pagination';
import { useLibraryPaginationParams } from '../hooks/use-library-pagination-params';

export function Catalog() {
  const pagination = useLibraryPaginationParams();

  const {
    data: { items, page, page_size, total, pages },
    isFetching,
  } = useBooksListBooksSuspense(
    { page: pagination.page, page_size: pagination.pageSize },
    { query: { refetchOnMount: false } }
  );

  return (
    <section>
      <h1 className="sr-only">Catalog</h1>

      {total === 0 ? (
        <EmptyState
          title="No books yet"
          description="Books you add show up here, whether or not you've read them."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3" aria-label="Catalog List" role="list">
            {items.map((book) => (
              <CatalogRow key={book.id} book={book} engagement={book.engagement} />
            ))}
          </ul>
          <LibraryPagination
            page={page}
            pageSize={page_size}
            total={total}
            pages={pages}
            isFetching={isFetching}
          />
        </>
      )}
    </section>
  );
}
