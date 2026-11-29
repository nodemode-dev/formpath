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

    def use(answer, allowed):
        w = Window(answer)
        monkeypatch.setattr(m, "_ask", w)
        monkeypatch.setattr(m, "_allowed", allowed)
        monkeypatch.setattr(m, "_seen", time.monotonic())
        monkeypatch.setattr(m, "_declined_until", 0.0)
        return w
    return use


def run_as_agent(name, args):
    m = mcp()

    async def go():
        m._inapp.set(False)
        m._caller.set({"tool": name, "client": "probe-agent", "what": m._what(name, args), "writes": m._writes_files(name, args)})
        return await m._run(name, args)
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
    w = window({"allowed": True, "once": True}, True)
    out = run_as_agent(name, {"path": str(target)})
    assert out["isError"] and "replace true" in out["content"][0]["text"]
    assert target.read_bytes() == b"kept"
    assert w.asked == []


@pytest.mark.parametrize("name,file", [("save_project", "brand.fpth"), ("export_file", "contract.pdf")])
def test_replace_true_replaces_the_file_after_the_person_says_yes(window, tmp_path, name, file):
    target = tmp_path / file
    target.write_bytes(b"old")
    w = window({"allowed": True, "once": True}, True)
    out = run_as_agent(name, {"path": str(target), "replace": True})
    assert not out.get("isError"), out
    assert target.read_bytes() == b"new"
    assert questions(w)[0]["what"].endswith("replacing the file already there")


def test_a_link_left_where_the_file_would_go_is_kept_without_replace(window, tmp_path):
    link = tmp_path / "art.svg"
    link.symlink_to(tmp_path / "missing.svg")
    window({"allowed": True, "once": True}, True)
    out = run_as_agent("export_file", {"path": str(link)})
    assert out["isError"] and link.is_symlink() and not (tmp_path / "missing.svg").exists()


def test_the_window_is_not_sent_the_replace_argument(window, tmp_path):
    w = window({"allowed": True, "once": True}, True)
    run_as_agent("export_file", {"path": str(tmp_path / "a.svg"), "replace": True})
    sent = next(args for name, args, _ in w.asked if name == "__export")
    assert "replace" not in sent and "path" not in sent and sent["format"] == "svg"


def test_a_file_that_appears_while_the_person_decides_is_kept(tmp_path):
    target = tmp_path / "late.svg"
    target.write_bytes(b"theirs")
    out = asyncio.run(mcp()._write(target, {"structuredContent": {"data": base64.b64encode(b"new").decode()}}, replace=False))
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
    ("actions", {"action": "batch", "folder": "{d}", "out": "{d}/out"}),
    ("variables", {"action": "export", "folder": "{d}"}),
]


def filled(args, folder):
    return {k: v.format(d=folder) if isinstance(v, str) else v for k, v in args.items()}


@pytest.mark.parametrize("name,args", WRITES)
def test_a_file_write_asks_each_time_even_when_agents_are_allowed(window, tmp_path, name, args):
    w = window({"allowed": True, "once": True}, True)
    for _ in range(2):
        run_as_agent(name, filled(args, tmp_path))
    asked = questions(w)
    assert len(asked) == 2
    assert all(q["answers"] == ["deny", "once"] and q["each"] is True and q["alwaysCovers"] == "none" for q in asked)
    assert all(once is True for n, _, once in w.asked if n != "__consent__")
    assert mcp()._allowed is True


@pytest.mark.parametrize("name,args", WRITES)
def test_a_plain_yes_to_a_file_write_is_not_a_standing_yes(window, tmp_path, name, args):
    window({"allowed": True}, False)
    run_as_agent(name, filled(args, tmp_path))
    assert mcp()._allowed is False


def test_a_no_to_a_file_write_refuses_only_that_write(window, tmp_path):
    w = window({"allowed": False}, True)
    out = run_as_agent("export_file", {"path": str(tmp_path / "a.svg")})
    assert out["isError"] and "did not allow this file" in out["content"][0]["text"]
    assert not (tmp_path / "a.svg").exists()
    assert mcp()._declined_until == 0.0 and mcp()._allowed is True
    del w.asked[:]
    assert not run_as_agent("select", {"all": True}).get("isError")
    assert questions(w) == []


@pytest.mark.parametrize("name,args", [("select", {"all": True}), ("actions", {"action": "list"}), ("variables", {"action": "list"})])
def test_other_tools_still_run_on_the_standing_yes(window, name, args):
    w = window({"allowed": False}, True)
    run_as_agent(name, args)
    assert questions(w) == []


def test_the_app_own_claude_code_tab_is_not_asked(window, tmp_path):
    m = mcp()
    w = window({"allowed": False}, False)

    async def go():
        m._inapp.set(True)
        m._caller.set({"tool": "save_project", "writes": True})
        return await m._run("save_project", {"path": str(tmp_path / "a.fpth")})
    assert not asyncio.run(go()).get("isError")
    assert questions(w) == []


COMMAND_WRITES = [
    ("run_command", {"id": "save"}),
    ("run_command", {"command": "download-project"}),
    ("run_command", {"id": "link-unembed", "command": "zoom-in"}),
    ("run_commands", {"steps": [{"id": "select-all"}, {"id": "save"}]}),
    ("run_commands", {"steps": [{"id": ["save"]}]}),
    ("links", {"action": "unembed", "id": "img1"}),
]


@pytest.mark.parametrize("name,args", COMMAND_WRITES)
def test_commands_that_write_a_file_ask_each_time_even_when_agents_are_allowed(window, name, args):
    w = window({"allowed": True}, True)
    run_as_agent(name, args)
    asked = questions(w)
    assert len(asked) == 1 and asked[0]["each"] is True and asked[0]["answers"] == ["deny", "once"]
    assert "file" in asked[0]["what"]


@pytest.mark.parametrize("name,args", [("run_command", {"id": "zoom-in"}), ("run_commands", {"steps": [{"id": "select-all"}]}), ("links", {"action": "list"})])
def test_commands_that_write_nothing_run_on_the_standing_yes(window, name, args):
    w = window({"allowed": False}, True)
    run_as_agent(name, args)
    assert questions(w) == []


def test_the_question_names_the_command_the_window_runs():
    what = mcp()._what("run_command", {"id": "link-unembed", "command": "zoom-in"})
    assert "link-unembed" in what and "zoom-in" not in what
    assert mcp()._what("run_command", {"id": "group", "command": "zoom-in"}) == "run the command group"


def test_the_local_command_route_asks_each_time_for_a_writing_command(window, monkeypatch):
    commands = importlib.import_module("app.routers.commands")
    monkeypatch.setattr(commands, "require_local", lambda request: None)
    w = window({"allowed": True}, True)

    class Request:
        headers = {}

        async def json(self):
            return {}
    asyncio.run(commands.run("save", Request()))
    asked = questions(w)
    assert len(asked) == 1 and asked[0]["each"] is True and "save" in asked[0]["what"]
