from __future__ import annotations

import datetime

from pydantic import BaseModel, ConfigDict, Field


class StreakRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    count: int
    logged_today: bool


class DailyLogTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    logged_on: datetime.date
    pages: int
    minutes: int


class MonthlyBookTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    books: int


class ReadingTotalsRead(MonthlyBookTotalsRead):
    model_config = ConfigDict(extra="forbid")

    pages: int
    minutes: int


class YearlyTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    year: ReadingTotalsRead
    months: list[ReadingTotalsRead] = Field(min_length=12, max_length=12)
    days: list[DailyLogTotalsRead] = Field(max_length=366)


class RecommendersTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recommender: str
    total_books: int


class FormatTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    print: int
    digital_print: int
    digital: int
    audio_digital: int
    audio: int
    audio_print: int
