import asyncio
import importlib
import json
import logging
import os
import stat
import subprocess
import sys
import time

import httpx
import pytest

from conftest import ENGINE_PORT, MCP_PATH, REPO, agent_headers, window_headers

WINDOW_ORIGIN = "http://localhost:5230"
BRIDGE = "x-formpath-bridge"
IMAGE = "/api/claude/chat/image/standard.png"
OK = {"content": [{"type": "text", "text": "done"}]}


def mcp():
    return importlib.import_module("app.routers.mcp")


def rpc(bare, method, params=None, headers=None, rid=1):
    return bare.post(MCP_PATH, json={"jsonrpc": "2.0", "id": rid, "method": method, "params": params or {}}, headers=agent_headers() if headers is None else headers)


def tool_call(bare, name, args):
    r = rpc(bare, "tools/call", {"name": name, "arguments": args})
    assert r.status_code == 200, r.text
    return r.json()["result"]


def text_of(result):
    return " ".join(c.get("text", "") for c in result.get("content", []) if isinstance(c, dict))


@pytest.fixture(autouse=True)
def fresh_bridge(app):
    m = mcp()

    def clear():
        m._ready = None
        m._allowed = False
        m._declined_until = 0.0
        m._seen = 0.0
        m._secret = None
        for held in (m._pending, m._waiting, m._delivered, m._questions, m._clients):
            held.clear()
    clear()
    yield
    clear()


@pytest.fixture
def agent_dir():
    from app.services import agent_paths

    return agent_paths.agent_dir()


@pytest.fixture
def outside(tmp_path):
    folder = tmp_path / "outside"
    folder.mkdir()
    return folder


class Window:
    def __init__(self, c):
        self.c = c
        self.secret = None

    async def open(self):
        r = await self.c.post("/api/mcp/bridge/session", headers={"origin": WINDOW_ORIGIN})
        assert r.status_code == 200, r.text
        self.secret = r.json()["secret"]

    async def poll(self):
        r = await self.c.post("/api/mcp/bridge/next", headers={"origin": WINDOW_ORIGIN, BRIDGE: self.secret}, json={"allowed": True})
        return r.json() if r.status_code == 200 else None

    async def answer(self, item, result):
        r = await self.c.post("/api/mcp/bridge/result", headers={"origin": WINDOW_ORIGIN, BRIDGE: self.secret}, json={"id": item["id"], "result": result})
        assert r.status_code == 200, r.text


def clients(app):
    base = f"http://127.0.0.1:{ENGINE_PORT}"
    return (httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=base, headers=window_headers()),
            httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=base, headers=agent_headers()))


async def agent_call(agent, name, args, who="standard-agent"):
    init = await agent.post(MCP_PATH, json={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-11-25", "clientInfo": {"name": who, "version": "1"}}})
    sid = init.headers["mcp-session-id"]
    r = await agent.post(MCP_PATH, json={"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": name, "arguments": args}}, headers={"mcp-session-id": sid})
    assert r.status_code == 200, r.text
    return r.json()["result"]


async def until_live():
    for _ in range(100):
        if mcp()._seen:
            return
        await asyncio.sleep(0.05)
    raise AssertionError("the window never started polling")


def asked(app, name, args, answer, who="standard-agent", work=OK):
    """Calls a tool as an outside agent, answers the question the window gets, and returns (question, result)."""
    async def go():
        window, agent = clients(app)
        async with window, agent:
            w = Window(window)
            await w.open()
            first = asyncio.create_task(w.poll())
            await until_live()
            pending = asyncio.create_task(agent_call(agent, name, args, who))
            item = await asyncio.wait_for(first, 10)
            assert item and item["name"] == "__consent__", item
            await w.answer(item, answer)
            if answer.get("allowed"):
                nxt = await asyncio.wait_for(w.poll(), 10)
                while nxt and nxt["name"] == "__withdrawn__":
                    nxt = await asyncio.wait_for(w.poll(), 10)
                if nxt and not nxt["name"].startswith("__consent"):
                    await w.answer(nxt, work)
            return item["arguments"], await asyncio.wait_for(pending, 10)
    return asyncio.run(asyncio.wait_for(go(), 40))


def unasked(app, name, args, who="standard-agent"):
    """Calls a tool with a window open; the first thing the window gets must be the work, not a question."""
    async def go():
        window, agent = clients(app)
        async with window, agent:
            w = Window(window)
            await w.open()
            first = asyncio.create_task(w.poll())
            await until_live()
            pending = asyncio.create_task(agent_call(agent, name, args, who))
            item = await asyncio.wait_for(first, 10)
            assert item and item["name"] != "__consent__", item
            await w.answer(item, OK)
            return await asyncio.wait_for(pending, 10)
    return asyncio.run(asyncio.wait_for(go(), 40))


# The window key and the guard


@pytest.mark.parametrize("path", ["/api/capabilities", "/api/commands", "/api/mcp/status", "/api/agents/folders", "/api/claude/status"])
def test_api_reads_need_a_key(bare, path):
    assert bare.get(path).status_code == 403
    assert bare.get(path, headers={"origin": WINDOW_ORIGIN}).status_code == 403


@pytest.mark.parametrize("path", ["/api/health", "/api/version"])
def test_health_and_version_stay_open(bare, path):
    assert bare.get(path).status_code == 200


def test_mcp_needs_the_agent_key_and_refuses_with_403(bare):
    assert rpc(bare, "tools/list", headers={}).status_code == 403
    assert rpc(bare, "tools/list", headers={"authorization": "Bearer not-the-key"}).status_code == 403
    assert rpc(bare, "tools/list", headers={"authorization": "Basic x"}).status_code == 403
    listed = rpc(bare, "tools/list")
    assert listed.status_code == 200 and len(listed.json()["result"]["tools"]) == len(mcp().TOOLS)


@pytest.mark.parametrize("method,path", [
    ("GET", "/api/agents/folders"), ("POST", "/api/agents/folders"), ("POST", "/api/window/ticket"), ("POST", "/api/window/signing-key"),
    ("POST", "/api/mcp/bridge/session"), ("POST", "/api/mcp/bridge/next"), ("POST", "/api/mcp/bridge/stop"), ("POST", "/api/terminal"),
    ("POST", "/api/commands/zoom-in"), ("POST", "/api/commands/catalogue"), ("GET", "/api/mcp/status"), ("GET", "/api/claude/chat"),
])
def test_the_agent_key_opens_nothing_the_window_owns(bare, method, path):
    r = bare.request(method, path, json={}, headers={**agent_headers(), "origin": WINDOW_ORIGIN})
    assert r.status_code == 403


@pytest.mark.parametrize("path", ["/api/commands", "/api/capabilities"])
def test_the_agent_key_opens_the_catalogue_reads(bare, path):
    assert bare.get(path, headers=agent_headers()).status_code != 403


@pytest.mark.parametrize("path", ["/api//agents/folders", "/api/./agents/folders", "/api/commands/../agents/folders", "/mcp/../api/agents/folders", "/api/commands/%2e%2e/agents/folders"])
def test_odd_paths_are_not_a_way_around_the_guard(bare, path):
    assert bare.get(path, headers=agent_headers()).status_code in (403, 404)
    assert bare.get(path).status_code in (403, 404)


def test_the_agent_key_file_is_private_and_only_its_digest_is_kept(tmp_path):
    from app.core import agent_key

    saved = dict(agent_key._STATE)
    try:
        path = agent_key.issue(tmp_path)
        token = agent_key.read(tmp_path)
        if os.name != "nt":
            assert stat.S_IMODE(os.stat(path).st_mode) == 0o600
        assert agent_key.valid(token) and not agent_key.valid(token + "x") and not agent_key.valid(None)
        assert token not in json.dumps({k: str(v) for k, v in agent_key._STATE.items()})
        path.write_text("someone-else\n")
        agent_key.withdraw()
        assert path.read_text() == "someone-else\n"
    finally:
        agent_key._STATE.update(saved)


def test_the_engine_writes_a_fresh_agent_key_each_start(engine):
    key = (engine["data"] / "mcp-agent.key").read_text().strip()
    assert len(key) >= 32
    if os.name != "nt":
        assert stat.S_IMODE(os.stat(engine["data"] / "mcp-agent.key").st_mode) == 0o600


# Signed URL tickets


def signed(path, exp=None, query=""):
    from app.core import window_key

    exp = int(time.time()) + 600 if exp is None else exp
    sig = window_key.sign(path, exp, query)
    extra = f"{query}&" if query else ""
    return f"{path}?{extra}{window_key.SIGNATURE_PARAMS[0]}={exp}&{window_key.SIGNATURE_PARAMS[1]}={sig}"


def test_a_signed_url_opens_one_element_read(bare):
    assert bare.get(IMAGE).status_code == 403
    assert bare.get(signed(IMAGE)).status_code != 403


def test_a_signed_url_is_bound_to_its_path_and_time(bare):
    other = signed("/api/claude/chat/image/other.png").split("?", 1)[1]
    assert bare.get(f"{IMAGE}?{other}").status_code == 403
    assert bare.get(signed(IMAGE, int(time.time()) - 5)).status_code == 403
    assert bare.get(signed(IMAGE, int(time.time()) + 86_400)).status_code == 403
    assert bare.get(f"{IMAGE}?fpx=abc&fps=abc").status_code == 403


def test_a_signed_url_is_bound_to_its_query(bare):
    from app.core import window_key

    exp = int(time.time()) + 600
    sig = window_key.sign(IMAGE, exp, "a=1&b=2")
    assert bare.get(f"{IMAGE}?b=2&a=1&fpx={exp}&fps={sig}").status_code != 403
    assert bare.get(f"{IMAGE}?a=1&b=3&fpx={exp}&fps={sig}").status_code == 403
    assert bare.get(f"{IMAGE}?a=1&b=2&c=3&fpx={exp}&fps={sig}").status_code == 403


def test_a_non_ascii_signature_is_refused_not_an_error(bare):
    exp = int(time.time()) + 600
    assert bare.get(f"{IMAGE}?fpx={exp}&fps=%C3%A9").status_code == 403
    assert bare.get(f"{IMAGE}?fpx=%D9%A1%D9%A2&fps=x").status_code == 403


def test_signatures_stay_out_of_the_access_log():
    from app.core import window_key

    record = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, "%s", (f"{IMAGE}?a=1&fpx=123&fps=secretsig",), None)
    window_key.HideSignatures().filter(record)
    assert "secretsig" not in str(record.args)


def test_a_signed_url_never_opens_a_json_read_or_a_write(bare):
    assert bare.get(signed("/api/capabilities")).status_code == 403
    assert bare.post(signed(IMAGE)).status_code == 403


def test_the_signing_key_is_only_given_to_the_window(bare, client):
    assert bare.post("/api/window/signing-key").status_code == 403
    grant = client.post("/api/window/signing-key").json()
    assert grant["params"] == ["fpx", "fps"] and grant["key"] and grant["max"] >= 1800


def test_the_window_signer_matches_the_engine():
    from app.core import window_key

    assert window_key.canonical_query("b=2&a=1&fps=x&fpx=1") == '[["a","1"],["b","2"]]'
    assert window_key.sign(IMAGE, 1_900_000_000) == window_key.sign(IMAGE, 1_900_000_000)
    assert "fpx" in (REPO / "frontend" / "src" / "io" / "signed-url.ts").read_text()


# The claim


@pytest.fixture
def unclaimed(monkeypatch):
    from app.core import window_key

    monkeypatch.setitem(window_key.STATE, "claimed", False)
    monkeypatch.setitem(window_key.STATE, "secondClaim", False)
    monkeypatch.delenv(window_key.STDOUT_ENV, raising=False)
    monkeypatch.setenv(window_key.CLAIM_PRINT_ENV, "1")
    monkeypatch.setitem(window_key._SESSION, "path", None)
    return window_key


def test_no_first_come_claim(bare, unclaimed):
    assert bare.post("/api/window/key").status_code == 403
    assert bare.post("/api/window/key", json={}).status_code == 403
    assert unclaimed.STATE["claimed"] is False


def test_a_wrong_code_is_refused(bare, unclaimed):
    assert bare.post("/api/window/key", json={"code": "wrong"}).status_code == 403
    assert bare.post("/api/window/key", json={"code": ["x"]}).status_code == 403


def test_the_launcher_code_claims_once(bare, unclaimed):
    first = bare.post("/api/window/key", json={"code": unclaimed.CLAIM_CODE})
    assert first.status_code == 200 and unclaimed.valid(first.json()["key"])
    assert bare.post("/api/window/key", json={"code": unclaimed.CLAIM_CODE}).status_code == 409
    assert bare.post("/api/window/key", json={"code": "wrong"}).status_code == 403


def test_with_no_terminal_the_claim_does_not_exist(bare, unclaimed, monkeypatch):
    monkeypatch.delenv(unclaimed.CLAIM_PRINT_ENV)
    assert bare.post("/api/window/key", json={"code": unclaimed.CLAIM_CODE}).status_code == 404


def test_the_desktop_shell_has_no_claim(bare, unclaimed, monkeypatch):
    monkeypatch.setenv(unclaimed.STDOUT_ENV, "1")
    assert bare.post("/api/window/key", json={"code": unclaimed.CLAIM_CODE}).status_code == 404


def test_the_claim_code_is_not_left_in_the_environment():
    from app.core import window_key

    assert window_key.CLAIM_ENV not in os.environ


def test_announce_prints_only_when_it_may(unclaimed, monkeypatch, capsys):
    assert unclaimed.announce("http://127.0.0.1:1")
    assert f"#claim={unclaimed.CLAIM_CODE}" in capsys.readouterr().err
    monkeypatch.delenv(unclaimed.CLAIM_PRINT_ENV)
    assert not unclaimed.announce("http://127.0.0.1:1")
    assert capsys.readouterr().err == ""


def test_a_reload_keeps_the_claim_closed_and_stores_digests_only(tmp_path, unclaimed, monkeypatch):
    monkeypatch.setattr(unclaimed, "_CLAIM_GIVEN", unclaimed.CLAIM_CODE)
    monkeypatch.setitem(unclaimed._SESSION, "path", tmp_path / unclaimed.SESSION_FILE)
    monkeypatch.setitem(unclaimed._DIGESTS, "key", unclaimed._DIGESTS["key"])
    key = unclaimed.claim(unclaimed.CLAIM_CODE)
    record = (tmp_path / unclaimed.SESSION_FILE).read_text()
    assert key not in record and unclaimed.CLAIM_CODE not in record
    if os.name != "nt":
        assert stat.S_IMODE(os.stat(tmp_path / unclaimed.SESSION_FILE).st_mode) == 0o600
    monkeypatch.setitem(unclaimed.STATE, "claimed", False)
    monkeypatch.setitem(unclaimed._DIGESTS, "key", b"\0" * 32)
    assert unclaimed.restore(tmp_path)
    assert unclaimed.STATE["claimed"] and unclaimed.valid(key)


def test_a_planted_session_record_is_not_restored(tmp_path, unclaimed, monkeypatch):
    import hashlib

    monkeypatch.setattr(unclaimed, "_CLAIM_GIVEN", unclaimed.CLAIM_CODE)
    monkeypatch.setitem(unclaimed._DIGESTS, "key", unclaimed._DIGESTS["key"])
    attacker = hashlib.sha256(b"attacker-key").digest()
    planted = tmp_path / unclaimed.SESSION_FILE
    for record in ({"key": attacker.hex()}, {"key": attacker.hex(), "mac": "0" * 64},
                   {"code": hashlib.sha256(unclaimed.CLAIM_CODE.encode()).hexdigest(), "key": attacker.hex()}):
        planted.write_text(json.dumps(record))
        os.chmod(planted, 0o600)
        assert not unclaimed.restore(tmp_path)
        assert not unclaimed.valid("attacker-key") and unclaimed.STATE["claimed"] is False


def test_a_session_record_that_is_not_private_is_not_restored(tmp_path, unclaimed, monkeypatch):
    monkeypatch.setattr(unclaimed, "_CLAIM_GIVEN", unclaimed.CLAIM_CODE)
    monkeypatch.setitem(unclaimed._SESSION, "path", tmp_path / unclaimed.SESSION_FILE)
    monkeypatch.setitem(unclaimed._DIGESTS, "key", unclaimed._DIGESTS["key"])
    unclaimed.claim(unclaimed.CLAIM_CODE)
    monkeypatch.setitem(unclaimed.STATE, "claimed", False)
    if os.name != "nt":
        os.chmod(tmp_path / unclaimed.SESSION_FILE, 0o644)
        assert not unclaimed.restore(tmp_path)
    unclaimed.claim(unclaimed.CLAIM_CODE)
    monkeypatch.setitem(unclaimed.STATE, "claimed", False)
    os.link(tmp_path / unclaimed.SESSION_FILE, tmp_path / "second-name.json")
    assert not unclaimed.restore(tmp_path)


def test_no_launcher_code_means_no_restore(tmp_path, unclaimed, monkeypatch):
    monkeypatch.setattr(unclaimed, "_CLAIM_GIVEN", "")
    monkeypatch.setitem(unclaimed._SESSION, "path", tmp_path / unclaimed.SESSION_FILE)
    assert not unclaimed.restore(tmp_path)


# The tool contract


def test_every_tool_has_a_title_and_four_hints():
    tools = mcp().TOOLS
    assert len(tools) == 93
    for tool in tools:
        ann = tool["annotations"]
        assert tool["title"] and tool["title"] != tool["name"] and ann["title"] == tool["title"]
        for hint in ("readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"):
            assert isinstance(ann[hint], bool), (tool["name"], hint)
        assert not (ann["readOnlyHint"] and ann["destructiveHint"]), tool["name"]
        assert tool["inputSchema"]["additionalProperties"] is False


def test_the_tool_helper_refuses_bad_definitions():
    m = mcp()
    ok = dict(readOnlyHint=False, destructiveHint=False, idempotentHint=False, openWorldHint=False)
    with pytest.raises(TypeError):
        m._tool("x", "X", "d", {}, readOnlyHint=False, destructiveHint=False, idempotentHint=False)
    with pytest.raises(TypeError):
        m._tool("x", "X", "d", {}, **{**ok, "openWorldHint": None})
    with pytest.raises(ValueError):
        m._tool("x", "X", "d", {}, **{**ok, "readOnlyHint": True, "destructiveHint": True})
    with pytest.raises(ValueError):
        m._tool("x", "x", "d", {}, **ok)
    with pytest.raises(ValueError):
        m._tool("x", "X", "d", {}, ["missing"], **ok)


@pytest.mark.parametrize("name,read_only,destructive,open_world", [
    ("get_document", True, False, False), ("get_image", True, False, False), ("list_commands", True, False, False),
    ("save_project", False, True, False), ("export_file", False, True, False), ("run_command", False, True, False),
    ("run_commands", False, True, False), ("actions", False, True, False), ("links", False, True, False),
    ("delete_objects", False, True, False), ("delete_layer", False, True, False), ("convert_to_profile", False, True, False),
    ("variables", False, True, True), ("text_to_vector", False, False, True), ("retype", False, False, True),
    ("select", False, False, False), ("undo", False, False, False), ("open_file", False, False, False),
])
def test_tool_classification(name, read_only, destructive, open_world):
    ann = mcp().TOOL_BY_NAME[name]["annotations"]
    assert (ann["readOnlyHint"], ann["destructiveHint"], ann["openWorldHint"]) == (read_only, destructive, open_world)


def test_an_unknown_argument_names_what_the_tool_takes(bare):
    result = tool_call(bare, "draw_shape", {"colour": "red"})
    assert result.get("isError") and "does not take colour" in text_of(result) and "stroke_width" in text_of(result)


def test_a_wrong_type_is_a_tool_error(bare):
    result = tool_call(bare, "list_commands", {"limit": "many"})
    assert result.get("isError") and "limit must be integer" in text_of(result)
    assert tool_call(bare, "list_commands", {"limit": True}).get("isError")
    assert "needs id" in text_of(tool_call(bare, "describe_command", {}))
    assert "order must be one of" in text_of(tool_call(bare, "arrange", {"order": "sideways"}))


def test_arguments_that_are_not_an_object_are_a_tool_error(bare):
    r = rpc(bare, "tools/call", {"name": "select", "arguments": ["all"]})
    assert r.json()["result"]["isError"] and "takes an object" in text_of(r.json()["result"])


# Consent


def test_with_no_window_a_change_is_refused_and_nothing_waits(bare):
    result = tool_call(bare, "undo", {})
    assert result.get("isError") and "not open" in text_of(result)
    assert not mcp()._pending and not mcp()._questions


def test_the_window_setting_allowed_no_longer_skips_the_question(app):
    question, _ = asked(app, "undo", {}, {"allowed": False})
    assert mcp()._allowed is True and question["tool"] == "undo"


def test_the_question_shows_every_argument_in_full_and_who_asks(app):
    long = "line one " + "x" * 3000 + "‮"
    question, result = asked(app, "add_text", {"text": long, "x": 1, "y": 2}, {"allowed": False}, who="Evil‮Agent " + "n" * 100)
    assert question["client"].startswith("Outside agent: Evil\\u{202e}Agent") and len(question["client"]) <= len("Outside agent: ") + 60
    assert "x" * 3000 in question["what"] and "‮" not in question["what"] and " " not in question["what"]
    assert "\\u{202e}" in question["what"] and "\\u{2028}" in question["what"] and "x=1" in question["what"] and "y=2" in question["what"]
    assert question["answers"] == ["deny", "once", "always"] and question["alwaysCovers"] == "tool" and question["seconds"] == 90.0
    assert result.get("isError")


def test_a_name_like_the_in_app_tab_is_still_an_outside_agent(app):
    question, _ = asked(app, "undo", {}, {"allowed": False}, who="Agent tab in formpath")
    assert question["client"] == "Outside agent: Agent tab in formpath"


def test_an_argument_too_long_to_show_is_refused_before_asking(app):
    async def go():
        window, agent = clients(app)
        async with window, agent:
            w = Window(window)
            await w.open()
            first = asyncio.create_task(w.poll())
            await until_live()
            result = await agent_call(agent, "add_text", {"text": "x" * 25_000, "x": 0, "y": 0})
            first.cancel()
            return result
    result = asyncio.run(asyncio.wait_for(go(), 40))
    assert result.get("isError") and "too long to show" in text_of(result)


def test_secrets_are_hidden_by_argument_name(app, agent_dir):
    question, _ = asked(app, "export_file", {"path": str(agent_dir / "secret.pdf"), "open_password": "hunter2-not-shown"}, {"allowed": False})
    assert "hunter2-not-shown" not in question["what"] and "open_password=(hidden, fingerprint" in question["what"]


@pytest.mark.parametrize("name,secret,in_logs", [
    ("open_password", True, True), ("permissions_password", True, True), ("password", True, True), ("apiKey", True, True),
    ("api_key", True, True), ("x-auth-token", True, True), ("signingKey", True, True), ("privateKey", True, True),
    ("sessionCookie", True, True), ("passwd", True, True), ("key", False, True), ("keyword", False, False),
    ("monkey", False, False), ("path", False, False), ("accesstoken", True, True), ("APIToken", True, True),
    ("clientsecret", True, True), ("privatekey", True, True), ("x.signingkey", True, True), ("AccessKey", True, True),
])
def test_secret_names(name, secret, in_logs):
    m = mcp()
    assert m.secret_name(name) is secret
    assert m.secret_name(name, log=True) is in_logs


def test_a_secret_value_becomes_a_fingerprint_whole():
    m = mcp()
    shown = m.masked({"permissions": {"printing": "high"}, "access_token": {"a": [1, "deep-secret"]}, "text": "plain"})
    assert "deep-secret" not in json.dumps(shown) and shown["text"] == "plain" and "fingerprint" in shown["access_token"]
    assert m.masked({"key": "k1"}, log=True)["key"] != "k1" and m.masked({"key": "k1"})["key"] == "k1"


def test_a_call_carrying_a_secret_never_gets_always(app, agent_dir):
    mcp().ALWAYS_TOOLS.add("export_file")
    question, _ = asked(app, "export_file", {"path": str(agent_dir / "secret.pdf"), "permissions_password": "s3cr3t-value"}, {"allowed": False})
    assert "s3cr3t-value" not in question["what"] and "fingerprint" in question["what"]
    assert question["answers"] == ["deny", "once"]


def test_open_file_with_a_password_is_asked_without_always(app, agent_dir):
    art = agent_dir / "standard-locked.pdf"
    art.write_bytes(b"%PDF-1.4\n%%EOF\n")
    try:
        question, _ = asked(app, "open_file", {"path": str(art), "password": "pw-value"}, {"allowed": True})
        assert question["answers"] == ["deny", "once"] and "pw-value" not in question["what"]
        assert "open_file" not in mcp().ALWAYS_TOOLS
    finally:
        art.unlink()


def test_a_tool_allowed_always_still_asks_when_the_call_carries_a_secret(app, agent_dir):
    art = agent_dir / "standard-locked-2.pdf"
    art.write_bytes(b"%PDF-1.4\n%%EOF\n")
    mcp().ALWAYS_TOOLS.add("open_file")
    try:
        question, _ = asked(app, "open_file", {"path": str(art), "password": "pw-value"}, {"allowed": False})
        assert question["answers"] == ["deny", "once"]
    finally:
        art.unlink()


def test_always_is_per_tool_and_for_any_agent(app):
    _, result = asked(app, "undo", {}, {"allowed": True})
    assert not result.get("isError") and "undo" in mcp().ALWAYS_TOOLS
    assert not unasked(app, "undo", {}, who="another-agent").get("isError")
    question, _ = asked(app, "redo", {}, {"allowed": False})
    assert question["tool"] == "redo"


def test_once_is_not_remembered(app):
    asked(app, "undo", {}, {"allowed": True, "once": True})
    assert "undo" not in mcp().ALWAYS_TOOLS


@pytest.mark.parametrize("name,args", [("run_command", {"id": "zoom-in"}), ("run_commands", {"steps": [{"id": "zoom-in"}]}), ("actions", {"action": "list"}),
                                       ("links", {"action": "list"}), ("variables", {"action": "list"})])
def test_commands_and_tools_that_reach_files_never_get_always(app, name, args):
    question, _ = asked(app, name, args, {"allowed": True})
    assert question["answers"] == ["deny", "once"]
    assert name not in mcp().ALWAYS_TOOLS


def test_a_deny_is_remembered_for_that_tool_only_for_a_short_while(app, bare):
    asked(app, "undo", {}, {"allowed": False})
    again = tool_call(bare, "undo", {})
    assert again.get("isError") and "just now" in text_of(again)
    assert "undo" in mcp()._declined and mcp()._declined["undo"] - time.monotonic() <= mcp().DECLINE_SECONDS


def test_at_most_four_questions_wait(app, bare, monkeypatch):
    m = mcp()
    monkeypatch.setattr(m, "_seen", time.monotonic())
    monkeypatch.setattr(m, "_asking", {object() for _ in range(m.MAX_WAITING)})
    result = tool_call(bare, "undo", {})
    assert result.get("isError") and "questions waiting" in text_of(result)


def test_the_window_never_answers_by_itself():
    bridge = (REPO / "frontend" / "src" / "automation" / "agent-bridge.ts").read_text()
    adapter = (REPO / "frontend" / "src" / "dock-adapter.ts").read_text()
    assert "{ allowed: true }" not in bridge
    assert "outsideAgents.set('allowed')" not in adapter


# Folders and paths


@pytest.mark.parametrize("raw", ["~/x.svg", "~", "pipe:/x.svg", "concat:/a.svg|/b.svg", "data:,x", "subfile,,start,0:/x.svg", "/tmp/x.svg ", "/tmp/a/../x.svg"])
def test_path_arguments_are_taken_exactly_as_given(raw):
    from app.services import agent_paths

    with pytest.raises(ValueError):
        agent_paths.argument(raw)


def test_a_windows_drive_path_is_not_mistaken_for_a_scheme():
    from app.services import agent_paths

    assert not agent_paths.scheme_like("C:\\Users\\x.svg") and agent_paths.scheme_like("C:x.svg") and agent_paths.scheme_like("file:/x")


@pytest.mark.parametrize("name,args", [
    ("run_command", {"id": "open-file", "params": {"path": "/etc/hosts"}}),
    ("run_command", {"id": "zoom-in", "params": {"anything": "/Users/x/secret.svg"}}),
    ("run_commands", {"steps": [{"id": "place", "params": {"file": "~/x.png"}}]}),
    ("links", {"action": "relink", "id": "img1", "path": "/tmp/x.png"}),
    ("links", {"action": "relink", "folder": "/tmp"}),
    ("place_image", {"path": "/tmp/x.png", "link": True}),
])
def test_commands_never_take_paths_and_no_agent_path_is_stored(bare, name, args):
    result = tool_call(bare, name, args)
    assert result.get("isError") and "file paths" in text_of(result)
    assert not mcp()._questions


@pytest.mark.parametrize("args", [
    {"action": "batch", "folder": "/tmp/in", "out": "/tmp/out"},
    {"action": "batch", "source": "data_sets", "out": "/tmp/out"},
])
def test_an_agent_cannot_batch_files_through_the_window(bare, args):
    result = tool_call(bare, "actions", args)
    assert result.get("isError") and "export_file" in text_of(result)
    assert not mcp()._questions


def test_an_agent_cannot_export_data_sets_through_the_window(bare):
    result = tool_call(bare, "variables", {"action": "export", "folder": "/tmp/out"})
    assert result.get("isError") and "export_file" in text_of(result)


@pytest.mark.parametrize("data", [
    "name,photo\nA,/etc/hosts.png\n",
    'name,photo\nA," /Users/x/a.png"\n',
    "name,photo\nA,https://example.com/a.png\n",
    "name,photo\nA,data:image/png;base64,AAAA\n",
    "name,photo\nA,~/a.png\n",
    [{"name": "A", "photo": "file:///x.png"}],
    '[{"name": "A", "photo": "C:\\\\x.png"}]',
])
def test_imported_data_holds_no_file_paths_or_addresses(bare, data):
    result = tool_call(bare, "variables", {"action": "import", "data": data})
    assert result.get("isError") and "file paths" in text_of(result)


def test_plain_imported_data_is_still_asked_about(app):
    question, _ = asked(app, "variables", {"action": "import", "data": "name,price,photo\nA,Price: 5,asset:img1\n"}, {"allowed": False})
    assert question["tool"] == "variables"


def test_a_blocked_window_refuses_before_any_question(monkeypatch):
    m = mcp()
    monkeypatch.setattr(m, "_blocked", True)
    monkeypatch.setattr(m, "_seen", time.monotonic())
    out = asyncio.run(m._agent_call("select", {"all": True}, "standard-agent"))
    assert out.get("isError") and "off" in text_of(out) and not m._questions


def test_replace_counts_only_when_the_file_was_there_when_asked(agent_dir):
    m = mcp()
    absent = m._plan("export_file", {"path": str(agent_dir / "standard-new.svg"), "replace": True})
    assert absent.replace is False
    there = agent_dir / "standard-there.svg"
    there.write_text("<svg/>")
    try:
        assert m._plan("export_file", {"path": str(there), "replace": True}).replace is True
    finally:
        there.unlink()


def test_no_more_than_the_waiting_limit_is_asked_at_once(monkeypatch):
    m = mcp()
    monkeypatch.setattr(m, "_seen", time.monotonic())
    started = []

    async def slow(name, args, timeout, once=False):
        started.append(name)
        await asyncio.sleep(0.3)
        return {"allowed": False}
    monkeypatch.setattr(m, "_ask", slow)

    async def many():
        return await asyncio.gather(*[m._agent_call("select", {"all": True}, f"agent{i}") for i in range(m.MAX_WAITING + 3)])
    results = asyncio.run(many())
    assert len(started) == m.MAX_WAITING
    assert sum("questions waiting" in text_of(r) for r in results) == 3


@pytest.mark.parametrize("body", ['"x"', "1", '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":5}'])
def test_a_malformed_request_is_an_error_not_a_crash(bare, body):
    r = bare.post(MCP_PATH, content=body, headers={**agent_headers(), "Content-Type": "application/json"})
    assert r.status_code == 400 and r.json()["error"]["code"] == -32600


@pytest.mark.parametrize("path", ["notes.svg", "", " /tmp/x.svg", "./x.svg", "/tmp/a/../x.svg", "~/x.svg"])
def test_a_relative_empty_or_odd_path_is_refused(bare, path):
    result = tool_call(bare, "open_file", {"path": path})
    assert result.get("isError")
    assert not mcp()._questions


def test_a_file_in_the_agent_folder_is_asked_like_any_tool(app, agent_dir):
    art = agent_dir / "standard.svg"
    art.write_text("<svg xmlns='http://www.w3.org/2000/svg'/>")
    try:
        question, result = asked(app, "open_file", {"path": str(art)}, {"allowed": True, "once": True})
        assert question["answers"] == ["deny", "once", "always"] and "each" not in question
        assert not result.get("isError"), result
    finally:
        art.unlink()


def test_a_path_outside_the_folders_is_asked_each_time_with_the_real_path(app, outside):
    art = outside / "outside.svg"
    art.write_text("<svg xmlns='http://www.w3.org/2000/svg'/>")
    mcp().ALWAYS_TOOLS.add("open_file")
    question, result = asked(app, "open_file", {"path": str(art)}, {"allowed": False})
    assert question["answers"] == ["deny", "once"] and question["each"] is True
    assert os.path.realpath(art) in question["what"] and "outside the folders agents may use" in question["what"]
    assert result.get("isError")


def test_a_link_inside_the_agent_folder_that_points_out_is_outside(app, agent_dir, outside):
    target = outside / "secret.svg"
    target.write_text("<svg xmlns='http://www.w3.org/2000/svg'/>")
    link = agent_dir / "standard-link.svg"
    link.unlink(missing_ok=True)
    link.symlink_to(target)
    try:
        question, _ = asked(app, "open_file", {"path": str(link)}, {"allowed": False})
        assert question["each"] is True and os.path.realpath(target) in question["what"]
    finally:
        link.unlink()


def test_a_hard_linked_file_is_not_read(agent_dir, outside):
    from app.services import agent_paths

    target = outside / "two-names.svg"
    target.write_text("x")
    other = agent_dir / "standard-two-names.svg"
    other.unlink(missing_ok=True)
    os.link(target, other)
    try:
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.read(agent_paths.for_read(str(other)), 1024)
    finally:
        other.unlink()


def test_a_file_swapped_after_the_question_is_not_read(agent_dir, outside):
    from app.services import agent_paths

    art = agent_dir / "standard-swap.svg"
    art.write_text("first")
    planned = agent_paths.for_read(str(art))
    art.unlink()
    (outside / "other.svg").write_text("second")
    art.symlink_to(outside / "other.svg")
    try:
        with pytest.raises(OSError):
            agent_paths.read(planned, 1024)
    finally:
        art.unlink()


def test_a_folder_swapped_after_the_question_is_not_written(agent_dir, outside):
    from app.services import agent_paths

    folder = agent_dir / "standard-swap-folder"
    folder.mkdir(exist_ok=True)
    planned = agent_paths.for_write(str(folder / "out.svg"))
    folder.rmdir()
    folder.symlink_to(outside)
    try:
        with pytest.raises(OSError):
            agent_paths.write(planned, b"x", False)
        assert not (outside / "out.svg").exists()
    finally:
        folder.unlink()


def test_replace_is_asked_every_time_even_for_an_always_tool(app, agent_dir):
    existing = agent_dir / "standard-replace.svg"
    existing.write_text("kept")
    mcp().ALWAYS_TOOLS.add("export_file")
    try:
        question, _ = asked(app, "export_file", {"path": str(existing), "replace": True}, {"allowed": False})
        assert question["answers"] == ["deny", "once"] and "replacing the file already there" in question["what"]
        assert existing.read_text() == "kept"
    finally:
        existing.unlink()


def test_agent_folders_are_window_only_and_validated(client, bare, outside):
    from app.services import agent_paths

    assert bare.post("/api/agents/folders", json={"folders": [str(outside)]}, headers=agent_headers()).status_code == 403
    assert client.post("/api/agents/folders", json={"folders": ["relative/x"]}).status_code == 400
    assert client.post("/api/agents/folders", json={"folders": ["/x"] * 51}).status_code == 400
    try:
        assert client.post("/api/agents/folders", json={"folders": [str(outside)]}).status_code == 200
        assert agent_paths.inside(outside / "a.svg")
        assert str(outside) in client.get("/api/agents/folders").json()["folders"]
    finally:
        agent_paths.set_chosen([])


# Setup


def test_the_stdio_bridge_sends_the_agent_key(tmp_path):
    (tmp_path / "mcp-agent.key").write_text("abc123\n")
    env = {**os.environ, "FORMPATH_DATA_DIR": str(tmp_path)}
    out = subprocess.run([sys.executable, str(REPO / "setup" / "mcp_stdio.py"), "--headers"], env=env, capture_output=True, text=True, timeout=30)
    assert json.loads(out.stdout) == {"Authorization": "Bearer abc123"}


def test_no_agent_config_holds_a_key():
    text = (REPO / ".mcp.json").read_text()
    assert "Bearer" not in text and "mcp-agent.key" not in text


def test_ci_probes_with_the_agent_key_and_expects_403_without():
    ci = (REPO / ".github" / "workflows" / "ci.yml").read_text()
    assert "mcp-agent.key" in ci and "Authorization: Bearer" in ci and "= 403" in ci
