"""Exercise the shared pagination policy through one real endpoint, GET /api/books."""

import pytest
from fastapi.testclient import TestClient

from tests.helpers import _create_bare_book


def test_empty_collection_returns_first_page_with_default_size(
    client: TestClient,
) -> None:
    response = client.get("/api/books")

    assert response.status_code == 200
    assert response.json() == {
        "items": [],
        "page": 1,
        "page_size": 10,
        "total": 0,
        "pages": 0,
    }


@pytest.mark.parametrize("page_size", [10, 20, 50])
def test_accepts_supported_page_sizes(client: TestClient, page_size: int) -> None:
    response = client.get("/api/books", params={"page_size": page_size})

    assert response.status_code == 200
    assert response.json()["page_size"] == page_size


def test_rejects_unsupported_page_size(client: TestClient) -> None:
    response = client.get("/api/books?page_size=15")

    assert response.status_code == 422


def test_page_past_the_end_preserves_requested_page_and_total(
    client: TestClient,
) -> None:
    _create_bare_book(client)

    response = client.get("/api/books?page=2")

    assert response.status_code == 200
    data = response.json()
    assert data["items"] == []
    assert data["page"] == 2
    assert data["total"] == 1
