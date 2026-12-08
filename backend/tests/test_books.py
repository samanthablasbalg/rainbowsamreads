from __future__ import annotations

import datetime
import uuid

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.models.engagement import Engagement
from app.models.enums import ReadingStatus
from app.models.user import User
from tests.conftest import app_engine
from tests.helpers import (
    _create_bare_book,
    _create_book,
    _create_engagement,
    _fake_volume,
    _patch_google,
)


@pytest.mark.parametrize(
    ("extra_fields", "expected_page_count"),
    [
        pytest.param({}, None, id="without-page-count"),
        pytest.param({"page_count": 440}, 440, id="with-page-count"),
    ],
)
def test_create_book_returns_created_with_optional_page_count(
    client: TestClient,
    extra_fields: dict[str, int],
    expected_page_count: int | None,
) -> None:
    response = client.post(
        "/api/books",
        json={
            "title": "A Desolation Called Peace",
            "author": "Arkady Martine",
            **extra_fields,
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "A Desolation Called Peace"
    assert len(data["authors"]) == 1
    assert data["authors"][0]["name"] == "Arkady Martine"
    assert "id" in data
    assert "created_at" in data
    assert data["google_books_id"] is None
    assert data["default_cover_url"] is None
    assert data["default_page_count"] == expected_page_count
    assert data["original_language"] is None
    assert data["genres"] == []
    assert data["publication_date"] is None


@pytest.mark.parametrize(
    "title,author",
    [
        ("", "Arkady Martine"),
        ("   ", "Arkady Martine"),
        ("A Memory Called Empire", ""),
        ("A Memory Called Empire", "   "),
    ],
)
def test_create_book_rejects_blank_fields(
    client: TestClient, title: str, author: str
) -> None:
    response = client.post("/api/books", json={"title": title, "author": author})
    assert response.status_code == 422


def test_create_book_reuses_existing_author(client: TestClient) -> None:
    first = client.post(
        "/api/books",
        json={"title": "A Memory Called Empire", "author": "Arkady Martine"},
    )
    second = client.post(
        "/api/books",
        json={"title": "A Desolation Called Peace", "author": "Arkady Martine"},
    )

    first_author = first.json()["authors"][0]
    second_author = second.json()["authors"][0]
    assert first_author["id"] == second_author["id"]


def test_list_books_no_page_params_returns_first_page(client: TestClient) -> None:
    for number in range(1, 16):
        _create_bare_book(client, title=f"Book {number:02}", author=f"Author {number}")
    book_titles = {f"Book {x:02}" for x in range(1, 11)}

    response = client.get("/api/books")
    assert response.status_code == 200
    data = response.json()
    assert len(data["items"]) == 10
    assert data["page"] == 1
    assert data["page_size"] == 10
    assert data["total"] == 15
    assert data["pages"] == 2
    titles = {book["title"] for book in data["items"]}
    assert titles == book_titles
    assert all(book["engagement"] is None for book in data["items"])


def test_list_books_with_page_param_returns_correct_page(client: TestClient) -> None:
    for number in range(1, 56):
        _create_bare_book(client, title=f"Book {number:02}", author=f"Author {number}")
    page_4_book_titles = {f"Book {x:02}" for x in range(31, 41)}

    response = client.get("/api/books?page=4")
    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 4
    assert data["page_size"] == 10
    assert data["total"] == 55
    assert data["pages"] == 6
    assert len(data["items"]) == 10
    titles = {book["title"] for book in data["items"]}
    assert titles == page_4_book_titles


@pytest.mark.parametrize("page_size", [10, 20, 50])
def test_list_books_with_page_size_param_returns_correct_books(
    client: TestClient,
    page_size: int,
) -> None:
    for number in range(1, 56):
        _create_bare_book(client, title=f"Book {number:02}", author=f"Author {number}")
    book_titles = {f"Book {x:02}" for x in range(1, page_size + 1)}

    response = client.get(f"/api/books?page_size={page_size}")
    print(response.json())
    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 1
    assert data["page_size"] == page_size
    assert data["total"] == 55
    assert data["pages"] == (55 + page_size - 1) // page_size
    assert len(data["items"]) == page_size
    titles = {book["title"] for book in data["items"]}
    assert titles == book_titles


def test_list_books_with_duplicate_titles_returns_each_book_once(
    client: TestClient,
) -> None:
    for x in range(10, 55):
        client.post(
            "/api/books",
            json={"title": f"Book {x}", "author": f"Author {x}"},
        )
    client.post(
        "/api/books",
        json={"title": "Book 39", "author": "Another Author"},
    )

    response = client.get("/api/books?page=3")
    assert response.status_code == 200
    data = response.json()
    assert data["items"][9]["title"] == "Book 39"
    page_3_id = data["items"][9]["id"]

    response = client.get("/api/books?page=4")
    assert response.status_code == 200
    data = response.json()
    assert data["items"][0]["title"] == "Book 39"
    page_4_id = data["items"][0]["id"]

    assert page_3_id < page_4_id


def test_list_books_empty(client: TestClient) -> None:
    response = client.get("/api/books")
    assert response.status_code == 200
    assert response.json() == {
        "items": [],
        "page": 1,
        "page_size": 10,
        "total": 0,
        "pages": 0,
    }


def test_list_books_rejects_invalid_page_param(client: TestClient) -> None:
    client.post(
        "/api/books",
        json={"title": "A Memory Called Empire", "author": "Arkady Martine"},
    )
    client.post("/api/books", json={"title": "Piranesi", "author": "Susanna Clarke"})

    response = client.get("/api/books?page=invalid")
    assert response.status_code == 422


@pytest.mark.parametrize("page_num", [-5, 0], ids=["negative", "zero"])
def test_list_books_rejects_invalid_page_numbers(
    client: TestClient, page_num: int
) -> None:
    client.post(
        "/api/books",
        json={"title": "A Memory Called Empire", "author": "Arkady Martine"},
    )
    client.post("/api/books", json={"title": "Piranesi", "author": "Susanna Clarke"})

    response = client.get(f"/api/books?page={page_num}")
    assert response.status_code == 422


def test_list_books_rejects_page_param_out_of_range(client: TestClient) -> None:
    for number in range(1, 56):
        _create_bare_book(client, title=f"Book {number:02}", author=f"Author {number}")

    response = client.get("/api/books?page=20")
    assert response.status_code == 200
    data = response.json()
    assert data["items"] == []
    assert data["page"] == 20
    assert data["page_size"] == 10
    assert data["total"] == 55
    assert data["pages"] == 6


def test_list_books_rejects_invalid_page_size_param(client: TestClient) -> None:
    client.post(
        "/api/books",
        json={"title": "A Memory Called Empire", "author": "Arkady Martine"},
    )
    client.post("/api/books", json={"title": "Piranesi", "author": "Susanna Clarke"})

    response = client.get("/api/books?page_size=invalid")
    assert response.status_code == 422


@pytest.mark.parametrize(
    "page_size_num", [-5, 0, 400], ids=["negative", "zero", "too-large"]
)
def test_list_books_rejects_invalid_page_size_numbers(
    client: TestClient, page_size_num: int
) -> None:
    client.post(
        "/api/books",
        json={"title": "A Memory Called Empire", "author": "Arkady Martine"},
    )
    client.post("/api/books", json={"title": "Piranesi", "author": "Susanna Clarke"})

    response = client.get(f"/api/books?page_size={page_size_num}")
    assert response.status_code == 422


def test_list_books_rejects_page_size_param_not_in_allowed_values(
    client: TestClient,
) -> None:
    client.post(
        "/api/books",
        json={"title": "A Memory Called Empire", "author": "Arkady Martine"},
    )
    client.post("/api/books", json={"title": "Piranesi", "author": "Susanna Clarke"})

    response = client.get("/api/books?page_size=15")
    assert response.status_code == 422


def test_list_books_returns_open_engagement_over_more_recent_ended_engagement(
    client: TestClient, owner_db: Session
) -> None:
    book = _create_book(client)
    ended = _create_engagement(client, book["id"], status="finished")
    open_engagement = _create_engagement(client, book["id"], status="tbr")
    ended_row = owner_db.get(Engagement, uuid.UUID(ended["id"]))
    assert ended_row is not None
    ended_row.updated_at = datetime.datetime.now(datetime.UTC)
    owner_db.commit()

    response = client.get("/api/books")

    assert response.status_code == 200
    [catalog_book] = response.json()["items"]
    assert catalog_book["engagement"] == {
        "id": open_engagement["id"],
        "status": "tbr",
        "formats": ["print"],
        "cover_url": None,
    }


def test_list_books_returns_most_recently_updated_ended_engagement(
    client: TestClient, owner_db: Session
) -> None:
    book = _create_book(client)
    older = _create_engagement(client, book["id"], status="finished")
    newer = _create_engagement(client, book["id"], status="dnf")
    older_row = owner_db.get(Engagement, uuid.UUID(older["id"]))
    newer_row = owner_db.get(Engagement, uuid.UUID(newer["id"]))
    assert older_row is not None
    assert newer_row is not None
    older_row.updated_at = datetime.datetime(2026, 1, 1, tzinfo=datetime.UTC)
    newer_row.updated_at = datetime.datetime(2026, 2, 1, tzinfo=datetime.UTC)
    owner_db.commit()

    response = client.get("/api/books")

    assert response.status_code == 200
    [catalog_book] = response.json()["items"]
    assert catalog_book["engagement"]["id"] == newer["id"]


def test_list_books_excludes_another_users_engagement(
    client: TestClient, owner_db: Session
) -> None:
    book = _create_book(client)
    other_user = User(email="another-reader@example.com")
    owner_db.add(other_user)
    owner_db.flush()
    owner_db.add(
        Engagement(
            book_id=uuid.UUID(book["id"]),
            user_id=other_user.id,
            status=ReadingStatus.reading,
        )
    )
    owner_db.commit()

    response = client.get("/api/books")

    assert response.status_code == 200
    [catalog_book] = response.json()["items"]
    assert catalog_book["engagement"] is None


def test_list_books_loads_related_data_only_for_page_books(client: TestClient) -> None:
    for number in range(1, 10):
        _create_bare_book(client, title=f"Book {number:02}", author=f"Author {number}")
    off_page_book = _create_book(client, title="Book 10", author="Off-page author")
    _create_engagement(client, off_page_book["id"], status="finished")
    page_book = _create_book(client, title="Book 11", author="Page author")
    _create_engagement(client, page_book["id"], status="finished")
    representative = _create_engagement(client, page_book["id"], status="tbr")

    related_queries = {
        "book authors": "FROM book_authors ",
        "engagement editions": "JOIN engagement_editions ",
    }
    loaded_ids: dict[str, list[set[uuid.UUID]]] = {}

    def capture_relationship_query(
        _connection: object,
        _cursor: object,
        statement: str,
        parameters: dict[str, object],
        _context: object,
        _executemany: bool,
    ) -> None:
        sql = " ".join(statement.split())
        for relationship, fragment in related_queries.items():
            if fragment in sql:
                ids = {
                    value
                    for value in parameters.values()
                    if isinstance(value, uuid.UUID)
                }
                loaded_ids.setdefault(relationship, []).append(ids)

    event.listen(app_engine, "before_cursor_execute", capture_relationship_query)
    try:
        response = client.get("/api/books", params={"page": 2})
    finally:
        event.remove(app_engine, "before_cursor_execute", capture_relationship_query)

    assert response.status_code == 200
    [item] = response.json()["items"]
    assert item["id"] == page_book["id"]
    assert item["engagement"]["id"] == representative["id"]
    assert loaded_ids == {
        "book authors": [{uuid.UUID(page_book["id"])}],
        "engagement editions": [{uuid.UUID(representative["id"])}],
    }


def test_list_books_query_count_is_constant_as_catalog_grows(
    client: TestClient,
) -> None:
    def get_books_with_statement_count() -> tuple[int, int]:
        statement_count = 0

        def count_statement(*_: object) -> None:
            nonlocal statement_count
            statement_count += 1

        event.listen(app_engine, "before_cursor_execute", count_statement)
        try:
            response = client.get("/api/books")
        finally:
            event.remove(app_engine, "before_cursor_execute", count_statement)
        return response.status_code, statement_count

    first = _create_book(client, title="Piranesi")
    _create_engagement(client, first["id"], status="finished")
    first_status, first_count = get_books_with_statement_count()

    for x in range(10, 55):
        book = _create_book(client, title=f"Book {x}")
        _create_engagement(client, book["id"], status="finished")
    larger_status, larger_count = get_books_with_statement_count()

    assert first_status == 200
    assert larger_status == 200
    assert larger_count == first_count


# --- Get book ---


def test_get_book_returns_detail(client: TestClient) -> None:
    book = _create_book(client, title="Piranesi", author="Susanna Clarke")

    response = client.get(f"/api/books/{book['id']}")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == book["id"]
    assert data["title"] == "Piranesi"
    assert [author["name"] for author in data["authors"]] == ["Susanna Clarke"]


def test_get_book_returns_stored_date_precision(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(200, json=_fake_volume(published_date="2020-09"))

    _patch_google(monkeypatch, handler)
    book = client.post("/api/books/import", json={"google_books_id": "abc123"}).json()

    data = client.get(f"/api/books/{book['id']}").json()
    assert data["publication_date"] == "2020-09-01"
    assert data["publication_date_precision"] == "month"


def test_get_book_unknown_id_returns_404(client: TestClient) -> None:
    response = client.get(f"/api/books/{uuid.uuid4()}")
    assert response.status_code == 404
