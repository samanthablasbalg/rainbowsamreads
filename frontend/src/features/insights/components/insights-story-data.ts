import { buildYearlyTotals } from '@/test/data-generators';

const year = new Date().getFullYear();
// Each active week shows all four shades, a pages-only day and a minutes-only day.
const week = [
  { pages: 10, minutes: 0 },
  { pages: 25, minutes: 90 },
  { pages: 50, minutes: 45 },
  { pages: 100, minutes: 20 },
  { pages: 0, minutes: 5 },
];
const activeWeeks = [3, 1, 4, 2, 3, 0, 2, 4, 1, 3, 2, 4];

export const recommenderTotals = [
  { recommender: 'Maya', total_books: 8 },
  { recommender: 'Book club', total_books: 5 },
  { recommender: 'Jordan', total_books: 3 },
  { recommender: 'Local library', total_books: 2 },
  { recommender: 'Sam', total_books: 1 },
];

export const readingYear = {
  ...buildYearlyTotals(
    activeWeeks.map((weeks) => ({ pages: 185 * weeks, minutes: 160 * weeks, books: weeks }))
  ),
  days: activeWeeks.flatMap((weeks, month) =>
    Array.from({ length: weeks }, (_, index) =>
      week.map((totals, day) => ({
        logged_on: new Date(Date.UTC(year, month, 1 + index * 7 + day)).toISOString().slice(0, 10),
        ...totals,
      }))
    ).flat()
  ),
};
