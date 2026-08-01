from datetime import datetime, timedelta, timezone

import httpx
import respx
from sqlalchemy import func, select

from app.models import Check, Monitor


def _mock_ok(url: str = "https://example.com/", status: int = 200):
    return respx.get(url).mock(return_value=httpx.Response(status))


async def test_health_reports_check_interval(client):
    response = await client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["check_interval_seconds"] > 0


@respx.mock
async def test_create_monitor_checks_it_immediately(client):
    _mock_ok()

    response = await client.post("/api/monitors", json={"url": "https://example.com"})

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "example.com"
    assert body["latest_check"]["is_up"] is True
    assert body["latest_check"]["status_code"] == 200
    assert body["uptime_24h"] == 100.0


@respx.mock
async def test_create_unreachable_monitor_is_recorded_as_down(client):
    respx.get("https://nope.invalid/").mock(side_effect=httpx.ConnectError("dns failure"))

    response = await client.post(
        "/api/monitors", json={"url": "https://nope.invalid", "name": "Broken"}
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Broken"
    assert body["latest_check"]["is_up"] is False
    assert body["latest_check"]["status_code"] is None
    assert body["uptime_24h"] == 0.0


@respx.mock
async def test_duplicate_url_is_rejected(client):
    _mock_ok()
    await client.post("/api/monitors", json={"url": "https://example.com"})

    response = await client.post("/api/monitors", json={"url": "https://example.com"})

    assert response.status_code == 409


async def test_invalid_url_is_rejected(client):
    response = await client.post("/api/monitors", json={"url": "not-a-url"})

    assert response.status_code == 422


async def test_list_monitors_computes_uptime_over_last_24h(client, session):
    monitor = Monitor(name="Flaky", url="https://flaky.example/")
    session.add(monitor)
    await session.flush()

    now = datetime.now(timezone.utc)
    session.add_all(
        [
            Check(monitor_id=monitor.id, is_up=True, status_code=200, response_time_ms=100,
                  checked_at=now - timedelta(minutes=3)),
            Check(monitor_id=monitor.id, is_up=True, status_code=200, response_time_ms=300,
                  checked_at=now - timedelta(minutes=2)),
            Check(monitor_id=monitor.id, is_up=False, status_code=500, response_time_ms=200,
                  checked_at=now - timedelta(minutes=1)),
            # outside the window, must not count
            Check(monitor_id=monitor.id, is_up=False, status_code=500, response_time_ms=999,
                  checked_at=now - timedelta(days=3)),
        ]
    )
    await session.commit()

    response = await client.get("/api/monitors")

    assert response.status_code == 200
    [body] = response.json()
    assert body["uptime_24h"] == 66.67
    assert body["avg_response_time_ms"] == 200
    assert body["latest_check"]["status_code"] == 500
    # oldest-first, so the ui strip reads left to right
    assert [c["response_time_ms"] for c in body["recent_checks"]] == [999, 100, 300, 200]


@respx.mock
async def test_check_now_appends_a_check(client):
    _mock_ok()
    created = (await client.post("/api/monitors", json={"url": "https://example.com"})).json()

    response = await client.post(f"/api/monitors/{created['id']}/check")

    assert response.status_code == 200
    checks = (await client.get(f"/api/monitors/{created['id']}/checks")).json()
    assert len(checks) == 2


@respx.mock
async def test_delete_removes_monitor_and_its_checks(client, session):
    _mock_ok()
    created = (await client.post("/api/monitors", json={"url": "https://example.com"})).json()

    response = await client.delete(f"/api/monitors/{created['id']}")

    assert response.status_code == 204
    assert (await client.get("/api/monitors")).json() == []
    assert await session.scalar(select(func.count()).select_from(Check)) == 0


async def test_unknown_monitor_returns_404(client):
    response = await client.get("/api/monitors/00000000-0000-0000-0000-000000000000/checks")

    assert response.status_code == 404
