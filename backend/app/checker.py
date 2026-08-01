import asyncio
import logging
import time
from dataclasses import dataclass

import httpx

from app.config import settings
from app.models import Check, Monitor

logger = logging.getLogger(__name__)

USER_AGENT = "uptime-monitor/1.0"


@dataclass(frozen=True)
class CheckResult:
    is_up: bool
    status_code: int | None = None
    response_time_ms: int | None = None
    error: str | None = None


def _describe(exc: Exception) -> str:
    if isinstance(exc, httpx.TooManyRedirects):
        return "Too many redirects"
    if isinstance(exc, httpx.TimeoutException):
        return f"Timed out after {settings.request_timeout_seconds:g}s"
    if isinstance(exc, httpx.ConnectError):
        return "Connection failed (host unreachable or DNS lookup failed)"
    if isinstance(exc, httpx.TransportError):
        return f"Network error: {type(exc).__name__}"
    return f"{type(exc).__name__}: {exc}"


async def check_url(url: str, client: httpx.AsyncClient | None = None) -> CheckResult:
    """Ping a single URL. Never raises: any failure is reported as a down result."""
    owns_client = client is None
    if client is None:
        client = httpx.AsyncClient(
            timeout=settings.request_timeout_seconds,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
        )

    started = time.perf_counter()
    try:
        response = await client.get(url)
    except Exception as exc:  # noqa: BLE001 - a failed ping is data, not an error
        return CheckResult(is_up=False, error=_describe(exc))
    else:
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return CheckResult(
            is_up=response.status_code < 400,
            status_code=response.status_code,
            response_time_ms=elapsed_ms,
            error=None if response.status_code < 400 else f"HTTP {response.status_code}",
        )
    finally:
        if owns_client:
            await client.aclose()


async def check_monitors(monitors: list[Monitor]) -> list[Check]:
    """Check every monitor concurrently and return the resulting (unsaved) Check rows."""
    if not monitors:
        return []

    semaphore = asyncio.Semaphore(settings.check_concurrency)
    async with httpx.AsyncClient(
        timeout=settings.request_timeout_seconds,
        follow_redirects=True,
        headers={"User-Agent": USER_AGENT},
    ) as client:

        async def run(monitor: Monitor) -> Check:
            async with semaphore:
                result = await check_url(monitor.url, client)
            logger.info(
                "checked %s -> %s",
                monitor.url,
                f"up in {result.response_time_ms}ms" if result.is_up else f"down: {result.error}",
            )
            return Check(
                monitor_id=monitor.id,
                is_up=result.is_up,
                status_code=result.status_code,
                response_time_ms=result.response_time_ms,
                error=result.error,
            )

        return list(await asyncio.gather(*(run(m) for m in monitors)))
