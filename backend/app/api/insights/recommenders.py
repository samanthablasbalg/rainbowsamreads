from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.exceptions import InvalidOperationError
from app.schemas.insights import RecommendersTotalsRead
from app.services.insights import get_recommender_totals

router = APIRouter()


@router.get("/recommenders", response_model=list[RecommendersTotalsRead])
def get_recommenders(
    year: int,
    db: Session = Depends(get_db),
) -> list[RecommendersTotalsRead]:
    if year < 1900 or year > 2500:
        raise InvalidOperationError("Year must be between 1900 and 2500")

    return get_recommender_totals(db, year)
