import { AllowedPageSize } from '@/api/generated/readingTracker.schemas';
import {
  getLibraryPaginationParams,
  getLastPage,
  resolveLibraryPaginationParams,
} from './library-pagination-query';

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

  it('defaults an unsupported positive integer page size without resetting the page', () => {
    expect(getLibraryPaginationParams(new URLSearchParams('page=2&page_size=100'))).toEqual({
      page: 2,
      pageSize: AllowedPageSize.NUMBER_10,
    });
  });
});

describe('resolveLibraryPaginationParams', () => {
  it('does not redirect missing pagination parameters', () => {
    expect(resolveLibraryPaginationParams(new URLSearchParams())).toEqual({
      params: { page: 1, pageSize: AllowedPageSize.NUMBER_10 },
      redirectSearchParams: null,
    });
  });

  it('resets an invalid page and preserves a valid page size', () => {
    const resolution = resolveLibraryPaginationParams(
      new URLSearchParams('page=nonsense&page_size=20')
    );

    expect(resolution.params).toEqual({ page: 1, pageSize: AllowedPageSize.NUMBER_20 });
    expect(resolution.redirectSearchParams?.toString()).toBe('page=1&page_size=20');
  });

  it.each(['0', '-1', 'nonsense', '1.5', '', '9007199254740992'])(
    'resets the page and page size for the invalid page size "%s"',
    (pageSize) => {
      const resolution = resolveLibraryPaginationParams(
        new URLSearchParams(`page=2&page_size=${pageSize}`)
      );

      expect(resolution.params).toEqual({ page: 1, pageSize: AllowedPageSize.NUMBER_10 });
      expect(resolution.redirectSearchParams?.toString()).toBe('page=1&page_size=10');
    }
  );

  it('preserves the page when replacing an unsupported positive integer page size', () => {
    const resolution = resolveLibraryPaginationParams(new URLSearchParams('page=2&page_size=100'));

    expect(resolution.params).toEqual({ page: 2, pageSize: AllowedPageSize.NUMBER_10 });
    expect(resolution.redirectSearchParams?.toString()).toBe('page=2&page_size=10');
  });
});

describe('getLastPage', () => {
  it('returns the last populated page', () => {
    expect(getLastPage(21, 10)).toBe(3);
  });

  it('keeps an empty collection on page one', () => {
    expect(getLastPage(0, 10)).toBe(1);
  });
});
