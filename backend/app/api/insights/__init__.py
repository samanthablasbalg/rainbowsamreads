from __future__ import annotations

from fastapi import APIRouter

from app.api.insights import streak
from app.api.insights import totals

router = APIRouter(tags=["insights"])
router.include_router(streak.router, prefix="/insights")
router.include_router(totals.router, prefix="/insights")
