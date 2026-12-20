from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class StreakRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    count: int
    logged_today: bool


class ReadingTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    books: int
    pages: int
    minutes: int


class YearlyTotalsRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    year: ReadingTotalsRead
    months: list[ReadingTotalsRead] = Field(min_length=12, max_length=12)
