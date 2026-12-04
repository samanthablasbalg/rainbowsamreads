# A small page can still scan the table

A page can contain ten books while PostgreSQL scans thousands of engagements. Statement count, the
IDs sent in follow-up queries, and the rows PostgreSQL reads each describe a different part of the
request. The Catalog experiment made that distinction concrete by keeping the requested page fixed
while growing the data elsewhere.

## Historical context

This came out of
[Catalog pagination issue #365](https://github.com/samanthablasbalg/rainbowsamreads/issues/365). The
learner expected a StoryGraph import to add roughly 1,700–1,900 books and engagements and wanted to
know which database work mattered before inviting beta users to import their own histories. The
baseline for the experiment was
[`4daf56d`](https://github.com/samanthablasbalg/rainbowsamreads/commit/4daf56d6de8ec4f9a5d32a09c0de1e36b674adf8),
which already limited the response to a page and had a query-count test that grew the catalog past
one page.

The experiment ran the Catalog handler under the restricted app role with synthetic reading
histories for two readers. It compared pages 1 and 50 at 1,000 and 10,000 books. All 9,000 added
titles sorted after both measured pages, and the runner checked that the books and representative
engagements returned by each page stayed the same.

## What the fixed page revealed

Page 1 contained books 1–10 in both runs. Only books 4 and 8 had engagements visible to the
requesting reader, one each. The total engagement table naturally grew when books were added. The
useful comparison was that the **two candidates for page 1 stayed fixed**, while the original query
did more work to find them.

| Query shape                                                                     | What PostgreSQL did as the catalog grew                                                                                                    |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Original query chose a representative across the catalog before taking the page | The engagement scan grew from 883 to 8,833 rows. The sort grew from 383 to 3,833 eligible rows on both pages.                              |
| A CTE selected page book IDs first                                              | Only two candidates on page 1 and five on page 50 reached the sort. The scan still read the engagement table before filtering by page IDs. |
| A lateral join looked up each page book with a full reader-and-book index       | PostgreSQL used ten indexed lookups per page at both catalog sizes.                                                                        |

The CTE change was useful because it restricted which engagements could be ranked. The plan showed
where that restriction took effect: PostgreSQL still scanned the table to find the rows to pass into
the sort. The two stages are recorded in
[`436b284`](https://github.com/samanthablasbalg/rainbowsamreads/commit/436b284501c04da587092f69e72cb9dca8bd7fa6)
and
[`b4e0642`](https://github.com/samanthablasbalg/rainbowsamreads/commit/b4e0642a5709513db73e9ee85fbcd446060c0051).

## Why the lateral lookup needed the index

The lateral subquery can refer to the current page book. It asks for that reader’s engagements for
that book, applies the existing preference for an eligible open engagement, and takes the first
result. Those ten lookups happen inside one SQL statement.

With the lateral query alone, the plan showed ten sequential scans. PostgreSQL was being asked about
ten books, but it had to search the table for each book, including the books with zero matches. The
full `(user_id, book_id)` index gave it a way to go directly to the pair. The existing partial
unique index includes only open statuses and enforces at most one open engagement per reader and
book. The full non-unique index includes ended engagements too.

The saved plan showed `actual rows=0.20 loops=10` at the engagement index scan on page 1.
`actual rows` is a per-loop average. Across the ten lookups the scan returned two rows, exactly the
candidates for books 4 and 8.

## Evidence

The learner initially asked why engagement work growing with the number of books was a problem when
those books had their own engagements. Holding books 1–10 fixed made it possible to point to which
newly added engagements could affect page 1. The next question, why ten lateral lookups could
produce ten full scans, exposed a second distinction between supplying a book ID and giving
PostgreSQL a way to find matching rows by that ID. The learner said it clicked after seeing how a
book with zero engagements still required a search, then asked how the same reasoning applied to the
personal shelves.

The learner then applied the distinction to index selection. Catalog asks for a reader’s engagements
for a known book. To Read, Finished, and DNF ask for a reader’s engagements of a particular status
in date order. The confirmed Catalog lookup therefore gives a reason for its own index, while the
shelf indexes depend on what the completed shelf queries do.

## Implications

- Keep the automated checks focused on statement count and the IDs the app passes into relationship
  loads. The Catalog regression test can catch fetching off-page relationships even when the
  response contains the right books. Use a plan comparison to see how PostgreSQL executes those
  statements as the catalog grows. [Catalog tests](../backend/tests/test_books.py)
- Apply the offset and limit once to the ordered book IDs. During implementation, keeping the old
  offset on the outer query caused page 4 to skip 30 rows a second time within an already ten-row
  result.
- Count the Catalog separately with `COUNT(*)` so an empty page still returns the total. The exact
  count took about 0.5–0.7 ms at 10,000 books in the local run. Its work grows with the table, which
  is a reasonable cost to measure separately from page loading.
  [Exact total implementation](https://github.com/samanthablasbalg/rainbowsamreads/commit/0a4b34f01d8c4fa2c519e6f11c95c1e9bafe8048)
- In a separate synthetic run with 1,800 Finished engagements, the original SQL that found and
  sorted those rows took about 1 ms. Limiting the result to 12 before loading relationships reduced
  the serialized payload from 1.65 MB to 11 KB. Measure that change before deciding whether a shelf
  needs its own index.

## Sources

- [Reading an execution plan](https://www.postgresql.org/docs/18/using-explain.html#USING-EXPLAIN-ANALYZE)
- [Lateral joins](https://www.postgresql.org/docs/18/queries-table-expressions.html#QUERIES-LATERAL)
- [Partial indexes](https://www.postgresql.org/docs/18/indexes-partial.html)
- [Exact counts](https://www.postgresql.org/docs/18/functions-aggregate.html)

## Related reference

[Catalog query performance](../reference/catalog-query-performance.html) collects the plan-reading
checks and the examples for future pagination work.
