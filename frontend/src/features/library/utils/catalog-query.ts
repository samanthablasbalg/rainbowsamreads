import {
  BooksListBooksPageSize,
  type BooksListBooksParams,
} from '@/api/generated/readingTracker.schemas';

export function getCatalogQueryParams(
  searchParams: URLSearchParams
): Required<BooksListBooksParams> {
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
  const page_size =
    Object.values(BooksListBooksPageSize).find((size) => String(size) === pageSizeParam) ??
    BooksListBooksPageSize.NUMBER_10;

  return { page, page_size };
}

export function getLastPage(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}
