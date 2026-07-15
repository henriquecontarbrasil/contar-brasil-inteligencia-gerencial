from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class ImportResponse(BaseModel):
    id: int
    company: str
    document: str | None
    competence: str
    version: int
    filename: str
    active: bool
    status: str
    revenue: Decimal | None
    result: Decimal | None
    warnings: list[str]
    errors: list[str]
    account_count: int
    created_at: datetime


class BatchImportResponse(BaseModel):
    imports: list[ImportResponse]

