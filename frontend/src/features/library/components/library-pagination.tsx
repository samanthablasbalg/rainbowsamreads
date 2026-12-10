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
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

import { AllowedPageSize } from '@/api/generated/readingTracker.schemas';
import { getLastPage } from '../utils/library-pagination-query';
import { createSearchParams, Link, useSearchParams } from 'react-router';
import { Pending } from '@/components/common/pending';
import { useEffect } from 'react';

export function LibraryPagination({
  page,
  pageSize,
  total,
  pages,
  isFetching,
}: {
  page: number;
  pageSize: number;
  total: number;
  pages: number;
  isFetching: boolean;
}) {
  const [, setSearchParams] = useSearchParams();
  const lastPage = getLastPage(total, pageSize);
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
  const rangeEnd = Math.min(page * pageSize, total);
  const pageList = getPageNumbers(page, pages);

  return (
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
                {Object.values(AllowedPageSize).map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <span className="shrink-0 whitespace-nowrap text-sm text-muted-foreground">
          {rangeStart} - {rangeEnd} of {total}
        </span>
      </div>
      {pages > 1 && (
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
            {pages > 5 && page > 3 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
            {pageList.map((pageNum) => (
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
            {pages > 5 && page < pages - 2 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
            <PaginationItem>
              <PaginationNext
                disabled={page >= pages}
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
