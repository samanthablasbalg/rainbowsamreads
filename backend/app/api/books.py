from __future__ import annotations

import uuid
from collections.abc import Sequence
from typing import cast

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi_pagination.ext.sqlalchemy import paginate
from sqlalchemy.orm import Session, selectinload

from app.crud import book_crud, book_recommendation_crud, recommender_crud
from app.database import get_db
from app.dependencies import get_current_user
from app.models.book import Book, BookAuthor
from app.models.engagement import Engagement
from app.models.enums import DatePrecision, ReadingStatus
from app.models.user import User
from app.pagination import AppPage
from app.schemas import (
    BookCreate,
    BookImportRequest,
    BookRead,
    BookRecommendationRead,
    BookRecommendationWrite,
    BookSearchResult,
    CatalogBookRead,
    CatalogEngagementRead,
    EngagementRead,
)
from app.services import books as book_service
from app.services.engagements import lifecycle as engagement_service
from app.services.google_books import GoogleBooksError, search_volumes

router = APIRouter(prefix="/books", tags=["books"])

_BOOK_READ_OPTIONS = (
    selectinload(Book.book_authors).selectinload(BookAuthor.author),
    selectinload(Book.editions),
)


def _reload(db: Session, book_id: uuid.UUID) -> Book:
    book = book_crud.get(db, book_id, options=_BOOK_READ_OPTIONS)
    assert book is not None
    return book


def _to_book_read(book: Book) -> BookRead:
    return BookRead.model_validate(book)


def _to_catalog_book_read(book: Book, engagement: Engagement | None) -> CatalogBookRead:
    return CatalogBookRead(
        **_to_book_read(book).model_dump(),
        engagement=(
            CatalogEngagementRead.model_validate(engagement)
            if engagement is not None
            else None
        ),
    )


def _format_published_date(book: Book) -> str | None:
    if book.publication_date is None:
        return None
    if book.publication_date_precision == DatePrecision.year:
        return str(book.publication_date.year)
    if book.publication_date_precision == DatePrecision.month:
        return book.publication_date.strftime("%Y-%m")
    return book.publication_date.isoformat()


def _pick_status(
    engagements: list[Engagement],
) -> ReadingStatus:
    reading = next((e for e in engagements if e.status == ReadingStatus.reading), None)
    selected = reading or max(engagements, key=lambda e: e.updated_at)
    return selected.status


@router.post("", response_model=BookRead, status_code=status.HTTP_201_CREATED)
def create_book(payload: BookCreate, db: Session = Depends(get_db)) -> BookRead:
    book = book_service.create_book(
        db, title=payload.title, authors=[payload.author], page_count=payload.page_count
    )
    db.commit()
    return _to_book_read(_reload(db, book.id))


def _local_search_results(
    local_books: Sequence[Book],
    engagements_by_book: dict[uuid.UUID, list[Engagement]],
) -> tuple[list[BookSearchResult], set[str], set[str]]:
    results: list[BookSearchResult] = []
    seen_google_ids: set[str] = set()
    seen_isbns: set[str] = set()

    for book in local_books:
        book_engagements = engagements_by_book.get(book.id, [])
        results.append(
            BookSearchResult(
                state="in_library" if book_engagements else "in_catalog",
                book_id=book.id,
                google_books_id=book.google_books_id,
                title=book.title,
                authors=[author.name for author in book.authors],
                published_date=_format_published_date(book),
                page_count=book.default_page_count,
                categories=book.genres,
                cover_url=book.default_cover_url,
                language=book.original_language,
                status=_pick_status(book_engagements) if book_engagements else None,
            )
        )
        if book.google_books_id:
            seen_google_ids.add(book.google_books_id)
        for edition in book.editions:
            if edition.isbn:
                seen_isbns.add(edition.isbn)

    return results, seen_google_ids, seen_isbns


def _not_in_app_results(
    q: str,
    seen_google_ids: set[str],
    seen_isbns: set[str],
    *,
    has_local_results: bool,
) -> list[BookSearchResult]:
    try:
        volumes = search_volumes(q)
    except GoogleBooksError as exc:
        if not has_local_results:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY) from exc
        return []

    results: list[BookSearchResult] = []
    for volume in volumes:
        if volume.google_books_id in seen_google_ids:
            continue
        if volume.isbn is not None and volume.isbn in seen_isbns:
            continue
        results.append(
            BookSearchResult(
                state="not_in_app",
                book_id=None,
                google_books_id=volume.google_books_id,
                title=volume.title,
                authors=volume.authors,
                published_date=volume.published_date,
                page_count=volume.page_count,
                categories=volume.categories,
                cover_url=volume.cover_url,
                language=volume.language,
                status=None,
            )
        )
    return results


@router.get("/search", response_model=list[BookSearchResult])
def search_books(
    q: str = Query(min_length=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[BookSearchResult]:
    local_books = book_service.search_local(db, q)
    engagements_by_book = book_service.engagements_by_book(
        db, [book.id for book in local_books], current_user.id
    )
    results, seen_google_ids, seen_isbns = _local_search_results(
        local_books, engagements_by_book
    )
    results += _not_in_app_results(
        q, seen_google_ids, seen_isbns, has_local_results=bool(results)
    )
    return results


@router.post("/import", response_model=BookRead, status_code=status.HTTP_200_OK)
def import_book(
    payload: BookImportRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> BookRead:
    try:
        book, created = book_service.import_book_from_google(
            db, google_books_id=payload.google_books_id
        )
    except GoogleBooksError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY) from exc

    db.commit()
    if created:
        response.status_code = status.HTTP_201_CREATED
    return _to_book_read(_reload(db, book.id))


def _catalog_transformer(
    db: Session,
    books: Sequence[Book],
) -> list[CatalogBookRead]:
    representatives = book_service.representative_engagements_by_book(
        db,
        [book.id for book in books],
    )

    return [_to_catalog_book_read(book, representatives.get(book.id)) for book in books]


@router.get("", response_model=AppPage[CatalogBookRead])
def list_books(
    db: Session = Depends(get_db),
) -> AppPage[CatalogBookRead]:
    return cast(
        AppPage[CatalogBookRead],
        paginate(
            db,
            book_service.catalog_books_query(),
            transformer=lambda books: _catalog_transformer(db, books),
        ),
    )


@router.get("/{book_id}", response_model=BookRead)
def get_book(book_id: uuid.UUID, db: Session = Depends(get_db)) -> BookRead:
    book = book_crud.get_or_raise(db, book_id, options=_BOOK_READ_OPTIONS)
    return _to_book_read(book)


@router.get("/{book_id}/engagements", response_model=list[EngagementRead])
def list_book_engagements(
    book_id: uuid.UUID, db: Session = Depends(get_db)
) -> list[EngagementRead]:
    engagements = engagement_service.list_for_book(db, book_id)
    return [EngagementRead.model_validate(e) for e in engagements]


@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(book_id: uuid.UUID, db: Session = Depends(get_db)) -> None:
    book = book_crud.get_or_raise(db, book_id)
    book_service.remove_book(db, book)
    db.commit()


@router.post(
    "/{book_id}/recommendations",
    response_model=BookRecommendationRead,
    status_code=status.HTTP_201_CREATED,
)
def add_recommender(
    book_id: uuid.UUID,
    payload: BookRecommendationWrite,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookRecommendationRead:
    book = book_crud.get_or_raise(db, book_id)
    book_recommendation = book_service.add_recommender_to_book(
        db, book.id, current_user.id, payload.name, payload.note
    )
    db.commit()
    db.refresh(book_recommendation)

    return BookRecommendationRead.model_validate(book_recommendation)


@router.get("/{book_id}/recommendations", response_model=list[BookRecommendationRead])
def list_book_recommendations(
    book_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> list[BookRecommendationRead]:
    book_crud.get_or_raise(db, book_id)
    recommendations = book_recommendation_crud.list_by(db, book_id=book_id)
    return [BookRecommendationRead.model_validate(rec) for rec in recommendations]


@router.delete(
    "/{book_id}/recommendations/{recommender_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_recommendation(
    book_id: uuid.UUID,
    recommender_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    book = book_crud.get_or_raise(db, book_id)
    recommender = recommender_crud.get_or_raise(db, recommender_id)
    book_service.delete_recommendation_from_book(
        db, book.id, current_user.id, recommender.id
    )
    db.commit()
