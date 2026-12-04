import { useBooksListBooksSuspense } from '@/api/generated/books/books';
import { EmptyState } from '@/components/common/empty-state';
import { Pending } from '@/components/common/pending';
import { CatalogRow } from './catalog-row';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { useEffect, useRef } from 'react';
import { createSearchParams, Link, useLocation, useSearchParams } from 'react-router';

export function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { key: locationKey } = useLocation();
  const lastValidLocationKey = useRef<string | null>(null);
  const pageParam = searchParams.get('page') ?? '1';
  const requestedPage = Number(pageParam);
  const validPage =
    /^\d+$/.test(pageParam) && Number.isSafeInteger(requestedPage) && requestedPage > 0;
  const page = validPage ? requestedPage : 1;
  const { data, isFetching } = useBooksListBooksSuspense({ page });

  const totalPages = Math.ceil(data.total / data.page_size);
  const lastPage = Math.max(1, totalPages);
  const pageOutOfRange = page > lastPage;

  useEffect(() => {
    if (isFetching) return;

    if (validPage && !pageOutOfRange) {
      lastValidLocationKey.current = locationKey;
      return;
    }

    const fallbackPage = validPage && lastValidLocationKey.current === locationKey ? lastPage : 1;
    setSearchParams(
      (currentParams) => {
        const nextParams = createSearchParams(currentParams);
        nextParams.set('page', String(fallbackPage));
        return nextParams;
      },
      { replace: true }
    );
  }, [isFetching, lastPage, locationKey, pageOutOfRange, setSearchParams, validPage]);

  if (pageOutOfRange) return <Pending />;

  const pages = getPageNumbers(page, totalPages);

  return (
    <section>
      <h1 className="sr-only">Catalog</h1>

      {data.total === 0 ? (
        <EmptyState
          title="No books yet"
          description="Books you add show up here, whether or not you've read them."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3" aria-label="Catalog List" role="list">
            {data.items.map((book) => (
              <CatalogRow key={book.id} book={book} engagement={book.engagement} />
            ))}
          </ul>
          {totalPages > 1 && (
            <Pagination className="mt-6">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    disabled={page <= 1}
                    render={
                      <Link
                        to={{ search: createSearchParams({ page: String(page - 1) }).toString() }}
                      />
                    }
                  />
                </PaginationItem>
                {totalPages > 5 && page > 3 && (
                  <PaginationItem>
                    <PaginationEllipsis />
                  </PaginationItem>
                )}
                {pages.map((pageNum) => (
                  <PaginationItem key={pageNum}>
                    <PaginationLink
                      isActive={pageNum === page}
                      render={
                        <Link
                          to={{ search: createSearchParams({ page: String(pageNum) }).toString() }}
                        />
                      }
                    >
                      {pageNum}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                {totalPages > 5 && page < totalPages - 2 && (
                  <PaginationItem>
                    <PaginationEllipsis />
                  </PaginationItem>
                )}
                <PaginationItem>
                  <PaginationNext
                    disabled={page >= totalPages}
                    render={
                      <Link
                        to={{ search: createSearchParams({ page: String(page + 1) }).toString() }}
                      />
                    }
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      )}
    </section>
  );
}

function getPageNumbers(currentPage: number, totalPages: number): number[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  } else {
    if (currentPage <= 3) {
      return Array.from({ length: 5 }, (_, i) => i + 1);
    } else if (currentPage >= totalPages - 2) {
      return Array.from({ length: 5 }, (_, i) => totalPages - 4 + i);
    } else {
      return Array.from({ length: 5 }, (_, i) => currentPage - 2 + i);
    }
  }
}
