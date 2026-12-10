import { AllowedPageSize } from '@/api/generated/readingTracker.schemas';
import { getLibraryPaginationParams, getLastPage } from './library-pagination-query';

describe('getLibraryPaginationParams', () => {
  it.each(Object.values(AllowedPageSize))('accepts the allowed page size %s', (pageSize) => {
    const searchParams = new URLSearchParams(`page=2&page_size=${pageSize}`);

    expect(getLibraryPaginationParams(searchParams)).toEqual({ page: 2, pageSize });
  });

  it.each(['0', '-1', 'abc', '1.5', '', '9007199254740992'])(
    'defaults the invalid page parameter "%s" to page one',
    (page) => {
      expect(getLibraryPaginationParams(new URLSearchParams(`page=${page}`))).toEqual({
        page: 1,
        pageSize: AllowedPageSize.NUMBER_10,
      });
    }
  );
});

describe('getLastPage', () => {
  it('returns the last populated page', () => {
    expect(getLastPage(21, 10)).toBe(3);
  });

  it('keeps an empty collection on page one', () => {
    expect(getLastPage(0, 10)).toBe(1);
  });
});
