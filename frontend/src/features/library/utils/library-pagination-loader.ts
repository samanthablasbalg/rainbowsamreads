import {
  getLibraryPaginationParams,
  getLastPage,
  type LibraryPaginationParams,
} from '@/features/library/utils/library-pagination-query';
import { queryClientContext } from '@/lib/query-client';
import type { QueryClient } from '@tanstack/react-query';
import { redirect, type LoaderFunction } from 'react-router';

type PageMetadata = {
  total: number;
  page_size: number;
};

type LoadPage = (
  queryClient: QueryClient,
  pagination: LibraryPaginationParams
) => Promise<PageMetadata>;

function redirectToFirstPage(url: URL) {
  url.searchParams.set('page', '1');
  return redirect(`${url.pathname}?${url.searchParams.toString()}`);
}

export function createLibraryPaginationLoader(loadPage: LoadPage): LoaderFunction {
  return async ({ request, context }) => {
    const url = new URL(request.url);
    const params = getLibraryPaginationParams(url.searchParams);
    const pageParam = url.searchParams.get('page');

    if (pageParam !== null && pageParam !== String(params.page)) {
      return redirectToFirstPage(url);
    }

    const queryClient = context.get(queryClientContext);

    const data = await loadPage(queryClient, params).catch(() => null);

    if (data === null) return null;

    if (params.page > getLastPage(data.total, data.page_size)) {
      return redirectToFirstPage(url);
    }

    return null;
  };
}
