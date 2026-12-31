from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.exceptions import InvalidOperationError
from app.schemas.insights import FormatTotalsRead
from app.services.insights import MAX_YEAR, MIN_YEAR, get_format_totals

router = APIRouter()


@router.get("/formats", response_model=list[FormatTotalsRead])
def get_formats(
    year: int,
    db: Session = Depends(get_db),
) -> list[FormatTotalsRead]:
    if year < MIN_YEAR or year > MAX_YEAR:
        raise InvalidOperationError("Year must be between 1900 and 2500")

    return get_format_totals(db, year)
