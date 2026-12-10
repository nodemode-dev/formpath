import asyncio
import base64
import importlib
import time

import pytest

from app.core import files

DONE = {"content": [{"type": "text", "text": "done"}]}


def mcp():
    return importlib.import_module("app.routers.mcp")


def tool(name):
    return next(t for t in mcp().TOOLS if t["name"] == name)


class Window:
    """Stands in for the formpath window: answers questions and hands back the bytes to write."""

    def __init__(self, answer):
        self.answer = answer
        self.asked = []

    async def __call__(self, name, args, timeout, once=False):
        self.asked.append((name, args, once))
        if name == "__consent__":
            return self.answer
        return {"structuredContent": {"data": base64.b64encode(b"new").decode()}} if name in ("__project", "__export") else DONE


@pytest.fixture
def window(monkeypatch):
    m = mcp()

    def use(answer, always=()):
        w = Window(answer)
        monkeypatch.setattr(m, "_ask", w)
        monkeypatch.setattr(m, "_seen", time.monotonic())
        monkeypatch.setattr(m, "_declined_until", 0.0)
        m.ALWAYS_TOOLS.update(always)
        return w
    return use


@pytest.fixture
def agent_dir():
    from app.services import agent_paths

    return agent_paths.agent_dir()


def run_as_agent(name, args, inapp=False):
    m = mcp()

    async def go():
        m._inapp.set(inapp)
        return await m._agent_call(name, args, "probe-agent")
    return asyncio.run(go())


def questions(w):
    return [args for name, args, _ in w.asked if name == "__consent__"]


@pytest.mark.parametrize("name", ["save_project", "export_file"])
def test_the_file_tools_take_a_replace_argument_that_is_off_by_default(name):
    props = tool(name)["inputSchema"]["properties"]
    assert props["replace"]["type"] == "boolean" and props["replace"]["default"] is False
    assert "replace" in tool(name)["description"]


@pytest.mark.parametrize("name,file", [("save_project", "brand.fpth"), ("export_file", "contract.pdf")])
def test_a_file_already_there_is_kept_without_replace(window, tmp_path, name, file):
    target = tmp_path / file
    target.write_bytes(b"kept")
    w = window({"allowed": True, "once": True}, {name})
    out = run_as_agent(name, {"path": str(target)})
    assert out["isError"] and "replace true" in out["content"][0]["text"]
    assert target.read_bytes() == b"kept"
    assert w.asked == []


@pytest.mark.parametrize("name,file", [("save_project", "brand.fpth"), ("export_file", "contract.pdf")])
def test_replace_true_replaces_the_file_after_the_person_says_yes(window, agent_dir, name, file):
    target = agent_dir / f"replace-{file}"
    target.write_bytes(b"old")
    try:
        w = window({"allowed": True, "once": True}, {name})
        out = run_as_agent(name, {"path": str(target), "replace": True})
        assert not out.get("isError"), out
        assert target.read_bytes() == b"new"
        asked = questions(w)
        assert len(asked) == 1 and "replacing the file already there" in asked[0]["what"] and asked[0]["answers"] == ["deny", "once"]
    finally:
        target.unlink()


def test_a_link_left_where_the_file_would_go_is_kept_without_replace(window, tmp_path):
    link = tmp_path / "art.svg"
    link.symlink_to(tmp_path / "missing.svg")
    window({"allowed": True, "once": True})
    out = run_as_agent("export_file", {"path": str(link)})
    assert out["isError"] and link.is_symlink() and not (tmp_path / "missing.svg").exists()


def test_the_window_is_not_sent_the_replace_argument(window, agent_dir):
    w = window({"allowed": True, "once": True})
    target = agent_dir / "not-sent.svg"
    try:
        run_as_agent("export_file", {"path": str(target), "replace": True})
        sent = next(args for name, args, _ in w.asked if name == "__export")
        assert "replace" not in sent and "path" not in sent and sent["format"] == "svg"
    finally:
        target.unlink(missing_ok=True)


def test_a_file_that_appears_while_the_person_decides_is_kept(tmp_path):
    from app.services import agent_paths

    target = tmp_path / "late.svg"
    planned = agent_paths.for_write(str(target))
    target.write_bytes(b"theirs")
    out = asyncio.run(mcp()._write(planned, {"structuredContent": {"data": base64.b64encode(b"new").decode()}}, replace=False))
    assert out["isError"] and "replace true" in out["content"][0]["text"]
    assert target.read_bytes() == b"theirs"


def test_writing_a_new_file_refuses_a_name_that_is_taken(tmp_path):
    target = tmp_path / "a.fpth"
    assert files.write_exclusive(target, b"one").read_bytes() == b"one"
    with pytest.raises(FileExistsError):
        files.write_exclusive(target, b"two")
    assert target.read_bytes() == b"one"


def test_a_new_file_that_fails_part_way_is_removed(tmp_path, monkeypatch):
    target = tmp_path / "a.fpth"
    monkeypatch.setattr(files.os, "fsync", lambda *_: (_ for _ in ()).throw(OSError(28, "No space left on device")))
    with pytest.raises(OSError):
        files.write_exclusive(target, b"one")
    assert not target.exists()


WRITES = [
    ("save_project", {"path": "{d}/new.fpth", "replace": True}),
    ("export_file", {"path": "{d}/new.png", "replace": True}),
    ("run_command", {"id": "save"}),
    ("links", {"action": "unembed", "id": "img1"}),
]


def filled(args, folder):
    return {k: v.format(d=folder) if isinstance(v, str) else v for k, v in args.items()}


@pytest.mark.parametrize("name,args", WRITES)
def test_a_file_write_asks_each_time_even_for_a_tool_allowed_always(window, agent_dir, name, args):
    w = window({"allowed": True, "once": True}, {name})
    try:
        for _ in range(2):
            run_as_agent(name, filled(args, agent_dir))
    finally:
        for made in ("new.fpth", "new.png"):
            (agent_dir / made).unlink(missing_ok=True)
    asked = questions(w)
    assert len(asked) == 2
    assert all(q["answers"] == ["deny", "once"] and q["each"] is True and q["alwaysCovers"] == "tool" for q in asked)
    assert all(once is True for n, _, once in w.asked if n != "__consent__")


@pytest.mark.parametrize("name,args", WRITES)
def test_a_plain_yes_to_a_file_write_is_not_a_standing_yes(window, agent_dir, name, args):
    window({"allowed": True})
    try:
        run_as_agent(name, filled(args, agent_dir))
    finally:
        for made in ("new.fpth", "new.png"):
            (agent_dir / made).unlink(missing_ok=True)
    assert name not in mcp().ALWAYS_TOOLS


def test_a_no_to_a_file_write_refuses_only_that_write(window, tmp_path):
    w = window({"allowed": False}, {"select"})
    out = run_as_agent("export_file", {"path": str(tmp_path / "a.svg")})
    assert out["isError"] and "did not allow this" in out["content"][0]["text"]
    assert not (tmp_path / "a.svg").exists()
    assert mcp()._declined_until == 0.0
    del w.asked[:]
    assert not run_as_agent("select", {"all": True}).get("isError")
    assert questions(w) == []


def test_a_tool_allowed_always_runs_without_a_question(window):
    w = window({"allowed": False}, {"select"})
    assert not run_as_agent("select", {"all": True}).get("isError")
    assert questions(w) == []


@pytest.mark.parametrize("name,args", [("actions", {"action": "list"}), ("variables", {"action": "list"}), ("links", {"action": "list"}),
                                       ("run_command", {"id": "zoom-in"}), ("run_commands", {"steps": [{"id": "select-all"}]})])
def test_tools_that_reach_files_or_any_command_never_offer_always(window, name, args):
    w = window({"allowed": True})
    run_as_agent(name, args)
    asked = questions(w)
    assert len(asked) == 1 and asked[0]["answers"] == ["deny", "once"]
    assert name not in mcp().ALWAYS_TOOLS


def test_the_app_own_claude_code_tab_is_not_asked_inside_the_agent_folders(window, agent_dir):
    w = window({"allowed": False})
    target = agent_dir / "tab.fpth"
    try:
        assert not run_as_agent("save_project", {"path": str(target)}, inapp=True).get("isError")
        assert questions(w) == []
    finally:
        target.unlink(missing_ok=True)


def test_the_app_own_claude_code_tab_is_asked_outside_the_agent_folders(window, tmp_path):
    w = window({"allowed": False})
    out = run_as_agent("save_project", {"path": str(tmp_path / "tab.fpth")}, inapp=True)
    assert out.get("isError") and not (tmp_path / "tab.fpth").exists()
    asked = questions(w)
    assert len(asked) == 1 and asked[0]["client"] == "Agent tab in formpath" and asked[0]["answers"] == ["deny", "once"]


COMMAND_WRITES = [
    ("run_command", {"id": "save"}),
    ("run_command", {"command": "download-project"}),
    ("run_command", {"id": "link-unembed", "command": "zoom-in"}),
    ("run_commands", {"steps": [{"id": "select-all"}, {"id": "save"}]}),
    ("run_commands", {"steps": [{"id": ["save"]}]}),
    ("links", {"action": "unembed", "id": "img1"}),
]


@pytest.mark.parametrize("name,args", COMMAND_WRITES)
def test_commands_that_write_a_file_ask_each_time_even_for_a_tool_allowed_always(window, name, args):
    w = window({"allowed": True}, {name})
    run_as_agent(name, args)
    asked = questions(w)
    assert len(asked) == 1 and asked[0]["each"] is True and asked[0]["answers"] == ["deny", "once"]
    assert "file" in asked[0]["what"]


def test_the_question_names_the_command_the_window_runs():
    what = mcp()._what("run_command", {"id": "link-unembed", "command": "zoom-in"})
    assert "link-unembed" in what and "zoom-in" not in what
    assert mcp()._what("run_command", {"id": "group", "command": "zoom-in"}) == "run the command group"


def test_the_local_command_route_asks_each_time_for_a_writing_command(window, monkeypatch):
    commands = importlib.import_module("app.routers.commands")
    monkeypatch.setattr(commands, "require_local", lambda request: None)
    w = window({"allowed": True}, {"run_command"})

    class Request:
        headers = {}

        async def json(self):
            return {}

        async def is_disconnected(self):
            return False
    asyncio.run(commands.run("save", Request()))
    asked = questions(w)
    assert len(asked) == 1 and asked[0]["each"] is True and "save" in asked[0]["what"]
