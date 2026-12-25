from __future__ import annotations

import calendar
import datetime

from sqlalchemy import Integer, cast, extract, func, select
from sqlalchemy.orm import Session

from app.models.engagement import Engagement
from app.models.enums import LogUnit
from app.models.progress_log import ProgressLog
from app.schemas import StreakRead
from app.schemas.insights import DailyLogTotalsRead, ReadingTotalsRead


def _last_day_of_month(d: datetime.date) -> datetime.date:
    days_in_month = calendar.monthrange(d.year, d.month)[1]
    return d.replace(day=days_in_month)


def calculate_streak(db: Session, date: datetime.date) -> StreakRead:
    deduplicated_logs = (
        select(ProgressLog.logged_on)
        .where(ProgressLog.logged_on <= date)
        .distinct()
        .cte("deduplicated_logs")
    )
    row_number = func.row_number().over(order_by=deduplicated_logs.c.logged_on)
    sequenced_logs = select(
        deduplicated_logs.c.logged_on,
        row_number.label("rn"),
        (deduplicated_logs.c.logged_on - cast(row_number, Integer)).label(
            "island_anchor"
        ),
    ).cte("sequenced_logs")

    streak_start = func.min(sequenced_logs.c.logged_on)

    statement = (
        select(
            streak_start.label("streak_start"),
            func.max(sequenced_logs.c.logged_on).label("streak_end"),
            func.count().label("consecutive_days"),
        )
        .group_by(sequenced_logs.c.island_anchor)
        .order_by(streak_start.desc())
    )

    streaks = db.execute(statement).all()
    logged_today = True if streaks and streaks[0].streak_end == date else False
    logged_yesterday = (
        True
        if streaks and streaks[0].streak_end == (date - datetime.timedelta(days=1))
        else False
    )
    if not streaks or (not logged_today and not logged_yesterday):
        return StreakRead(count=0, logged_today=False)

    return StreakRead(count=streaks[0].consecutive_days, logged_today=logged_today)


def calculate_reading_totals(
    db: Session, first_date: datetime.date
) -> ReadingTotalsRead:
    # error check: make sure date is the first day of a month

    last_date = _last_day_of_month(first_date)

    pages, minutes = db.execute(
        select(
            func.coalesce(
                func.sum(ProgressLog.end - ProgressLog.start).filter(
                    ProgressLog.unit == LogUnit.pages
                ),
                0,
            ),
            func.coalesce(
                func.sum(ProgressLog.end - ProgressLog.start).filter(
                    ProgressLog.unit == LogUnit.minutes
                ),
                0,
            ),
        )
        .where(ProgressLog.logged_on >= first_date)
        .where(ProgressLog.logged_on <= last_date)
    ).one()

    books = db.execute(
        select(func.count())
        .select_from(Engagement)
        .where(Engagement.finished_on >= first_date)
        .where(Engagement.finished_on <= last_date)
    ).scalar_one()

    return ReadingTotalsRead(books=books, minutes=minutes, pages=pages)


def get_daily_log_totals(db: Session, year: int) -> list[DailyLogTotalsRead]:
    logs = db.execute(
        select(
            ProgressLog.logged_on,
            func.coalesce(
                func.sum(ProgressLog.end - ProgressLog.start).filter(
                    ProgressLog.unit == LogUnit.pages
                ),
                0,
            ).label("pages"),
            func.coalesce(
                func.sum(ProgressLog.end - ProgressLog.start).filter(
                    ProgressLog.unit == LogUnit.minutes
                ),
                0,
            ).label("minutes"),
        )
        .where(extract("YEAR", ProgressLog.logged_on) == year)
        .group_by(ProgressLog.logged_on)
    ).all()

    return [
        DailyLogTotalsRead.model_validate(log, from_attributes=True) for log in logs
    ]
