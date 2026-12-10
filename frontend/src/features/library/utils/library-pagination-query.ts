import { AllowedPageSize } from '@/api/generated/readingTracker.schemas';

export type LibraryPaginationParams = {
  page: number;
  pageSize: AllowedPageSize;
};

export function getLibraryPaginationParams(
  searchParams: URLSearchParams
): Required<LibraryPaginationParams> {
  const pageParam = searchParams.get('page');
  const requestedPage = Number(pageParam);
  const page =
    pageParam !== null &&
    /^\d+$/.test(pageParam) &&
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0
      ? requestedPage
      : 1;

  const pageSizeParam = searchParams.get('page_size');
  const pageSize =
    Object.values(AllowedPageSize).find((size) => String(size) === pageSizeParam) ??
    AllowedPageSize.NUMBER_10;

  return { page, pageSize };
}

export function getLastPage(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}
