from fastapi.testclient import TestClient

from tests.helpers import _add_recommender_to_book, _create_book, _create_engagement


def test_get_recommender_totals_returns_all_existing_recommender(
    client: TestClient,
) -> None:
    book1 = _create_book(client)
    book2 = _create_book(client)
    book3 = _create_book(client)

    _add_recommender_to_book(
        client, book1["id"], "Elmer Fudd", note="I own a mansion and a yacht"
    )
    _add_recommender_to_book(client, book2["id"], "Bugs Bunny", note="What's up, doc?")
    _add_recommender_to_book(
        client, book2["id"], "Daffy Duck", note="Sufferin' succotash!"
    )
    _add_recommender_to_book(
        client, book3["id"], "Bugs Bunny", note="Ain't I a stinker?"
    )

    for book in (book1, book2, book3):
        _create_engagement(
            client, book["id"], status="finished", finished_on="2024-01-01"
        )

    response = client.get("/api/insights/recommenders?year=2024")

    assert response.status_code == 200
    assert response.json() == [
        {"recommender": "Bugs Bunny", "total_books": 2},
        {"recommender": "Daffy Duck", "total_books": 1},
        {"recommender": "Elmer Fudd", "total_books": 1},
    ]


def test_get_recommender_totals_omits_recommenders_with_no_finished_books(
    client: TestClient,
) -> None:
    book1 = _create_book(client)
    book2 = _create_book(client)

    _add_recommender_to_book(
        client, book1["id"], "Elmer Fudd", note="I own a mansion and a yacht"
    )
    _add_recommender_to_book(client, book2["id"], "Bugs Bunny", note="What's up, doc?")

    _create_engagement(client, book1["id"], status="finished", finished_on="2024-01-01")

    response = client.get("/api/insights/recommenders?year=2024")

    assert response.status_code == 200
    assert response.json() == [{"recommender": "Elmer Fudd", "total_books": 1}]


def test_get_recommender_totals_omits_recommendations_from_other_years(
    client: TestClient,
) -> None:
    book1 = _create_book(client)
    book2 = _create_book(client)

    _add_recommender_to_book(
        client, book1["id"], "Elmer Fudd", note="I own a mansion and a yacht"
    )
    _add_recommender_to_book(client, book2["id"], "Bugs Bunny", note="What's up, doc?")

    _create_engagement(client, book1["id"], status="finished", finished_on="2024-01-01")
    _create_engagement(client, book2["id"], status="finished", finished_on="2023-01-01")

    response = client.get("/api/insights/recommenders?year=2024")

    assert response.status_code == 200
    assert response.json() == [{"recommender": "Elmer Fudd", "total_books": 1}]
