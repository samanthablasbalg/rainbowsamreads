import { useSearchParams } from 'react-router';
import { getLibraryPaginationParams } from '../utils/library-pagination-query';

export function useLibraryPaginationParams() {
  const [searchParams] = useSearchParams();
  const { page, pageSize } = getLibraryPaginationParams(searchParams);

  return { page, pageSize };
}
