import pytest

from conftest import ENGINE_PORT, HEALTH_PATH


def _guarded_status(client_addr, host=f"127.0.0.1:{ENGINE_PORT}"):
    import asyncio

    from app.core.local_guard import LocalGuard

    async def inner(scope, receive, send):
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    sent = []

    async def receive():
        return {"type": "http.request", "body": b""}

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "method": "GET", "path": HEALTH_PATH, "headers": [(b"host", host.encode())], "client": client_addr}
    asyncio.run(LocalGuard(inner, [])(scope, receive, send))
    return sent[0]["status"]


@pytest.mark.parametrize("peer", [("192.168.1.20", 50000), ("10.0.0.5", 50000), ("fe80::1", 50000), ("::ffff:192.168.1.20", 50000)])
def test_a_request_from_another_computer_is_refused_even_with_a_loopback_host(peer):
    assert _guarded_status(peer) == 403


@pytest.mark.parametrize("peer", [("127.0.0.1", 50000), ("::1", 50000), ("::ffff:127.0.0.1", 50000), None])
def test_a_request_from_this_computer_passes(peer):
    assert _guarded_status(peer) == 200
