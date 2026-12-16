from enum import IntEnum
from typing import TypeVar

from fastapi import Query
from fastapi_pagination import Page, Params
from fastapi_pagination.customization import (
    CustomizedPage,
    UseFieldsAliases,
    UseName,
    UseParams,
)

T = TypeVar("T")


class AllowedPageSize(IntEnum):
    TEN = 10
    TWENTY = 20
    FIFTY = 50


class AppParams(Params):
    size: AllowedPageSize = Query(10, alias="page_size")


AppPage = CustomizedPage[
    Page[T],
    UseName("AppPage"),
    UseParams(AppParams),
    UseFieldsAliases(size="page_size"),
]
