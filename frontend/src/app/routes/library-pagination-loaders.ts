import { getBooksListBooksQueryOptions } from '@/api/generated/books/books';
import { getEngagementsListEngagementsQueryOptions } from '@/api/generated/engagements/engagements';
import type { ReadingStatus } from '@/api/generated/readingTracker.schemas';
import { createLibraryPaginationLoader } from '@/features/library/utils/library-pagination-loader';

export const catalogLoader = createLibraryPaginationLoader((queryClient, { page, pageSize }) =>
  queryClient.query(
    getBooksListBooksQueryOptions({
      page,
      page_size: pageSize,
    })
  )
);

export function engagementShelfLoader(status: ReadingStatus) {
  return createLibraryPaginationLoader((queryClient, { page, pageSize }) =>
    queryClient.query(
      getEngagementsListEngagementsQueryOptions({
        status,
        page,
        page_size: pageSize,
      })
    )
  );
}
