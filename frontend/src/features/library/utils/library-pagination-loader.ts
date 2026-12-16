import {
  getLastPage,
  resolveLibraryPaginationParams,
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

function redirectWithSearchParams(url: URL, searchParams: URLSearchParams) {
  return redirect(`${url.pathname}?${searchParams.toString()}`);
}

export function createLibraryPaginationLoader(loadPage: LoadPage): LoaderFunction {
  return async ({ request, context }) => {
    const url = new URL(request.url);
    const { params, redirectSearchParams } = resolveLibraryPaginationParams(url.searchParams);

    if (redirectSearchParams !== null) {
      return redirectWithSearchParams(url, redirectSearchParams);
    }

    const queryClient = context.get(queryClientContext);

    const data = await loadPage(queryClient, params).catch(() => null);

    if (data === null) return null;

    if (params.page > getLastPage(data.total, data.page_size)) {
      url.searchParams.set('page', '1');
      return redirectWithSearchParams(url, url.searchParams);
    }

    return null;
  };
}
