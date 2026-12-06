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
import { useEffect } from 'react';
import { createSearchParams, Link, useSearchParams } from 'react-router';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CatalogPageReadPageSize } from '@/api/generated/readingTracker.schemas';
import { getCatalogQueryParams, getLastPage } from '@/features/library/utils/catalog-query';

export function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { page, page_size: pageSize } = getCatalogQueryParams(searchParams);

  const { data, isFetching } = useBooksListBooksSuspense(
    { page, page_size: pageSize },
    { query: { refetchOnMount: false } }
  );

  const totalPages = Math.ceil(data.total / data.page_size);
  const lastPage = getLastPage(data.total, data.page_size);
  const pageOutOfRange = page > lastPage;

  useEffect(() => {
    if (isFetching || !pageOutOfRange) return;

    setSearchParams(
      (currentParams) => {
        const nextParams = createSearchParams(currentParams);
        nextParams.set('page', String(lastPage));
        return nextParams;
      },
      { replace: true }
    );
  }, [isFetching, lastPage, pageOutOfRange, setSearchParams]);

  if (pageOutOfRange) return <Pending />;

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, data.total);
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
          <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex w-full items-center justify-between gap-3 md:w-auto md:justify-start">
              <Field orientation="horizontal" className="w-fit">
                <FieldLabel htmlFor="select-rows-per-page">Rows per page</FieldLabel>
                <Select
                  value={pageSize}
                  onValueChange={(value) => {
                    setSearchParams(
                      (currentParams) => {
                        const nextParams = createSearchParams(currentParams);
                        nextParams.set('page_size', String(value));
                        nextParams.set('page', '1');
                        return nextParams;
                      },
                      { replace: true }
                    );
                  }}
                >
                  <SelectTrigger className="w-20" id="select-rows-per-page">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectGroup>
                      {Object.values(CatalogPageReadPageSize).map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <span className="shrink-0 whitespace-nowrap text-sm text-muted-foreground">
                {rangeStart} - {rangeEnd} of {data.total}
              </span>
            </div>
            {totalPages > 1 && (
              <Pagination className="mx-0 w-full md:w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      disabled={page <= 1}
                      render={
                        <Link
                          to={{
                            search: createSearchParams({
                              page: String(page - 1),
                              page_size: String(pageSize),
                            }).toString(),
                          }}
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
                            to={{
                              search: createSearchParams({
                                page: String(pageNum),
                                page_size: String(pageSize),
                              }).toString(),
                            }}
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
                          to={{
                            search: createSearchParams({
                              page: String(page + 1),
                              page_size: String(pageSize),
                            }).toString(),
                          }}
                        />
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </div>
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
