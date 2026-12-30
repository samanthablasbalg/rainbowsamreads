from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.insights import MAX_YEAR, MIN_YEAR, get_insight_years

router = APIRouter()


@router.get("/years")
def get_years(
    current_year: Annotated[int, Query(ge=MIN_YEAR, le=MAX_YEAR)],
    db: Session = Depends(get_db),
) -> list[int]:
    return get_insight_years(db, current_year)
