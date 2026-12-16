import { useEngagementsListEngagementsSuspense } from '@/api/generated/engagements/engagements';
import type { ReadingStatus } from '@/api/generated/readingTracker.schemas';
import { EmptyState } from '@/components/common/empty-state';
import { EndedReadRow } from './ended-read-row';
import { useLibraryPaginationParams } from '../hooks/use-library-pagination-params';
import { LibraryPagination } from './library-pagination';

export function EndedReadList({
  status,
  heading,
  emptyTitle,
  emptyDescription,
}: {
  status: ReadingStatus;
  heading: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const pagination = useLibraryPaginationParams();
  const {
    data: { items: engagements, page, page_size, total, pages },
    isFetching,
  } = useEngagementsListEngagementsSuspense({
    status,
    page: pagination.page,
    page_size: pagination.pageSize,
  });

  return (
    <section>
      <h1 className="sr-only">{heading}</h1>

      {total === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <ul className="flex flex-col gap-3" aria-label={`${heading} List`} role="list">
            {engagements.map((engagement) => (
              <EndedReadRow key={engagement.id} engagement={engagement} />
            ))}
          </ul>
          <LibraryPagination
            page={page}
            pageSize={page_size}
            total={total}
            pages={pages}
            isFetching={isFetching}
          />
        </>
      )}
    </section>
  );
}
