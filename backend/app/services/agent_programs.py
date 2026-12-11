import json
import os
import shlex
import subprocess
import threading
import time
from pathlib import Path

from app.core import config
from app.services import agent_lookup, claude_code, terminal

TOKEN_VAR = "FORMPATH_INAPP_TOKEN"
PROGRAMS = {
    "codex": {"bin": "codex", "title": "Codex", "install": agent_lookup.install("codex")},
    "cursor": {"bin": "cursor-agent", "title": "Cursor", "install": agent_lookup.install("cursor")},
    "antigravity": {"bin": "agy", "title": "Antigravity", "install": agent_lookup.install("antigravity")},
    "grok": {"bin": "grok", "title": "Grok", "install": agent_lookup.install("grok")},
}
TABS = ("codex", "cursor", "antigravity", "grok")
OWN_FOLDER = ("antigravity", "grok")
TAB_ENTRY = "formpath_tab"
CACHE_SECONDS = 60.0
_cache: dict = {"at": 0.0, "value": None}


def find(kind: str) -> str | None:
    return claude_code.located(kind).path


def _claude_signed_in(path: str) -> bool | None:
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"):
        return True
    try:
        out = agent_lookup.run([path, "auth", "status"], claude_code.child_env(path), claude_code.CHECK_WAIT)
        data = json.loads(out.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return None
    return bool(data.get("loggedIn")) if isinstance(data, dict) and "loggedIn" in data else None


def status(fresh: bool = False) -> dict:
    if not fresh and _cache["value"] is not None and time.time() - _cache["at"] < CACHE_SECONDS:
        return _cache["value"]
    found = claude_code.info(fresh)
    out = {"claude": found | {"signedIn": _claude_signed_in(found["path"]) if found["installed"] else None, "install": claude_code.INSTALL_CMD, "title": "Claude Code"}}
    for kind, program in PROGRAMS.items():
        seen = claude_code.located(kind, fresh)
        out[kind] = agent_lookup.answer(seen, program["install"], claude_code.otherwise(kind)) | {"signedIn": None, "install": program["install"], "title": program["title"]}
    _cache["value"], _cache["at"] = out, time.time()
    return out


def codex_args() -> list[str]:
    server = f"{{url='{terminal.engine_url()}/mcp',env_http_headers={{'{claude_code.INAPP_HEADER}'='{TOKEN_VAR}'}}}}"
    return ["-c", f"mcp_servers.formpath_tab={server}"]


def cursor_entry() -> dict:
    return {"url": "${env:FORMPATH_MCP_URL}", "headers": {claude_code.INAPP_HEADER: "${env:" + TOKEN_VAR + "}"}}


def write_cursor_config(folder: str) -> Path | None:
    path = Path(folder) / ".cursor" / "mcp.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    except (OSError, ValueError):
        return None
    if not isinstance(data, dict) or not isinstance(data.setdefault("mcpServers", {}), dict):
        return None
    if data["mcpServers"].get("formpath_tab") == cursor_entry():
        return path
    data["mcpServers"]["formpath_tab"] = cursor_entry()
    try:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as handle:
            handle.write(json.dumps(data, indent=2) + "\n")
    except OSError:
        return None
    return path


def tab_folder(kind: str) -> Path:
    folder = config.data_dir() / "agent-tabs" / kind
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _tab_file(folder: Path, kind: str = "antigravity") -> Path:
    return folder / ".mcp.json" if kind == "grok" else folder / ".agents" / "mcp_config.json"


def _tab_entry(kind: str, token: str) -> dict:
    url, headers = f"{terminal.engine_url()}/mcp", {claude_code.INAPP_HEADER: token}
    return {"type": "http", "url": url, "headers": headers} if kind == "grok" else {"serverUrl": url, "headers": headers}


def _tab_servers(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8") or "{}") if path.exists() else {}
    if not isinstance(data, dict) or not isinstance(data.get("mcpServers", {}), dict):
        raise OSError(f"{path} is not an MCP servers file formpath can read, so it was left alone")
    return data


def _tab_replace(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + f".part-{os.getpid()}")
    with os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as handle:
        handle.write(json.dumps(data, indent=2) + "\n")
    os.replace(part, path)


def write_tab_entry(folder: Path, token: str, kind: str = "antigravity") -> None:
    path = _tab_file(folder, kind)
    data = _tab_servers(path)
    data.setdefault("mcpServers", {})[TAB_ENTRY] = _tab_entry(kind, token)
    _tab_replace(path, data)


def remove_tab_entry(folder: Path, token: str, kind: str = "antigravity") -> None:
    path = _tab_file(folder, kind)
    try:
        data = _tab_servers(path)
        entry = data.get("mcpServers", {}).get(TAB_ENTRY)
        if not isinstance(entry, dict) or (entry.get("headers") or {}).get(claude_code.INAPP_HEADER) != token:
            return
        del data["mcpServers"][TAB_ENTRY]
        _tab_replace(path, data)
    except (OSError, ValueError):
        return


def forget_tab(kind: str, token: str) -> None:
    if kind in OWN_FOLDER:
        remove_tab_entry(config.data_dir() / "agent-tabs" / kind, token, kind)


def open_terminal(kind: str, cols: int = 100, rows: int = 30) -> dict:
    if kind not in TABS:
        raise ValueError(f"formpath has no agent program called {kind}.")
    program = PROGRAMS[kind]
    found = claude_code.usable(kind)
    if found.state != "runs":
        raise LookupError(claude_code.said(found))
    path = found.path
    own = tab_folder(kind) if kind in OWN_FOLDER else None
    folder = str(own or claude_code.workdir())
    if kind == "cursor":
        write_cursor_config(folder)
    token = claude_code.issue_env()
    env = claude_code.child_env(path) | {TOKEN_VAR: token}
    try:
        if own:
            write_tab_entry(own, token, kind)
        session = terminal.open_session(folder, cols, rows, program["title"], claude_code._start([path] + (codex_args() if kind == "codex" else [])), env, kind, token)
    except BaseException:
        claude_code.revoke(token)
        if own:
            remove_tab_entry(own, token, kind)
        raise
    _cache["value"] = None
    return session.describe()


TITLES = {"claude": "Claude Code"} | {kind: program["title"] for kind, program in PROGRAMS.items()}


def install_words(kind: str) -> list[str]:
    words = agent_lookup.install_argv(kind, terminal.base_env())
    if words:
        line = words[-1]
        shown = "> " + line
        words[-1] = (f"Write-Host '{shown.replace(chr(39), chr(39) * 2)}'; {line}" if agent_lookup.windows()
                     else f"printf '%s\\n' {shlex.quote(shown)}; {line}")
    return words


def _forget_when_done(session: terminal.Session) -> None:
    def wait() -> None:
        while session.alive:
            time.sleep(1.0)
        agent_lookup.forget()
        _cache["value"] = None
        claude_code._cache["value"] = None
    threading.Thread(target=wait, name=f"install-{session.id}", daemon=True).start()


def install_tab(kind: str, cols: int = 100, rows: int = 30) -> dict:
    if kind not in TITLES:
        raise KeyError(f"formpath has no agent program called {kind}.")
    title = f"Install {TITLES[kind]}"
    running = next((s for s in terminal.SESSIONS.values() if s.kind == "shell" and s.alive and s.title == title), None)
    if running is not None:
        return running.describe()
    words = install_words(kind)
    if not words:
        raise LookupError(f"formpath has no install command for {TITLES[kind]} on this computer.")
    session = terminal.open_session(str(Path.home()), cols, rows, title, words, terminal.base_env(), "shell")
    _forget_when_done(session)
    return session.describe()
