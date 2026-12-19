from __future__ import annotations

import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.insights import ReadingTotalsRead
from app.services.insights import calculate_reading_totals

router = APIRouter()


@router.get("/totals", response_model=ReadingTotalsRead)
def get_streak(
    date: datetime.date,
    db: Session = Depends(get_db),
) -> ReadingTotalsRead:
    return ReadingTotalsRead.model_validate(calculate_reading_totals(db, first_date=date))
