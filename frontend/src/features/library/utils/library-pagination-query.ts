import { AllowedPageSize } from '@/api/generated/readingTracker.schemas';

export type LibraryPaginationParams = {
  page: number;
  pageSize: AllowedPageSize;
};

type PaginationResolution = {
  params: LibraryPaginationParams;
  redirectSearchParams: URLSearchParams | null;
};

const defaultPage = 1;
const defaultPageSize = AllowedPageSize.NUMBER_10;

function parsePositiveInteger(value: string | null) {
  if (value === null || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function resolveLibraryPaginationParams(
  searchParams: URLSearchParams
): PaginationResolution {
  const pageParam = searchParams.get('page');
  const requestedPage = parsePositiveInteger(pageParam);

  const pageSizeParam = searchParams.get('page_size');
  const requestedPageSize = parsePositiveInteger(pageSizeParam);
  const pageSizeIsInvalid = pageSizeParam !== null && requestedPageSize === null;
  const page = pageSizeIsInvalid ? defaultPage : (requestedPage ?? defaultPage);
  const pageSize =
    Object.values(AllowedPageSize).find((size) => String(size) === pageSizeParam) ??
    defaultPageSize;

  const redirectSearchParams = new URLSearchParams(searchParams);
  let needsRedirect = false;

  if (pageParam !== null && pageParam !== String(page)) {
    redirectSearchParams.set('page', String(defaultPage));
    needsRedirect = true;
  }

  if (pageSizeParam !== null && pageSizeParam !== String(pageSize)) {
    redirectSearchParams.set('page_size', String(defaultPageSize));
    needsRedirect = true;

    if (pageSizeIsInvalid) {
      redirectSearchParams.set('page', String(defaultPage));
    }
  }

  return {
    params: { page, pageSize },
    redirectSearchParams: needsRedirect ? redirectSearchParams : null,
  };
}

export function getLibraryPaginationParams(searchParams: URLSearchParams): LibraryPaginationParams {
  return resolveLibraryPaginationParams(searchParams).params;
}

export function getLastPage(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}
