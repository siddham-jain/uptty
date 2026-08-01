import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.checker import check_monitors
from app.models import Check, Monitor

RECENT_CHECKS_PER_MONITOR = 30
UPTIME_WINDOW = timedelta(hours=24)


@dataclass
class MonitorSummary:
    monitor: Monitor
    recent_checks: list[Check] = field(default_factory=list)
    uptime_24h: float | None = None
    avg_response_time_ms: int | None = None

    @property
    def latest_check(self) -> Check | None:
        return self.recent_checks[0] if self.recent_checks else None


async def list_monitor_summaries(session: AsyncSession) -> list[MonitorSummary]:
    """Assembled from three fixed queries rather than one query per monitor."""
    monitors = (await session.scalars(select(Monitor).order_by(Monitor.created_at))).all()
    if not monitors:
        return []

    summaries = {monitor.id: MonitorSummary(monitor=monitor) for monitor in monitors}

    for check in await _recent_checks(session):
        summaries[check.monitor_id].recent_checks.append(check)

    for monitor_id, total, up_count, avg_ms in await _uptime_stats(session):
        summary = summaries[monitor_id]
        summary.uptime_24h = round(100 * up_count / total, 2) if total else None
        summary.avg_response_time_ms = int(avg_ms) if avg_ms is not None else None

    return list(summaries.values())


async def _recent_checks(session: AsyncSession) -> list[Check]:
    """The newest N checks for every monitor, in one window-function query."""
    rank = (
        func.row_number()
        .over(partition_by=Check.monitor_id, order_by=Check.checked_at.desc())
        .label("rank")
    )
    ranked = select(Check, rank).subquery()
    recent = aliased(Check, ranked)

    result = await session.scalars(
        select(recent)
        .where(ranked.c.rank <= RECENT_CHECKS_PER_MONITOR)
        .order_by(recent.checked_at.desc())
    )
    return list(result.all())


async def _uptime_stats(session: AsyncSession):
    since = datetime.now(timezone.utc) - UPTIME_WINDOW
    result = await session.execute(
        select(
            Check.monitor_id,
            func.count().label("total"),
            func.sum(case((Check.is_up, 1), else_=0)).label("up_count"),
            func.avg(Check.response_time_ms).label("avg_ms"),
        )
        .where(Check.checked_at >= since)
        .group_by(Check.monitor_id)
    )
    return result.all()


async def list_checks(session: AsyncSession, monitor_id: uuid.UUID, limit: int) -> list[Check]:
    result = await session.scalars(
        select(Check)
        .where(Check.monitor_id == monitor_id)
        .order_by(Check.checked_at.desc())
        .limit(limit)
    )
    return list(result.all())


async def run_check(session: AsyncSession, monitor: Monitor) -> Check:
    [check] = await check_monitors([monitor])
    session.add(check)
    await session.commit()
    await session.refresh(check)
    return check


async def run_all_checks(session: AsyncSession) -> int:
    monitors = list((await session.scalars(select(Monitor))).all())
    checks = await check_monitors(monitors)
    session.add_all(checks)
    await session.commit()
    return len(checks)
