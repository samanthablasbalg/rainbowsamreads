from __future__ import annotations

import datetime

from fastapi.testclient import TestClient

from tests.helpers import (
    _create_book,
    _create_engagement,
    _log_audio_progress,
    _log_progress,
)


def test_get_totals_no_engagements_returns_0(
    client: TestClient,
) -> None:
    date = datetime.date.today().year
    response = client.get(f"/api/insights/totals?year={date}")

    assert response.status_code == 200
    assert len(response.json()["months"]) == 12
    assert response.json()["year"] == {"books": 0, "minutes": 0, "pages": 0}


def test_get_totals_returns_months_pages(client: TestClient) -> None:

    book1 = _create_book(client)
    book2 = _create_book(client)
    book3 = _create_book(client)

    engagement1 = _create_engagement(client, book1["id"], started_on="2026-01-01")
    engagement2 = _create_engagement(client, book2["id"], started_on="2026-02-01")
    engagement3 = _create_engagement(client, book3["id"], started_on="2026-01-01")

    _log_progress(client, engagement1["id"], 20, logged_on="2026-01-15")
    _log_progress(client, engagement1["id"], 30, logged_on="2026-01-25")
    _log_progress(client, engagement2["id"], 30, logged_on="2026-02-15")
    _log_progress(client, engagement3["id"], 20, logged_on="2026-01-10")
    _log_progress(client, engagement3["id"], 70, logged_on="2026-02-20")

    response = client.get("/api/insights/totals?year=2026")

    assert response.status_code == 200
    assert response.json()["months"][1] == {"books": 0, "minutes": 0, "pages": 80}


def test_get_totals_returns_months_minutes(client: TestClient) -> None:

    book1 = _create_book(client)
    book2 = _create_book(client)
    book3 = _create_book(client)

    engagement1 = _create_engagement(
        client, book1["id"], started_on="2026-01-01", edition_format="audio"
    )
    engagement2 = _create_engagement(
        client, book2["id"], started_on="2026-02-01", edition_format="audio"
    )
    engagement3 = _create_engagement(
        client, book3["id"], started_on="2026-01-01", edition_format="audio"
    )

    _log_audio_progress(client, engagement1["id"], 20, logged_on="2026-01-15")
    _log_audio_progress(client, engagement1["id"], 30, logged_on="2026-01-25")
    _log_audio_progress(client, engagement2["id"], 30, logged_on="2026-02-15")
    _log_audio_progress(client, engagement3["id"], 20, logged_on="2026-01-10")
    _log_audio_progress(client, engagement3["id"], 70, logged_on="2026-02-20")

    response = client.get("/api/insights/totals?year=2026")

    assert response.status_code == 200
    assert response.json()["months"][1] == {"books": 0, "minutes": 80, "pages": 0}


def test_get_totals_returns_months_pages_minutes(client: TestClient) -> None:

    book1 = _create_book(client)
    book2 = _create_book(client)
    book3 = _create_book(client)

    engagement1 = _create_engagement(
        client, book1["id"], started_on="2026-01-01", edition_format="audio"
    )
    engagement2 = _create_engagement(
        client, book2["id"], started_on="2026-02-01", edition_format="print"
    )
    engagement3 = _create_engagement(
        client, book3["id"], started_on="2026-01-01", edition_format="audio"
    )

    _log_audio_progress(client, engagement1["id"], 20, logged_on="2026-01-15")
    _log_audio_progress(client, engagement1["id"], 30, logged_on="2026-01-25")
    _log_progress(client, engagement2["id"], 30, logged_on="2026-02-15")
    _log_audio_progress(client, engagement3["id"], 20, logged_on="2026-01-10")
    _log_audio_progress(client, engagement3["id"], 70, logged_on="2026-02-20")

    response = client.get("/api/insights/totals?year=2026")

    assert response.status_code == 200
    assert response.json()["months"][1] == {"books": 0, "minutes": 50, "pages": 30}


def test_get_totals_returns_all_data(client: TestClient) -> None:

    book1 = _create_book(client)
    book2 = _create_book(client)
    book3 = _create_book(client)
    book4 = _create_book(client)

    engagement1 = _create_engagement(
        client, book1["id"], started_on="2026-01-01", edition_format="audio"
    )
    engagement2 = _create_engagement(
        client, book2["id"], started_on="2026-02-01", edition_format="print"
    )
    engagement3 = _create_engagement(
        client, book3["id"], started_on="2026-01-01", edition_format="audio"
    )
    _create_engagement(
        client,
        book2["id"],
        finished_on="2026-01-01",
        edition_format="print",
        status="finished",
    )
    _create_engagement(
        client,
        book4["id"],
        finished_on="2026-02-15",
        edition_format="print",
        status="finished",
    )
    _create_engagement(
        client,
        book4["id"],
        finished_on="2026-02-20",
        edition_format="print",
        status="finished",
    )
    _create_engagement(
        client,
        book4["id"],
        finished_on="2026-04-01",
        edition_format="print",
        status="finished",
    )

    _log_audio_progress(client, engagement1["id"], 20, logged_on="2026-01-15")
    _log_audio_progress(client, engagement1["id"], 30, logged_on="2026-01-25")
    _log_progress(client, engagement2["id"], 30, logged_on="2026-02-15")
    _log_audio_progress(client, engagement3["id"], 20, logged_on="2026-01-10")
    _log_audio_progress(client, engagement3["id"], 70, logged_on="2026-02-20")
    client.post(
        "/api/engagements",
        json={
            "id": engagement3["id"],
            "status": "finished",
            "effective_on": "2026-02-28",
        },
    )

    response = client.get("/api/insights/totals?year=2026")

    assert response.status_code == 200
    assert len(response.json()["months"]) == 12
    assert response.json()["months"][1] == {
        "books": 3,
        "minutes": 580,
        "pages": 30,
    }
    assert response.json()["year"] == {
        "books": 5,
        "minutes": 630,
        "pages": 30,
    }


# def test_get_streak_single_log_today_returns_1_and_logged_today_true(
#     client: TestClient,
# ) -> None:
#     book = _create_book(client)
#     engagement = _create_engagement(client, book["id"], started_on="2026-01-01")
#     _log_progress(
#         client, engagement["id"], 20, logged_on=datetime.date.today().isoformat()
#     )

#     date = datetime.date.today().isoformat()
#     response = client.get(f"/api/insights/streak?date={date}")

#     assert response.status_code == 200
#     assert response.json() == {"count": 1, "logged_today": True}


# def test_get_streak_five_logs_ending_today_returns_5_and_logged_today_true(
#     client: TestClient,
# ) -> None:
#     book = _create_book(client)
#     engagement = _create_engagement(client, book["id"], started_on="2026-01-01")
#     today = datetime.date.today()
#     for day in reversed(range(5)):
#         _log_progress(
#             client,
#             engagement["id"],
#             20 * (5 - day + 1),
#             logged_on=(today - datetime.timedelta(days=day)).isoformat(),
#         )

#     response = client.get(f"/api/insights/streak?date={today.isoformat()}")

#     assert response.status_code == 200
#     assert response.json() == {"count": 5, "logged_today": True}


# def test_get_streak_five_logs_ending_yesterday_returns_5_and_logged_today_false(
#     client: TestClient,
# ) -> None:
#     book = _create_book(client)
#     engagement = _create_engagement(client, book["id"], started_on="2026-01-01")
#     today = datetime.date.today()
#     for day in reversed(range(5)):
#         _log_progress(
#             client,
#             engagement["id"],
#             20 * (5 - day + 1),
#             logged_on=(today - datetime.timedelta(days=(day + 1))).isoformat(),
#         )

#     response = client.get(f"/api/insights/streak?date={today.isoformat()}")

#     assert response.status_code == 200
#     assert response.json() == {"count": 5, "logged_today": False}


# def test_get_streak_five_logs_ending_two_days_ago_returns_0_and_logged_today_false(
#     client: TestClient,
# ) -> None:
#     book = _create_book(client)
#     engagement = _create_engagement(client, book["id"], started_on="2026-01-01")
#     today = datetime.date.today()
#     for day in reversed(range(5)):
#         _log_progress(
#             client,
#             engagement["id"],
#             20 * (5 - day + 1),
#             logged_on=(today - datetime.timedelta(days=(day + 2))).isoformat(),
#         )

#     response = client.get(f"/api/insights/streak?date={today.isoformat()}")

#     assert response.status_code == 200
#     assert response.json() == {"count": 0, "logged_today": False}


# def test_get_streak_four_logs_two_same_day_returns_3(
#     client: TestClient,
# ) -> None:
#     book = _create_book(client)
#     engagement = _create_engagement(client, book["id"], started_on="2026-01-01")
#     today = datetime.date.today()
#     _log_progress(
#         client,
#         engagement["id"],
#         20,
#         logged_on=(today - datetime.timedelta(2)).isoformat(),
#     )
#     _log_progress(
#         client,
#         engagement["id"],
#         40,
#         logged_on=(today - datetime.timedelta(2)).isoformat(),
#     )
#     _log_progress(
#         client,
#         engagement["id"],
#         60,
#         logged_on=(today - datetime.timedelta(1)).isoformat(),
#     )
#     _log_progress(client, engagement["id"], 80, logged_on=(today).isoformat())

#     response = client.get(f"/api/insights/streak?date={today.isoformat()}")

#     assert response.status_code == 200
#     assert response.json() == {"count": 3, "logged_today": True}


# def test_finished_auto_log_counts_in_streak(
#     client: TestClient,
# ) -> None:
#     book = _create_book(client)
#     engagement = _create_engagement(client, book["id"], started_on="2026-01-01")
#     today = datetime.date.today()
#     _log_progress(
#         client,
#         engagement["id"],
#         20,
#         logged_on=(today - datetime.timedelta(2)).isoformat(),
#     )
#     _log_progress(
#         client,
#         engagement["id"],
#         60,
#         logged_on=(today - datetime.timedelta(1)).isoformat(),
#     )
#     client.post(
#         "/api/engagements",
#         json={"id": engagement["id"], "status": "finished"},
#     )

#     response = client.get(f"/api/insights/streak?date={today.isoformat()}")

#     assert response.status_code == 200
#     assert response.json() == {"count": 3, "logged_today": True}
