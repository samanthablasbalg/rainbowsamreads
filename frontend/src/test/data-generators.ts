import {
  DatePrecision,
  Format,
  LogUnit,
  ReadingStatus,
  type BookRead,
  type CatalogBookRead,
  type AppPageCatalogBookRead,
  type EngagementRead,
  type FormatTotalsRead,
  type MinuteProgressLogRead,
  type PageProgressLogRead,
  type ReadingTotalsRead,
  type YearlyTotalsRead,
} from '@/api/generated/readingTracker.schemas';
import type { EntryView } from '@/features/reads/utils/entry-view';

export function buildBook({
  title = 'Piranesi',
  ...overrides
}: Partial<BookRead> & { title?: string } = {}): BookRead {
  return {
    id: `book-${title}`,
    title,
    authors: [{ id: 'author-1', name: 'Susanna Clarke' }],
    google_books_id: null,
    default_cover_url: null,
    default_page_count: 272,
    default_audio_minutes: null,
    original_language: null,
    description: null,
    genres: [],
    publication_date: null,
    publication_date_precision: DatePrecision.year,
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
    ...overrides,
  };
}

export function buildCatalogBook({
  title = 'Piranesi',
  ...overrides
}: Partial<CatalogBookRead> & { title?: string } = {}): CatalogBookRead {
  return {
    ...buildBook({ title }),
    engagement: null,
    ...overrides,
  };
}

export function buildCatalogPage(
  items: CatalogBookRead[] = [],
  overrides: Partial<Omit<AppPageCatalogBookRead, 'items'>> = {}
): AppPageCatalogBookRead {
  const pageSize = overrides.page_size ?? 10;
  const total = overrides.total ?? items.length;
  const pages = overrides.pages ?? Math.ceil(total / pageSize);

  return {
    items,
    page: 1,
    ...overrides,
    page_size: pageSize,
    total,
    pages,
  };
}

export function buildEngagement({
  title = 'Piranesi',
  ...overrides
}: Partial<EngagementRead> & { title?: string } = {}): EngagementRead {
  return {
    id: `engagement-${title}`,
    book: buildBook({ title }),
    formats: [Format.print],
    cover_url: null,
    status: ReadingStatus.finished,
    tbr_added_on: '2024-12-01',
    started_on: '2025-01-01',
    finished_on: '2025-03-12',
    abandoned_on: null,
    resume_from_page: 272,
    resume_from_minute: 0,
    frontier_page: 272,
    frontier_minute: 0,
    resume_unit: LogUnit.pages,
    length_pages: 272,
    length_minutes: null,
    completion_pct: 100,
    review: null,
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
    ...overrides,
  };
}

export function buildAudioEngagement({
  title = 'Piranesi',
  ...overrides
}: Partial<EngagementRead> & { title?: string } = {}): EngagementRead {
  return buildEngagement({
    title,
    formats: [Format.audio],
    book: buildBook({ title, default_page_count: null, default_audio_minutes: 600 }),
    resume_unit: LogUnit.minutes,
    length_pages: null,
    length_minutes: 600,
    ...overrides,
  });
}

let createdAtSequence = 0;

function nextCreatedAt(): string {
  createdAtSequence += 1;
  return new Date(Date.UTC(2025, 5, 15, 12, 0, createdAtSequence)).toISOString();
}

export function buildPageLog(overrides: Partial<PageProgressLogRead> = {}): PageProgressLogRead {
  return {
    id: 'log-1',
    engagement_id: 'engagement-Piranesi',
    logged_on: '2025-06-15',
    created_at: nextCreatedAt(),
    new_ground: true,
    note: null,
    type: 'page',
    page_start: 50,
    page_end: 100,
    ...overrides,
  };
}

export function buildMinuteLog(
  overrides: Partial<MinuteProgressLogRead> = {}
): MinuteProgressLogRead {
  return {
    id: 'log-1',
    engagement_id: 'engagement-Piranesi',
    logged_on: '2025-06-15',
    created_at: nextCreatedAt(),
    new_ground: true,
    note: null,
    type: 'minute',
    minute_start: 80,
    minute_end: 125,
    ...overrides,
  };
}

export function buildEntryView(overrides: Partial<EntryView> = {}): EntryView {
  return {
    id: 'log-1',
    dateLabel: 'Sun, Jun 15, 2025',
    dayLabel: 'Jun 15',
    weekdayLabel: 'Sun',
    fromLabel: 'p. 50',
    toLabel: 'p. 100',
    amountLabel: '+50 pp',
    spanLabel: 'New ground, p. 50 to p. 100',
    isNewest: true,
    loggedOn: '2025-06-15',
    isAudio: false,
    start: 50,
    end: 100,
    hasNewGround: true,
    splitAt: 50,
    startPct: 25,
    splitPct: 25,
    endPct: 50,
    coveredPct: 25,
    note: null,
    ...overrides,
  };
}

const emptyFormatTotals = {
  print: 0,
  digital_print: 0,
  digital: 0,
  audio_digital: 0,
  audio: 0,
  audio_print: 0,
};

export function buildFormatTotals(
  counts: Partial<typeof emptyFormatTotals> = {}
): FormatTotalsRead[] {
  return Object.entries({ ...emptyFormatTotals, ...counts }).map(([format, count]) => ({
    format,
    count,
  }));
}

export function buildYearlyTotals(months: Partial<ReadingTotalsRead>[] = []): YearlyTotalsRead {
  const records = Array.from({ length: 12 }, (_, index) => ({
    pages: 0,
    minutes: 0,
    books: 0,
    ...months[index],
  }));
  return {
    days: [],
    months: records,
    year: records.reduce((sum, month) => ({
      pages: sum.pages + month.pages,
      minutes: sum.minutes + month.minutes,
      books: sum.books + month.books,
    })),
  };
}
