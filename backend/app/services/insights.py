from __future__ import annotations

import calendar
import datetime

from sqlalchemy import (
    DateTime,
    Integer,
    cast,
    column,
    desc,
    distinct,
    extract,
    func,
    select,
)
from sqlalchemy.dialects.postgresql import aggregate_order_by
from sqlalchemy.orm import Session

from app.models.book import BookRecommendation
from app.models.edition import Edition, EngagementEdition
from app.models.engagement import Engagement
from app.models.enums import LogUnit
from app.models.progress_log import ProgressLog
from app.models.recommender import Recommender
from app.schemas import StreakRead
from app.schemas.insights import (
    DailyLogTotalsRead,
    FormatTotalsRead,
    MonthlyBookTotalsRead,
    ReadingTotalsRead,
    RecommendersTotalsRead,
)

MIN_YEAR = 1900
MAX_YEAR = 2500


def get_insight_years(db: Session, current_year: int) -> list[int]:
    first_log = select(func.min(ProgressLog.logged_on)).scalar_subquery()
    first_finish = select(func.min(Engagement.finished_on)).scalar_subquery()
    # PostgreSQL LEAST ignores nulls, so either chart can supply the first date.
    first_date: datetime.date | None = db.scalar(
        select(func.least(first_log, first_finish))
    )
    first_year = first_date.year if first_date else current_year
    start = max(MIN_YEAR, min(first_year, current_year))
    return list(range(start, current_year + 1))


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


def calculate_monthly_reading_totals(
    days: list[DailyLogTotalsRead],
    books: list[MonthlyBookTotalsRead],
) -> list[ReadingTotalsRead]:

    months = [
        ReadingTotalsRead(books=month.books, pages=0, minutes=0) for month in books
    ]

    for day in days:
        month = months[day.logged_on.month - 1]
        month.pages += day.pages
        month.minutes += day.minutes

    return months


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
        .order_by(ProgressLog.logged_on)
    ).all()

    return [
        DailyLogTotalsRead.model_validate(log, from_attributes=True) for log in logs
    ]


def get_monthly_book_totals(db: Session, year: int) -> list[MonthlyBookTotalsRead]:
    start_date = datetime.date(year, 1, 1)
    end_date = datetime.date(year, 12, 31)

    date_list = func.generate_series(start_date, end_date, "1 month").alias("month")
    month = column("month", DateTime)

    books = db.execute(
        select(
            func.count(Engagement.id).label("books"),
        )
        .select_from(date_list)
        .outerjoin(
            Engagement, func.date_trunc("month", Engagement.finished_on) == month
        )
        .group_by(month)
        .order_by(month)
    ).all()

    return [
        MonthlyBookTotalsRead.model_validate(book, from_attributes=True)
        for book in books
    ]


def get_recommender_totals(db: Session, year: int) -> list[RecommendersTotalsRead]:
    recommenders = db.execute(
        select(
            Recommender.name.label("recommender"),
            func.count(Engagement.id).label("total_books"),
        )
        .select_from(Recommender)
        .join(BookRecommendation, Recommender.id == BookRecommendation.recommender_id)
        .join(Engagement, BookRecommendation.book_id == Engagement.book_id)
        .where(
            func.date_trunc("year", Engagement.finished_on) == datetime.date(year, 1, 1)
        )
        .group_by(Recommender.name)
        .order_by(desc("total_books"))
    ).all()

    return [
        RecommendersTotalsRead.model_validate(recommender, from_attributes=True)
        for recommender in recommenders
    ]


def get_format_totals(db: Session, year: int) -> list[FormatTotalsRead]:

    engagements_by_format = (
        select(
            EngagementEdition.engagement_id.label("id"),
            # TODO: Refactor when upgrade to sqlalchemy 2.1 is complete
            func.array_agg(
                aggregate_order_by(distinct(Edition.format), Edition.format.desc())
            ).label("formats"),
        )
        .select_from(Engagement)
        .join(EngagementEdition, Engagement.id == EngagementEdition.engagement_id)
        .join(Edition, Edition.id == EngagementEdition.edition_id)
        .where(
            func.date_trunc("year", Engagement.finished_on) == datetime.date(year, 1, 1)
        )
        .group_by(EngagementEdition.engagement_id)
    ).cte("engagements_by_format")

    format_counts = db.execute(
        select(
            engagements_by_format.c.formats.label("formats"),
            func.count(engagements_by_format.c.id).label("count"),
        ).group_by(engagements_by_format.c.formats)
    ).all()

    print(format_counts)

    results = {
        "print": 0,
        "digital_print": 0,
        "digital": 0,
        "audio_digital": 0,
        "audio": 0,
        "audio_print": 0,
    }

    for formats, count in format_counts:
        format_key = "_".join(formats)
        results[format_key] = count

    return [
        FormatTotalsRead(format=format_key, count=count)
        for format_key, count in results.items()
    ]
