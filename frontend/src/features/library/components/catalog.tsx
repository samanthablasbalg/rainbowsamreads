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

  const totalPages = Math.ceil(data.total / data.page_size);
  const pages = getPageNumbers(
    searchParams.get('page') ? Number(searchParams.get('page')) : 1,
    totalPages
  );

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
          {totalPages > 1 && (
            <Pagination className="mt-6">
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
                {totalPages > 5 && Number(searchParams.get('page')) > 3 && (
                  <PaginationItem>
                    <PaginationEllipsis />
                  </PaginationItem>
                )}
                {pages.map((pageNum) => (
                  <PaginationItem key={pageNum}>
                    <PaginationLink
                      onClick={() => {
                        startTransition(() => {
                          setSearchParams({ page: pageNum.toString() });
                        });
                      }}
                      isActive={
                        pageNum ===
                        (searchParams.get('page') ? Number(searchParams.get('page')) : 1)
                      }
                    >
                      {pageNum}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                {totalPages > 5 && Number(searchParams.get('page')) < totalPages - 2 && (
                  <PaginationItem>
                    <PaginationEllipsis />
                  </PaginationItem>
                )}
                <PaginationItem>
                  <PaginationNext
                    disabled={Number(searchParams.get('page')) >= totalPages}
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
