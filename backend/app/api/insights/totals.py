from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.exceptions import InvalidOperationError
from app.schemas.insights import ReadingTotalsRead, YearlyTotalsRead
from app.services.insights import (
    calculate_monthly_reading_totals,
    get_daily_log_totals,
    get_monthly_book_totals,
)

router = APIRouter()


@router.get("/totals", response_model=YearlyTotalsRead)
def get_totals(
    year: int,
    db: Session = Depends(get_db),
) -> YearlyTotalsRead:
    if year < 1900 or year > 2500:
        raise InvalidOperationError("Year must be between 1900 and 2500")

    books = get_monthly_book_totals(db, year)
    days = get_daily_log_totals(db, year)
    months = calculate_monthly_reading_totals(days, books)

    totals = ReadingTotalsRead(
        books=sum(month.books for month in books),
        pages=sum(month.pages for month in months),
        minutes=sum(month.minutes for month in months),
    )

    return YearlyTotalsRead(year=totals, months=months, days=days)
