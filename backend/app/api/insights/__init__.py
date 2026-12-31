from __future__ import annotations

from fastapi import APIRouter

from app.api.insights import formats, recommenders, streak, totals, years

router = APIRouter(tags=["insights"])
router.include_router(formats.router, prefix="/insights")
router.include_router(recommenders.router, prefix="/insights")
router.include_router(streak.router, prefix="/insights")
router.include_router(totals.router, prefix="/insights")
router.include_router(years.router, prefix="/insights")
