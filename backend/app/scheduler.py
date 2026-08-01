import logging
from datetime import datetime

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.config import settings
from app.db import SessionLocal
from app.service import run_all_checks

logger = logging.getLogger(__name__)


async def sweep() -> None:
    try:
        async with SessionLocal() as session:
            checked = await run_all_checks(session)
        logger.info("sweep complete: %d monitor(s) checked", checked)
    except Exception:  # noqa: BLE001 - a failed sweep must not kill the scheduler
        logger.exception("sweep failed")


def create_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler()
    scheduler.add_job(
        sweep,
        trigger="interval",
        seconds=settings.check_interval_seconds,
        id="sweep",
        # skip a tick rather than pile up if a sweep outlives its interval
        max_instances=1,
        coalesce=True,
        next_run_time=datetime.now(),
    )
    return scheduler
