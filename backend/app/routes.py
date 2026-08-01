import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import service
from app.config import settings
from app.db import get_session
from app.models import Monitor
from app.schemas import CheckRead, HealthRead, MonitorCreate, MonitorRead

router = APIRouter(prefix="/api")

Session = Annotated[AsyncSession, Depends(get_session)]


@router.get("/health", response_model=HealthRead)
async def health() -> HealthRead:
    return HealthRead(status="ok", check_interval_seconds=settings.check_interval_seconds)


@router.get("/monitors", response_model=list[MonitorRead])
async def list_monitors(session: Session) -> list[MonitorRead]:
    summaries = await service.list_monitor_summaries(session)
    return [MonitorRead.from_summary(s) for s in summaries]


@router.post("/monitors", response_model=MonitorRead, status_code=status.HTTP_201_CREATED)
async def create_monitor(payload: MonitorCreate, session: Session) -> MonitorRead:
    url = str(payload.url)
    if await session.scalar(select(Monitor).where(Monitor.url == url)):
        raise HTTPException(status.HTTP_409_CONFLICT, "This URL is already being monitored")

    monitor = Monitor(name=payload.resolved_name(), url=url)
    session.add(monitor)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This URL is already being monitored")
    await session.refresh(monitor)

    # check straight away so the new card shows real state instead of "pending"
    check = await service.run_check(session, monitor)
    summary = service.MonitorSummary(monitor=monitor, recent_checks=[check])
    summary.uptime_24h = 100.0 if check.is_up else 0.0
    summary.avg_response_time_ms = check.response_time_ms
    return MonitorRead.from_summary(summary)


@router.delete("/monitors/{monitor_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_monitor(monitor_id: uuid.UUID, session: Session) -> Response:
    monitor = await _get_or_404(session, monitor_id)
    await session.delete(monitor)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/monitors/{monitor_id}/checks", response_model=list[CheckRead])
async def list_checks(
    monitor_id: uuid.UUID,
    session: Session,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
) -> list[CheckRead]:
    await _get_or_404(session, monitor_id)
    checks = await service.list_checks(session, monitor_id, limit)
    return [CheckRead.model_validate(c) for c in checks]


@router.post("/monitors/{monitor_id}/check", response_model=CheckRead)
async def check_now(monitor_id: uuid.UUID, session: Session) -> CheckRead:
    monitor = await _get_or_404(session, monitor_id)
    check = await service.run_check(session, monitor)
    return CheckRead.model_validate(check)


async def _get_or_404(session: AsyncSession, monitor_id: uuid.UUID) -> Monitor:
    monitor = await session.get(Monitor, monitor_id)
    if monitor is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Monitor not found")
    return monitor
