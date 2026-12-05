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
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  BooksListBooksPageSize,
  CatalogPageReadPageSize,
} from '@/api/generated/readingTracker.schemas';

export function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();

  const pageParam = searchParams.get('page') ?? '1';
  const pageSizeParam = searchParams.get('page_size');
  const pageSize =
    Object.values(BooksListBooksPageSize).find((size) => String(size) === pageSizeParam) ??
    BooksListBooksPageSize.NUMBER_10;

  const { key: locationKey } = useLocation();
  const lastValidLocationKey = useRef<string | null>(null);

  const requestedPage = Number(pageParam);
  const validPage =
    /^\d+$/.test(pageParam) && Number.isSafeInteger(requestedPage) && requestedPage > 0;
  const page = validPage ? requestedPage : 1;

  const { data, isFetching } = useBooksListBooksSuspense({
    page,
    page_size: pageSize,
  });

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
            <div className="mt-6 flex items-center justify-between gap-4">
              <Field orientation="horizontal" className="w-fit">
                <FieldLabel htmlFor="select-rows-per-page">Rows per page</FieldLabel>
                <Select
                  defaultValue={CatalogPageReadPageSize.NUMBER_10}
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
              <Pagination className="mx-0 w-auto">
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
            </div>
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
