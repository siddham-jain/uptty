import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import func, select

from app.config import settings
from app.db import SessionLocal, engine, init_db
from app.models import Monitor
from app.routes import router
from app.scheduler import create_scheduler

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger(__name__)

# one reachable and one unreachable target, so a fresh `docker compose up`
# demonstrates both up and down states without any manual setup
DEFAULT_MONITORS = [
    ("Example (healthy)", "https://example.com/"),
    ("Broken host (unreachable)", "https://this-host-does-not-exist.invalid/"),
]


async def seed_default_monitors() -> None:
    async with SessionLocal() as session:
        if await session.scalar(select(func.count()).select_from(Monitor)):
            return
        session.add_all(Monitor(name=name, url=url) for name, url in DEFAULT_MONITORS)
        await session.commit()
        logger.info("seeded %d default monitors", len(DEFAULT_MONITORS))


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    await init_db()
    if settings.seed_default_monitors:
        await seed_default_monitors()

    scheduler = create_scheduler()
    scheduler.start()
    logger.info("checking every %ds", settings.check_interval_seconds)
    try:
        yield
    finally:
        scheduler.shutdown(wait=False)
        await engine.dispose()


app = FastAPI(title="Uptime Monitor", version="1.0.0", lifespan=lifespan)
app.include_router(router)
