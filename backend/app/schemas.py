import uuid
from datetime import datetime, timezone
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, HttpUrl, field_validator

from app.service import MonitorSummary


def _as_utc(value: datetime) -> datetime:
    # sqlite drops tzinfo on the way out; the api always speaks utc
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


UtcDatetime = Annotated[datetime, AfterValidator(_as_utc)]


class MonitorCreate(BaseModel):
    url: HttpUrl
    name: str | None = Field(default=None, max_length=200)

    @field_validator("name")
    @classmethod
    def blank_name_is_none(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None

    def resolved_name(self) -> str:
        if self.name:
            return self.name
        path = (self.url.path or "").rstrip("/")
        return (f"{self.url.host}{path}" if self.url.host else str(self.url))[:200]


class CheckRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    is_up: bool
    status_code: int | None
    response_time_ms: int | None
    error: str | None
    checked_at: UtcDatetime


class MonitorRead(BaseModel):
    id: uuid.UUID
    name: str
    url: str
    created_at: UtcDatetime
    latest_check: CheckRead | None
    recent_checks: list[CheckRead]
    uptime_24h: float | None
    avg_response_time_ms: int | None

    @classmethod
    def from_summary(cls, summary: MonitorSummary) -> "MonitorRead":
        return cls(
            id=summary.monitor.id,
            name=summary.monitor.name,
            url=summary.monitor.url,
            created_at=summary.monitor.created_at,
            latest_check=CheckRead.model_validate(summary.latest_check)
            if summary.latest_check
            else None,
            # oldest first so the ui can render the strip left-to-right
            recent_checks=[CheckRead.model_validate(c) for c in reversed(summary.recent_checks)],
            uptime_24h=summary.uptime_24h,
            avg_response_time_ms=summary.avg_response_time_ms,
        )


class HealthRead(BaseModel):
    status: str
    check_interval_seconds: int
