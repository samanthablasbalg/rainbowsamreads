from __future__ import annotations

from typing import Any, cast

import pytest
from fastapi.testclient import TestClient

from tests.helpers import (
    MINUTES,
    PAGES,
    RULERS,
    Ruler,
    _create_book,
    _create_engagement,
    _read_with_length,
)

TOTALS = "/api/insights/totals"
ZERO = {"books": 0, "minutes": 0, "pages": 0}


def _get_totals(client: TestClient, year: int) -> dict[str, Any]:
    response = client.get(TOTALS, params={"year": year})
    assert response.status_code == 200
    return cast(dict[str, Any], response.json())


@pytest.mark.parametrize(
    "params",
    [{}, {"year": "2024.5"}, {"year": -5}, {"year": 10500}],
    ids=["missing", "fractional", "negative", "too big"],
)
def test_get_totals_requires_a_valid_integer_year(
    client: TestClient, params: dict[str, str]
) -> None:
    response = client.get(TOTALS, params=params)

    assert response.status_code == 422


def test_get_totals_empty_year_has_twelve_zero_months(client: TestClient) -> None:
    assert _get_totals(client, 2024) == {
        "year": ZERO,
        "months": [ZERO] * 12,
        "days": [],
    }


def test_get_totals_returns_only_days_with_logs(client: TestClient) -> None:
    _, first = _read_with_length(client, PAGES, 300, started_on="2023-12-31")
    _, second = _read_with_length(client, MINUTES, 200, started_on="2024-01-01")

    PAGES.log_span(client, first, 0, 5, logged_on="2023-12-31")
    PAGES.log_span(client, first, 5, 15, logged_on="2024-01-01")
    PAGES.log_span(client, first, 15, 25, logged_on="2024-01-31")
    MINUTES.log_span(client, second, 0, 15, logged_on="2024-01-31")
    PAGES.log_span(client, first, 25, 50, logged_on="2024-02-29")
    MINUTES.log_span(client, second, 15, 55, logged_on="2024-12-31")
    MINUTES.log_span(client, second, 55, 62, logged_on="2025-01-01")

    totals = _get_totals(client, 2024)

    assert len(totals["days"]) == 4
    assert totals["days"] == [
        {"logged_on": "2024-01-01", "pages": 10, "minutes": 0},
        {"logged_on": "2024-01-31", "pages": 10, "minutes": 15},
        {"logged_on": "2024-02-29", "pages": 25, "minutes": 0},
        {"logged_on": "2024-12-31", "pages": 0, "minutes": 40},
    ]


@pytest.mark.parametrize("ruler", RULERS)
def test_get_totals_sums_every_range_across_reads_by_log_month(
    client: TestClient, ruler: Ruler
) -> None:
    _, first = _read_with_length(client, ruler, 300, started_on="2023-12-31")
    _, second = _read_with_length(client, ruler, 200, started_on="2024-01-01")

    ruler.log_span(client, first, 0, 5, logged_on="2023-12-31")
    ruler.log_span(client, first, 5, 15, logged_on="2024-01-01")
    ruler.log_span(client, first, 15, 25, logged_on="2024-01-31")
    ruler.log_span(client, second, 0, 15, logged_on="2024-01-31")
    ruler.log_span(client, first, 25, 50, logged_on="2024-02-29")
    ruler.log_span(client, second, 15, 55, logged_on="2024-12-31")
    ruler.log_span(client, second, 55, 62, logged_on="2025-01-01")

    totals = _get_totals(client, 2024)

    assert totals["months"][0] == {**ZERO, ruler.unit: 35}
    assert totals["months"][1] == {**ZERO, ruler.unit: 25}
    assert totals["months"][2:11] == [ZERO] * 9
    assert totals["months"][11] == {**ZERO, ruler.unit: 40}
    assert totals["year"] == {**ZERO, ruler.unit: 100}


def test_get_totals_keeps_pages_and_minutes_separate_in_the_same_month(
    client: TestClient,
) -> None:
    _, print_read = _read_with_length(client, PAGES, 300, started_on="2023-01-01")
    _, audio = _read_with_length(client, MINUTES, 600, started_on="2023-01-01")
    PAGES.log_span(client, print_read, 0, 30, logged_on="2023-01-10")
    MINUTES.log_span(client, audio, 0, 75, logged_on="2023-01-10")

    totals = _get_totals(client, 2023)

    assert totals["months"][0] == {"books": 0, "pages": 30, "minutes": 75}
    assert totals["year"] == {"books": 0, "pages": 30, "minutes": 75}


def test_get_totals_counts_pages_read_again(client: TestClient) -> None:
    _, read = _read_with_length(client, PAGES, 300, started_on="2024-01-01")
    PAGES.log_span(client, read, 0, 100, logged_on="2024-01-01")
    PAGES.log_span(client, read, 20, 50, logged_on="2024-01-02")

    totals = _get_totals(client, 2024)

    assert totals["months"][0]["pages"] == 130


def test_get_totals_counts_each_read_of_the_same_book_by_finish_date(
    client: TestClient,
) -> None:
    book = _create_book(client)
    for day in (
        None,
        "2023-12-31",
        "2024-01-01",
        "2024-01-10",
        "2024-12-31",
        "2025-01-01",
    ):
        _create_engagement(client, book["id"], status="finished", finished_on=day)

    totals = _get_totals(client, 2024)

    assert totals["months"][0] == {**ZERO, "books": 2}
    assert totals["months"][11] == {**ZERO, "books": 1}
    assert totals["year"] == {**ZERO, "books": 3}


def test_get_totals_places_finishes_in_their_calendar_months(
    client: TestClient,
) -> None:
    book = _create_book(client)
    for day in ("2024-03-31", "2024-07-01", "2024-07-18"):
        _create_engagement(client, book["id"], status="finished", finished_on=day)

    totals = _get_totals(client, 2024)

    assert [month["books"] for month in totals["months"]] == [
        0,
        0,
        1,
        0,
        0,
        0,
        2,
        0,
        0,
        0,
        0,
        0,
    ]
