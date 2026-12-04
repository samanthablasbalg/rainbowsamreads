import { useBooksListBooksSuspense } from '@/api/generated/books/books';
import { EmptyState } from '@/components/common/empty-state';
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
import { startTransition } from 'react';
import { useSearchParams } from 'react-router';

export function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: data } = useBooksListBooksSuspense({
    page: searchParams.get('page') ? Number(searchParams.get('page')) : 1,
  });

  const pages = data
    ? Array.from({ length: Math.ceil(data.total / data.page_size) }, (_, i) => i + 1)
    : undefined;

  // TODO:
  // - Bust cache when a book is added or removed from the catalog, so that the catalog
  // updates automatically without needing to refresh the page
  // - Only show 5 page numbers at a time, with ellipses for the rest, and make the
  // current page number centered in the list of page numbers when possible
  // - Look at tanstack query example for potentially prefetching the next page?
  return (
    <section>
      <h1 className="sr-only">Catalog</h1>

      {data.items.length === 0 ? (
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
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  disabled={Number(searchParams.get('page')) <= 1}
                  onClick={() => {
                    startTransition(() => {
                      setSearchParams({
                        page: (
                          (searchParams.get('page') ? Number(searchParams.get('page')) : 1) - 1
                        ).toString(),
                      });
                    });
                  }}
                />
              </PaginationItem>
              {pages?.map((pageNum) => (
                <PaginationItem key={pageNum}>
                  <PaginationLink
                    onClick={() => {
                      startTransition(() => {
                        setSearchParams({ page: pageNum.toString() });
                      });
                    }}
                    isActive={
                      pageNum === (searchParams.get('page') ? Number(searchParams.get('page')) : 1)
                    }
                  >
                    {pageNum}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  disabled={
                    Number(searchParams.get('page')) >= Math.ceil(data.total / data.page_size)
                  }
                  onClick={() => {
                    startTransition(() => {
                      setSearchParams({
                        page: (
                          (searchParams.get('page') ? Number(searchParams.get('page')) : 1) + 1
                        ).toString(),
                      });
                    });
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </>
      )}
    </section>
  );
}
