import sys

import pytest

from app.services import agent_shim, claude_code

SHIM = r"C:\Users\me\AppData\Roaming\npm\codex.cmd"
SPACED = r"C:\Program Files\nodejs\claude.cmd"


CMD_CHARACTERS = ["&", "|", "<", ">", "^", "(", ")", "!", "%", '"']


@pytest.mark.parametrize("word", ["a\nb", "a\rb", "tab\there", "bell\x07", "nul\x00", "esc\x1b", "del\x7f", "100%", "%PATH%", "wow!", "x!y z"])
def test_a_word_cmd_would_change_anywhere_is_refused(word):
    assert not agent_shim.cmd_safe([SHIM, word])


@pytest.mark.parametrize("ch", CMD_CHARACTERS)
@pytest.mark.parametrize("shape", ["a{}b", "a {} b", '"a {} b"', "{}"])
def test_a_cmd_character_is_refused_with_or_without_spaces_or_quotes(ch, shape):
    assert not agent_shim.cmd_safe([SHIM, "--flag", shape.format(ch)])


@pytest.mark.parametrize("ch", CMD_CHARACTERS)
def test_a_cmd_character_in_the_program_path_is_refused(ch):
    assert not agent_shim.cmd_safe([rf"C:\tools\a{ch}b\codex.cmd", "--version"])


def test_plain_words_pass_with_or_without_spaces():
    assert agent_shim.cmd_safe([SHIM, "--version"])
    assert agent_shim.cmd_safe([SPACED, "--version"])
    assert agent_shim.cmd_safe([SPACED, "-c", "a b", "x=y z", r"C:\data\mcp.json"])


def test_the_codex_server_entry_passes_through_cmd():
    import tomllib

    from app.services import agent_programs

    flag, entry = agent_programs.codex_args()
    assert flag == "-c" and agent_shim.cmd_safe([SHIM, flag, entry])
    server = tomllib.loads(entry)["mcp_servers"]["formpath_tab"]
    assert server["url"].endswith("/mcp") and server["env_http_headers"] == {claude_code.INAPP_HEADER: agent_programs.TOKEN_VAR}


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


NPM_SHIM = """@ECHO off
GOTO start
:find_dp0
SET dp0=%~dp0
EXIT /b
:start
SETLOCAL
CALL :find_dp0

IF EXIST "%dp0%\\node.exe" (
  SET "_prog=%dp0%\\node.exe"
) ELSE (
  SET "_prog=node"
  SET PATHEXT=%PATHEXT:;.JS;=;%
)

endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\tool\\bin\\tool.js" %*
"""


def _npm_folder(tmp_path, shim_text):
    script = tmp_path / "node_modules" / "tool" / "bin" / "tool.js"
    script.parent.mkdir(parents=True)
    script.write_text("")
    (tmp_path / "node.exe").write_bytes(b"")
    shim = tmp_path / "tool.cmd"
    shim.write_text(shim_text)
    return shim, script


def test_an_npm_shim_runs_its_node_script_directly_with_any_words(tmp_path):
    from app.services import agent_lookup

    shim, script = _npm_folder(tmp_path, NPM_SHIM)
    words = agent_shim.unshim([str(shim), "--note", 'a & b "c" 100% (d)!'], search_path="", platform="win32")
    assert words == [str(tmp_path / "node.exe"), str(script), "--note", 'a & b "c" 100% (d)!']
    assert not agent_shim.through_cmd(words, "win32") and agent_shim.refusal(words, "win32") is None
    assert agent_lookup.start_argv(words, {"COMSPEC": "cmd.exe"}, "win32") == words


def test_an_npm_shim_that_wraps_an_exe_runs_the_exe_directly(tmp_path):
    from app.services import agent_lookup

    exe = tmp_path / "bin" / "tool.exe"
    exe.parent.mkdir()
    exe.write_bytes(b"")
    shim = tmp_path / "tool.cmd"
    shim.write_text('@ECHO off\n"%dp0%\\bin\\tool.exe"   %*\n')
    words = agent_shim.unshim([str(shim), "a|b"], search_path="", platform="win32")
    assert words == [str(exe), "a|b"]
    assert agent_lookup.start_argv(words, {"COMSPEC": "cmd.exe"}, "win32") == words


def test_a_batch_file_that_is_not_an_npm_shim_stays_behind_cmd_and_is_checked(tmp_path):
    from app.services import agent_lookup

    shim, _ = _npm_folder(tmp_path, "@ECHO off\nSET other=1\nnode tool.js %*\n")
    words = agent_shim.unshim([str(shim), "a&b"], search_path="", platform="win32")
    assert words == [str(shim), "a&b"]
    assert agent_shim.through_cmd(words, "win32") and agent_shim.refusal(words, "win32")
    assert agent_lookup.start_argv([str(shim), "--version"], {"COMSPEC": "cmd.exe"}, "win32") == ["cmd.exe", "/c", str(shim), "--version"]


def test_the_launcher_hands_cmd_the_server_list_as_a_file(monkeypatch, tmp_path):
    import importlib.util
    from pathlib import Path

    spec = importlib.util.spec_from_file_location("formpath_claude_launch_file_test", Path(__file__).resolve().parents[2] / "setup" / "claude_launch.py")
    launch = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(launch)
    monkeypatch.setattr(launch.tempfile, "gettempdir", lambda: str(tmp_path))
    path = launch.config_file(launch.config())
    assert Path(path).parent == tmp_path and Path(path).read_text(encoding="utf-8") == launch.config()
    assert agent_shim.cmd_safe([SHIM, "--mcp-config", path]) == agent_shim.plain(path)
