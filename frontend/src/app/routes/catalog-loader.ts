import { getBooksListBooksQueryOptions } from '@/api/generated/books/books';
import {
  getLibraryPaginationParams,
  getLastPage,
} from '@/features/library/utils/library-pagination-query';
import { queryClientContext } from '@/lib/query-client';
import { redirect, type LoaderFunctionArgs } from 'react-router';

function redirectToFirstPage(url: URL) {
  url.searchParams.set('page', '1');
  return redirect(`${url.pathname}?${url.searchParams.toString()}`);
}

export async function catalogLoader({ request, context }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const params = getLibraryPaginationParams(url.searchParams);
  const pageParam = url.searchParams.get('page');

  if (pageParam !== null && pageParam !== String(params.page)) {
    return redirectToFirstPage(url);
  }

  const queryClient = context.get(queryClientContext);
  const data = await queryClient
    .query(getBooksListBooksQueryOptions({ page: params.page, page_size: params.pageSize }))
    .catch(() => null);

  // Catalog's content boundary owns request failures and retries. The loader only
  // canonicalizes the URL when it has enough data to prove the page is invalid.
  if (data === null) return null;

  if (params.page > getLastPage(data.total, data.page_size)) {
    return redirectToFirstPage(url);
  }

  return null;
}
