import { useEngagementsListEngagementsSuspense } from '@/api/generated/engagements/engagements';
import { ReadingStatus } from '@/api/generated/readingTracker.schemas';
import { EmptyState } from '@/components/common/empty-state';
import { ToReadRow } from './to-read-row';
import { LibraryPagination } from './library-pagination';
import { useLibraryPaginationParams } from '../hooks/use-library-pagination-params';

export function ToReadList() {
  const pagination = useLibraryPaginationParams();
  const {
    data: { items: engagements, page, page_size, total, pages },
    isFetching,
  } = useEngagementsListEngagementsSuspense({
    status: ReadingStatus.tbr,
    page: pagination.page,
    page_size: pagination.pageSize,
  });

  return (
    <section>
      <h1 className="sr-only">To Read</h1>

      {total === 0 ? (
        <EmptyState
          title="Nothing to read yet"
          description="Books you want to read will show up here."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3" aria-label="To Read List" role="list">
            {engagements.map((engagement) => (
              <ToReadRow key={engagement.id} engagement={engagement} />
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
