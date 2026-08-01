import httpx
import respx

from app.checker import check_url


@respx.mock
async def test_successful_response_is_up():
    respx.get("https://example.com/").mock(return_value=httpx.Response(200))

    result = await check_url("https://example.com/")

    assert result.is_up
    assert result.status_code == 200
    assert result.response_time_ms is not None
    assert result.error is None


@respx.mock
async def test_server_error_is_down_but_still_timed():
    respx.get("https://example.com/").mock(return_value=httpx.Response(500))

    result = await check_url("https://example.com/")

    assert not result.is_up
    assert result.status_code == 500
    assert result.response_time_ms is not None
    assert result.error == "HTTP 500"


@respx.mock
async def test_redirect_is_followed_to_final_status():
    respx.get("https://example.com/").mock(
        return_value=httpx.Response(301, headers={"Location": "https://example.com/final"})
    )
    respx.get("https://example.com/final").mock(return_value=httpx.Response(200))

    result = await check_url("https://example.com/")

    assert result.is_up
    assert result.status_code == 200


@respx.mock
async def test_unreachable_host_is_down_with_reason():
    respx.get("https://nope.invalid/").mock(side_effect=httpx.ConnectError("dns failure"))

    result = await check_url("https://nope.invalid/")

    assert not result.is_up
    assert result.status_code is None
    assert "Connection failed" in result.error


@respx.mock
async def test_timeout_is_down_with_reason():
    respx.get("https://slow.example/").mock(side_effect=httpx.ReadTimeout("too slow"))

    result = await check_url("https://slow.example/")

    assert not result.is_up
    assert "Timed out" in result.error
