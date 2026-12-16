import uuid
from collections.abc import Iterator
from contextlib import contextmanager

from fastapi.testclient import TestClient
from sqlalchemy import event

from tests.conftest import app_engine

type Queries = list[tuple[str, set[uuid.UUID]]]


@contextmanager
def capture_queries() -> Iterator[Queries]:
    """Record each SQL statement and its UUID parameters during a request."""
    queries: Queries = []

    def record(
        _connection: object,
        _cursor: object,
        statement: str,
        parameters: dict[str, object],
        _context: object,
        _executemany: bool,
    ) -> None:
        ids = {value for value in parameters.values() if isinstance(value, uuid.UUID)}
        queries.append((" ".join(statement.split()), ids))

    event.listen(app_engine, "before_cursor_execute", record)
    try:
        yield queries
    finally:
        event.remove(app_engine, "before_cursor_execute", record)


def loaded_ids(queries: Queries, sql_fragment: str) -> list[set[uuid.UUID]]:
    return [ids for sql, ids in queries if sql_fragment in sql]


def page_query_count(client: TestClient, url: str, *, expected_items: int) -> int:
    with capture_queries() as queries:
        response = client.get(url)

    assert response.status_code == 200
    assert len(response.json()["items"]) == expected_items
    return len(queries)
