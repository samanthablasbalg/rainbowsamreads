import pytest
from fastapi.testclient import TestClient

from tests.helpers import (
    _create_bare_book,
    _create_book,
    _create_edition,
    _create_engagement,
)


def test_get_format_totals_orders_by_format_order(
    client: TestClient,
) -> None:
    book = _create_book(client)

    _create_engagement(
        client,
        book["id"],
        started_on="2025-01-01",
        finished_on="2025-01-10",
        status="finished",
        edition_format="print",
    )
    _create_engagement(
        client,
        book["id"],
        started_on="2025-02-01",
        finished_on="2025-02-10",
        status="finished",
        edition_format="print",
    )
    _create_engagement(
        client,
        book["id"],
        started_on="2025-03-01",
        finished_on="2025-03-10",
        status="finished",
        edition_format="audio",
    )
    _create_engagement(
        client,
        book["id"],
        started_on="2025-04-01",
        finished_on="2025-04-10",
        status="finished",
        edition_format="digital",
    )

    response = client.get("/api/insights/formats?year=2025")

    assert response.status_code == 200
    assert response.json() == [
        {"format": "print", "count": 2},
        {"format": "digital_print", "count": 0},
        {"format": "digital", "count": 1},
        {"format": "audio_digital", "count": 0},
        {"format": "audio", "count": 1},
        {"format": "audio_print", "count": 0},
    ]


def test_get_format_totals_accommodates_multi_format_reads(client: TestClient) -> None:
    book = _create_bare_book(client)
    _create_edition(client, book["id"], format="print", length=300)
    audio_ed = _create_edition(
        client,
        book["id"],
        format="audio",
        length=250,
    )
    engagement = _create_engagement(
        client, book["id"], started_on="2025-01-01", edition_format="print"
    )

    client.post(
        "/api/engagements",
        json={
            "id": engagement["id"],
            "status": "reading",
            "edition_id": audio_ed["id"],
        },
    )

    client.post(
        "/api/engagements",
        json={
            "id": engagement["id"],
            "status": "finished",
            "effective_on": "2025-01-10",
            "unit": "minutes",
        },
    )

    _create_engagement(
        client,
        book["id"],
        started_on="2025-02-01",
        finished_on="2025-02-10",
        status="finished",
        edition_format="print",
    )
    _create_engagement(
        client,
        book["id"],
        started_on="2025-03-01",
        finished_on="2025-03-10",
        status="finished",
        edition_format="audio",
    )

    response = client.get("/api/insights/formats?year=2025")

    assert response.status_code == 200
    assert response.json() == [
        {"format": "print", "count": 1},
        {"format": "digital_print", "count": 0},
        {"format": "digital", "count": 0},
        {"format": "audio_digital", "count": 0},
        {"format": "audio", "count": 1},
        {"format": "audio_print", "count": 1},
    ]


@pytest.mark.parametrize(
    ("first_format", "other_format", "expected_key"),
    [
        pytest.param("print", "audio", "audio_print", id="audio_print"),
        pytest.param("audio", "digital", "audio_digital", id="audio_digital"),
        pytest.param("print", "digital", "digital_print", id="digital_print"),
    ],
)
def test_get_format_totals_accumulates_multi_formats_regardless_of_order(
    client: TestClient, first_format: str, other_format: str, expected_key: str
) -> None:
    book = _create_bare_book(client)
    edition1 = _create_edition(client, book["id"], format=first_format, length=300)
    edition2 = _create_edition(
        client,
        book["id"],
        format=other_format,
        length=250,
    )
    engagement1 = _create_engagement(
        client, book["id"], started_on="2025-01-01", edition_format=first_format
    )

    client.post(
        "/api/engagements",
        json={
            "id": engagement1["id"],
            "status": "reading",
            "edition_id": edition2["id"],
        },
    )

    client.post(
        "/api/engagements",
        json={
            "id": engagement1["id"],
            "status": "finished",
            "effective_on": "2025-01-10",
            "unit": "pages",
        },
    )
    engagement2 = _create_engagement(
        client, book["id"], started_on="2025-01-01", edition_format=other_format
    )

    client.post(
        "/api/engagements",
        json={
            "id": engagement2["id"],
            "status": "reading",
            "edition_id": edition1["id"],
        },
    )

    client.post(
        "/api/engagements",
        json={
            "id": engagement2["id"],
            "status": "finished",
            "effective_on": "2025-01-10",
            "unit": "pages",
        },
    )

    response = client.get("/api/insights/formats?year=2025")

    assert response.status_code == 200
    assert {"format": expected_key, "count": 2} in response.json()
