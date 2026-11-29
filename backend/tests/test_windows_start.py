import sys

import pytest

from app.services import agent_shim, claude_code

SHIM = r"C:\Users\me\AppData\Roaming\npm\codex.cmd"
SPACED = r"C:\Program Files\nodejs\claude.cmd"


@pytest.mark.parametrize("word", ["a\nb", "a\rb", "tab\there", "bell\x07", "del\x7f", "100%", "%PATH%", "wow!", "x!y z"])
def test_a_word_cmd_would_change_anywhere_is_refused(word):
    assert not agent_shim.cmd_safe([SHIM, word])


@pytest.mark.parametrize("word", ["a&b", "a|b", "a>b", "a<b", "a^b", "(a)"])
def test_cmd_characters_in_a_word_subprocess_does_not_quote_are_refused(word):
    assert not agent_shim.cmd_safe([SHIM, "--flag", word])


@pytest.mark.parametrize("word", ["a & b", "keep (this) | that", "x\t>y"])
def test_cmd_characters_inside_a_quoted_word_are_kept(word):
    assert agent_shim.cmd_safe([SHIM, word]) == ("\t" not in word)


def test_a_line_whose_quotes_cmd_takes_off_is_read_the_way_cmd_reads_it():
    assert not agent_shim.cmd_safe([SPACED, "a & b"])
    assert not agent_shim.cmd_safe([SPACED, "-c", "a b", "x&y z"])
    assert agent_shim.cmd_safe([SPACED, "--version"])


def test_plain_words_and_balanced_quotes_pass():
    assert agent_shim.cmd_safe([SHIM, "-c", 'mcp_servers.formpath_tab={url="http://127.0.0.1:8230/mcp"}'])
    assert agent_shim.cmd_safe([SHIM, "--version"])


def test_refusal_applies_only_to_a_batch_file_on_windows():
    assert agent_shim.refusal([SHIM, "a&b"], "win32")
    assert agent_shim.refusal([SHIM, "a&b"], "darwin") is None
    assert agent_shim.refusal([r"C:\tools\codex.exe", "a&b"], "win32") is None
    assert agent_shim.refusal([SHIM, "--version"], "win32") is None


def test_a_program_started_through_cmd_with_a_changed_word_is_not_started(monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    with pytest.raises(ValueError, match="command interpreter"):
        claude_code._start([SHIM, "--mcp-config", r"C:\data\a&b\mcp.json"])


def test_a_program_started_through_cmd_with_plain_words_is_started(monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setenv("COMSPEC", "cmd.exe")
    assert claude_code._start([SHIM, "--version"])[-2:] == [SHIM, "--version"]


def test_a_chat_message_through_cmd_goes_on_stdin(monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    cmd, feed = claude_code._chat_argv(SHIM, r"C:\data\mcp.json", "line one\nline & two %x%", None)
    assert feed == "line one\nline & two %x%" and "line one\nline & two %x%" not in cmd


@pytest.mark.parametrize("name", [r"C:\npm\codex.CMD", r"C:\npm\codex.cmd.", r"C:\npm\codex.bat ", r"C:\npm\codex.Bat. ."])
def test_a_batch_file_name_in_any_case_or_with_trailing_dots_is_checked(name):
    assert agent_shim.refusal([name, "a&b"], "win32")


class _Finder:
    def __init__(self, found):
        self.found, self.checked = found, []

    def find(self, *_, **__):
        return self.found

    def check(self, found):
        self.checked.append(found.path)
        return found


def test_the_launcher_does_not_ask_a_changed_batch_path_for_its_version(monkeypatch):
    import importlib.util
    from pathlib import Path

    from app.services import agent_lookup

    spec = importlib.util.spec_from_file_location("formpath_claude_launch_test", Path(__file__).resolve().parents[2] / "setup" / "claude_launch.py")
    launch = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(launch)
    finder = _Finder(agent_lookup.Found(program="claude", title="Claude Code", path=r"C:\tools\a&b\claude.cmd"))
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setattr(launch, "lookup", lambda name="agent_lookup": agent_shim if name == "agent_shim" else finder)
    assert launch.main([]) == 1 and finder.checked == []
