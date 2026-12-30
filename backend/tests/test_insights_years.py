from __future__ import annotations

import datetime
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.engagement import Engagement
from app.models.enums import LogUnit, ReadingStatus
from app.models.progress_log import ProgressLog
from app.models.user import User
from tests.helpers import MINUTES, _create_book, _create_engagement, _read_with_length

YEARS = "/api/insights/years"


def test_get_years_includes_gaps_and_an_empty_current_year(client: TestClient) -> None:
    _, read = _read_with_length(client, MINUTES, 300, started_on="2021-04-01")
    MINUTES.log_span(client, read, 0, 10, logged_on="2023-12-31")
    MINUTES.log_span(client, read, 10, 20, logged_on="2025-01-01")

    response = client.get(YEARS, params={"current_year": 2026})

    assert response.status_code == 200
    assert response.json() == [2023, 2024, 2025, 2026]


def test_get_years_includes_books_finished_without_logs(client: TestClient) -> None:
    book = _create_book(client)
    _create_engagement(client, book["id"], status="finished", finished_on="2022-12-31")

    response = client.get(YEARS, params={"current_year": 2024})

    assert response.status_code == 200
    assert response.json() == [2022, 2023, 2024]


@pytest.mark.parametrize(
    ("logged_on", "finished_on"),
    [("2022-12-31", "2023-01-01"), ("2023-01-01", "2022-12-31")],
    ids=["log-first", "finish-first"],
)
def test_get_years_starts_with_the_earlier_of_logs_and_finishes(
    client: TestClient, logged_on: str, finished_on: str
) -> None:
    _, read = _read_with_length(client, MINUTES, 300, started_on="2021-01-01")
    MINUTES.log_span(client, read, 0, 10, logged_on=logged_on)
    book = _create_book(client, title="The Hobbit", author="J.R.R. Tolkien")
    _create_engagement(client, book["id"], status="finished", finished_on=finished_on)

    response = client.get(YEARS, params={"current_year": 2024})

    assert response.status_code == 200
    assert response.json() == [2022, 2023, 2024]


def test_get_years_returns_only_current_year_when_only_another_reader_has_data(
    client: TestClient, owner_db: Session
) -> None:
    book = _create_book(client)
    other = User(email="other-reader@example.com")
    owner_db.add(other)
    owner_db.flush()
    read = Engagement(
        book_id=uuid.UUID(book["id"]),
        user_id=other.id,
        status=ReadingStatus.finished,
        finished_on=datetime.date(2023, 1, 1),
    )
    owner_db.add(read)
    owner_db.flush()
    owner_db.add(
        ProgressLog(
            engagement_id=read.id,
            user_id=other.id,
            logged_on=datetime.date(2022, 12, 31),
            unit=LogUnit.pages,
            start=0,
            end=10,
        )
    )
    owner_db.commit()

    response = client.get(YEARS, params={"current_year": 2026})

    assert response.status_code == 200
    assert response.json() == [2026]


def test_get_years_never_offers_future_years(client: TestClient) -> None:
    book = _create_book(client)
    _create_engagement(client, book["id"], status="finished", finished_on="2025-01-01")

    response = client.get(YEARS, params={"current_year": 2024})

    assert response.status_code == 200
    assert response.json() == [2024]


@pytest.mark.parametrize("year", [1899, 2501])
def test_get_years_rejects_years_outside_the_totals_range(
    client: TestClient, year: int
) -> None:
    response = client.get(YEARS, params={"current_year": year})

    assert response.status_code == 422
