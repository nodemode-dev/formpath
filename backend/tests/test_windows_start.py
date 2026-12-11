import importlib.util
import os
import stat
import subprocess
import sys
from pathlib import Path

import pytest

from app.services import agent_lookup, claude_code

SHIM = r"C:\Users\me\AppData\Roaming\npm\codex.cmd"
SPACED = r"C:\Program Files\nodejs\claude.cmd"
WIN = {"COMSPEC": "cmd.exe", "PATH": ""}
LAUNCH = Path(__file__).resolve().parents[2] / "setup" / "claude_launch.py"

CMD_CHARACTERS = ["&", "|", "<", ">", "^", "(", ")", "!", "%", '"']


def _launcher(name: str):
    spec = importlib.util.spec_from_file_location(name, LAUNCH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize("word", ["a\nb", "a\rb", "tab\there", "bell\x07", "nul\x00", "esc\x1b", "del\x7f", "100%", "%PATH%", "wow!", "x!y z"])
def test_a_word_cmd_would_change_anywhere_is_refused(word):
    with pytest.raises(agent_lookup.CommandLineRefused, match="standard input or a file"):
        agent_lookup.cmd_safe([SHIM, word])


@pytest.mark.parametrize("ch", CMD_CHARACTERS)
@pytest.mark.parametrize("shape", ["a{}b", "a {} b", '"a {} b"', "{}"])
def test_a_cmd_character_is_refused_with_or_without_spaces_or_quotes(ch, shape):
    with pytest.raises(agent_lookup.CommandLineRefused):
        agent_lookup.cmd_safe([SHIM, "--flag", shape.format(ch)])


@pytest.mark.parametrize("ch", CMD_CHARACTERS)
def test_a_cmd_character_in_the_program_path_is_refused(ch):
    with pytest.raises(agent_lookup.CommandLineRefused, match="The path of this program"):
        agent_lookup.cmd_safe([rf"C:\tools\a{ch}b\codex.cmd", "--version"])


def test_the_refusal_is_an_os_error():
    assert issubclass(agent_lookup.CommandLineRefused, OSError)


def test_plain_words_pass():
    agent_lookup.cmd_safe([SHIM, "--version"])
    agent_lookup.cmd_safe([SHIM, "-c", "a b", "x=y z", r"C:\data\mcp.json"])
    agent_lookup.cmd_safe([SPACED, "--version", r"C:\data\mcp.json"])


@pytest.mark.parametrize("words", [[SPACED, "a b"], [SPACED, ""], [r"C:\Program Files\me@home\claude.cmd", "--version"]])
def test_a_spaced_program_path_cmd_would_unquote_is_refused(words):
    with pytest.raises(agent_lookup.CommandLineRefused, match="drop its quotes"):
        agent_lookup.cmd_safe(words)


def test_the_codex_server_entry_passes_through_cmd():
    import tomllib

    from app.services import agent_programs

    flag, entry = agent_programs.codex_args()
    agent_lookup.cmd_safe([SHIM, flag, entry])
    assert flag == "-c"
    server = tomllib.loads(entry)["mcp_servers"]["formpath_tab"]
    assert server["url"].endswith("/mcp") and server["env_http_headers"] == {claude_code.INAPP_HEADER: agent_programs.TOKEN_VAR}


def test_the_refusal_applies_only_to_a_batch_file_on_windows():
    with pytest.raises(agent_lookup.CommandLineRefused):
        agent_lookup.start_argv([SHIM, "a&b"], WIN, "win32")
    assert agent_lookup.start_argv([r"C:\tools\codex.exe", "a&b"], WIN, "win32") == [r"C:\tools\codex.exe", "a&b"]
    assert agent_lookup.start_argv([SHIM, "--version"], WIN, "win32") == ["cmd.exe", "/c", SHIM, "--version"]
    assert agent_lookup.start_argv([SHIM, "a&b"], {"SHELL": "/bin/sh"}, "darwin")[:3] == ["/bin/sh", "-l", "-c"]


@pytest.mark.parametrize("name", [r"C:\npm\codex.CMD", r"C:\npm\codex.cmd.", r"C:\npm\codex.bat ", r"C:\npm\codex.Bat. .", r"C:\npm\codex.cmd::$DATA"])
def test_a_batch_file_name_in_any_case_or_with_trailing_dots_is_checked(name):
    assert agent_lookup.batch_file(name)
    with pytest.raises(agent_lookup.CommandLineRefused):
        agent_lookup.start_argv([name, "a&b"], WIN, "win32")


def test_plain_name_reads_the_name_as_windows_opens_it():
    assert agent_lookup.plain_name("Codex.CMD. ") == "codex.cmd"
    assert agent_lookup.plain_name("codex.exe::$data") == "codex.exe"
    assert not agent_lookup.batch_file(r"C:\npm\codex.cmdx")


def test_a_program_started_through_cmd_with_a_changed_word_is_not_started(monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    with pytest.raises(ValueError, match="command interpreter"):
        claude_code._start([SHIM, "--mcp-config", r"C:\data\a&b\mcp.json"])


def test_a_program_started_through_cmd_with_plain_words_is_started(monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setenv("COMSPEC", "cmd.exe")
    assert claude_code._start([SHIM, "--version"]) == ["cmd.exe", "/c", SHIM, "--version"]


def test_a_chat_message_through_cmd_goes_on_stdin(monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setenv("COMSPEC", "cmd.exe")
    cmd, feed = claude_code._chat_argv(SHIM, r"C:\data\mcp.json", "line one\nline & two %x%", None)
    assert feed == "line one\nline & two %x%" and "line one\nline & two %x%" not in cmd
    assert cmd[:3] == ["cmd.exe", "/c", SHIM]


def test_a_first_message_cmd_would_change_is_typed_into_the_tab_and_the_note_goes_in_a_file(monkeypatch, tmp_path):
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setenv("COMSPEC", "cmd.exe")
    with pytest.raises(ValueError, match="command interpreter"):
        claude_code.argv(SHIM, r"C:\data\mcp.json", "draw a star & a moon")
    token = claude_code.issue_env()
    cmd, later = claude_code.launch(SHIM, r"C:\data\mcp.json", "draw a star & a moon", None, token, tmp_path)
    note = cmd[cmd.index("--append-system-prompt-file") + 1]
    assert later == "draw a star & a moon" and later not in cmd and "--append-system-prompt" not in cmd
    assert Path(note).read_text(encoding="utf-8") == claude_code.NOTE
    claude_code.revoke(token)
    assert not Path(note).exists()


def test_a_changed_batch_path_is_never_asked_for_its_version(monkeypatch):
    started = []
    monkeypatch.setattr(subprocess, "run", lambda *a, **k: started.append(a) or pytest.fail("started"))
    found = agent_lookup.Found(program="claude", title="Claude Code", path=r"C:\tools\a&b\claude.cmd")
    agent_lookup.check(found, WIN, 1.0, fresh=True, platform="win32")
    assert found.state == "broken" and "command interpreter" in found.error and started == []


def test_the_launcher_does_not_start_a_changed_batch_path(monkeypatch):
    launch = _launcher("formpath_claude_launch_test")
    found = agent_lookup.Found(program="claude", title="Claude Code", path=r"C:\tools\a&b\claude.cmd")
    monkeypatch.setattr(agent_lookup, "find", lambda *a, **k: found)
    monkeypatch.setattr(agent_lookup, "child_env", lambda *a, **k: dict(WIN))
    monkeypatch.setattr(subprocess, "run", lambda *a, **k: pytest.fail("started"))
    monkeypatch.setattr(subprocess, "call", lambda *a, **k: pytest.fail("started"))
    monkeypatch.setattr(sys, "platform", "win32")
    agent_lookup.forget()
    monkeypatch.setattr(launch, "lookup", lambda: agent_lookup)
    assert launch.main([]) == 1 and found.state == "broken"


def test_the_launcher_hands_cmd_the_server_list_as_a_file(monkeypatch, tmp_path):
    launch = _launcher("formpath_claude_launch_file_test")
    monkeypatch.setattr(launch.tempfile, "gettempdir", lambda: str(tmp_path))
    path = launch.config_file(launch.config())
    assert Path(path).parent == tmp_path and Path(path).read_text(encoding="utf-8") == launch.config()
    if os.name != "nt":
        assert stat.S_IMODE(os.stat(path).st_mode) == 0o600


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

PNPM_SHIM = """@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=%~dp0\\node_modules\\.pnpm\\node_modules"
) ELSE (
  @SET "NODE_PATH=%NODE_PATH%;%~dp0\\node_modules\\.pnpm\\node_modules"
)
@IF EXIST "%~dp0\\node.exe" (
  "%~dp0\\node.exe"  "%~dp0\\node_modules\\tool\\bin\\tool.js" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\\node_modules\\tool\\bin\\tool.js" %*
)
"""

BUN_SHIM = '@"%~dp0\\bun.exe" "%~dp0\\node_modules\\tool\\bin\\tool.js" %*\n'
MIXED_SHIM = 'IF EXIST x (\n  node "%~dp0\\node_modules\\tool\\bin\\tool.js" %*\n) ELSE (\n  bun "%~dp0\\node_modules\\tool\\bin\\tool.js" %*\n)\n'
WEIRD = 'a & b "c" 100% (d)!'


def _shim_folder(tmp_path, shim_text, runner="node.exe"):
    script = tmp_path / "node_modules" / "tool" / "bin" / "tool.js"
    script.parent.mkdir(parents=True)
    script.write_text("")
    (tmp_path / runner).write_bytes(b"")
    shim = tmp_path / "tool.cmd"
    shim.write_text(shim_text)
    return shim, script


@pytest.mark.parametrize("text, runner", [(NPM_SHIM, "node.exe"), (PNPM_SHIM, "node.exe"), (BUN_SHIM, "bun.exe")])
def test_an_npm_pnpm_or_bun_shim_runs_its_script_directly_with_any_words(tmp_path, text, runner):
    shim, script = _shim_folder(tmp_path, text, runner)
    words = agent_lookup.start_argv([str(shim), "--note", WEIRD], WIN, "win32")
    assert words == [str(tmp_path / runner), str(script), "--note", WEIRD]


def test_pnpm_node_path_is_not_carried_over(tmp_path):
    shim, _ = _shim_folder(tmp_path, PNPM_SHIM)
    assert agent_lookup.shim_target(str(shim), WIN) is not None
    assert "NODE_PATH" not in agent_lookup.start_argv([str(shim)], WIN, "win32")[0]


def test_a_shim_whose_runner_changes_between_lines_stays_behind_cmd(tmp_path):
    shim, _ = _shim_folder(tmp_path, MIXED_SHIM)
    assert agent_lookup.shim_target(str(shim), WIN) is None
    with pytest.raises(agent_lookup.CommandLineRefused):
        agent_lookup.start_argv([str(shim), "a&b"], WIN, "win32")


def test_an_npm_shim_that_wraps_an_exe_runs_the_exe_directly(tmp_path):
    exe = tmp_path / "bin" / "tool.exe"
    exe.parent.mkdir()
    exe.write_bytes(b"")
    shim = tmp_path / "tool.cmd"
    shim.write_text('@ECHO off\n"%dp0%\\bin\\tool.exe"   %*\n')
    assert agent_lookup.start_argv([str(shim), "a|b"], WIN, "win32") == [str(exe), "a|b"]


def test_a_batch_file_that_is_not_a_shim_stays_behind_cmd_and_is_checked(tmp_path):
    shim, _ = _shim_folder(tmp_path, "@ECHO off\nSET other=1\nnode tool.js %*\n")
    assert agent_lookup.shim_target(str(shim), WIN) is None
    with pytest.raises(agent_lookup.CommandLineRefused):
        agent_lookup.start_argv([str(shim), "a&b"], WIN, "win32")
    assert agent_lookup.start_argv([str(shim), "--version"], WIN, "win32") == ["cmd.exe", "/c", str(shim), "--version"]


def test_the_app_sees_a_followed_shim_as_direct(tmp_path, monkeypatch):
    shim, script = _shim_folder(tmp_path, NPM_SHIM)
    monkeypatch.setattr(sys, "platform", "win32")
    assert not claude_code.via_cmd(str(shim))
    cmd, feed = claude_code._chat_argv(str(shim), r"C:\data\mcp.json", WEIRD, None)
    assert feed is None and cmd[:2] == [str(tmp_path / "node.exe"), str(script)] and cmd[-1] == WEIRD


def test_setup_names_the_refusal_for_a_changed_word(monkeypatch):
    spec = importlib.util.spec_from_file_location("formpath_setup_agents_test", LAUNCH.with_name("agents.py"))
    agents = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(agents)
    monkeypatch.setattr(sys, "platform", "win32")
    assert "command interpreter" in agents._refused(agent_lookup, [SHIM, "a&b"], WIN)
    assert agents._refused(agent_lookup, [SHIM, "mcp", "add"], WIN) is None
