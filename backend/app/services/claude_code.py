import asyncio
import base64
import json
import os
import secrets
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Any

from app.core import config, seal
from app.services import agent_lookup, terminal

INAPP_HEADER = "x-formpath-inapp"
TOKENS: dict[str, Path | None] = {}
FILES: dict[str, list[Path]] = {}
BESIDE = ".formpath-tab"
PASTE = ("\x1b[200~", "\x1b[201~")
KEEP_ENV = agent_lookup.KEEP_ENV
OVERRIDES = {"claude": ("FORMPATH_CLAUDE_BIN",), "codex": ("FORMPATH_CODEX_BIN",), "cursor": ("FORMPATH_CURSOR_BIN",), "antigravity": ("FORMPATH_ANTIGRAVITY_BIN",), "grok": ("FORMPATH_GROK_BIN",),
             "opencode": ("FORMPATH_OPENCODE_BIN",), "ollama": ("FORMPATH_OLLAMA_BIN",)}
SETTINGS = {"claude": "claudeBin", "codex": "codexBin", "cursor": "cursorBin", "antigravity": "antigravityBin", "grok": "grokBin", "opencode": "opencodeBin", "ollama": "ollamaBin"}
agent_lookup.register("opencode", "OpenCode", ("opencode",), setting="opencodeBin", install="curl -fsSL https://opencode.ai/install | bash",
                      install_windows="npm install -g opencode-ai", home=(".opencode/bin",), windows=("home:.opencode/bin",))
agent_lookup.register("ollama", "Ollama", ("ollama",), setting="ollamaBin", install="curl -fsSL https://ollama.com/install.sh | sh",
                      install_windows="irm https://ollama.com/install.ps1 | iex", windows=("local:Programs/Ollama",), mac_files=("Ollama.app/Contents/Resources/ollama",))
agent_lookup.PROGRAMS["grok"]["title"] = "Grok Build"
OTHERWISE = "give its path in Preferences"
SHELL_WAIT = 10.0
CHECK_WAIT = 15.0
INSTALL_CMD = "irm https://claude.ai/install.ps1 | iex" if os.name == "nt" else "curl -fsSL https://claude.ai/install.sh | bash"
NOTE =("You are Claude Code running inside formpath, the vector illustration editor open on this computer. "
        "Draw and edit the open document with the formpath MCP server's tools: start with get_document, look with get_image before and after a change, "
        "and use list_commands, describe_command and run_command to reach any menu command. "
        "Every change happens live in the window the person is watching and is one undo step. Use the formpath-harness skill when it is available.")
CHAT_NOTE = (NOTE + " You are answering in formpath's Chat tab, which shows Markdown to people who may never have used a terminal: "
             "write short paragraphs, use **bold** for panel and setting names and a bulleted list when you changed several things, "
             "avoid tables and code blocks, say what you changed in an illustrator's words, and keep tool calls few by batching.")
MAX_MESSAGES = 200
HIDDEN = {"ToolSearch"}
_cache: dict = {"at": 0.0, "value": None}
_lock = threading.Lock()


def prefs_file() -> Path:
    return config.data_dir() / "agent.json"


def raw_prefs() -> dict:
    try:
        data = json.loads(prefs_file().read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def prefs() -> dict:
    return seal.effective(raw_prefs())


def save_prefs(values: dict) -> dict:
    current = {k: v for k, v in prefs().items() if k not in ("seal", "sealBroken")}
    for key in ("claudeBin", "claudeFolder", "claudeFirstMessage", "codexBin", "cursorBin", "antigravityBin", "grokBin", "opencodeBin", "ollamaBin"):
        if key in values and isinstance(values[key], str):
            current[key] = values[key].strip()
    prefs_file().write_text(json.dumps(seal.sign(current), indent=2), encoding="utf-8")
    _cache["value"] = None
    return prefs()


def places() -> dict:
    return {SETTINGS[kind]: _pref(SETTINGS[kind]) for kind in SETTINGS} | {"sealBroken": prefs()["sealBroken"]}


def tour_seen() -> bool:
    return raw_prefs().get("dockTourSeen") is True


def keep_tour(seen: bool) -> None:
    prefs_file().write_text(json.dumps({**raw_prefs(), "dockTourSeen": seen}, indent=2), encoding="utf-8")


def _pref(key: str) -> str:
    value = prefs().get(key)
    return value.strip() if isinstance(value, str) else ""


def child_env(path: str | None = None) -> dict:
    front = [] if getattr(sys, "frozen", False) else [config.REPO_DIR]
    return agent_lookup.child_env(path, base=terminal.base_env(), front=front, shell_timeout=SHELL_WAIT)


def setting(kind: str) -> str | None:
    return _pref(SETTINGS[kind]) if kind in SETTINGS else None


def otherwise(kind: str) -> str:
    return OTHERWISE if kind in SETTINGS else ""


def located(kind: str, fresh: bool = False) -> agent_lookup.Found:
    found = agent_lookup.find(kind, setting=setting(kind), override_vars=OVERRIDES.get(kind, ()), shell_timeout=SHELL_WAIT, fresh=fresh)
    return agent_lookup.check(found, child_env(found.path), CHECK_WAIT, fresh)


def usable(kind: str) -> agent_lookup.Found:
    found = located(kind)
    return found if found.state == "runs" else located(kind, fresh=True)


def said(found: agent_lookup.Found) -> str:
    return agent_lookup.sentence(found, agent_lookup.install(found.program), otherwise(found.program))


def _runnable(path: str) -> bool:
    return agent_lookup.runnable(path)


def cli() -> str | None:
    return located("claude").path


def info(fresh: bool = False) -> dict:
    if not fresh and _cache["value"] is not None and time.time() - _cache["at"] < 60:
        return _cache["value"]
    found = located("claude", fresh)
    _cache["value"], _cache["at"] = agent_lookup.answer(found, INSTALL_CMD, OTHERWISE) | {"install": INSTALL_CMD}, time.time()
    return _cache["value"]


def issue() -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    path = token_dir() / f"mcp-{secrets.token_hex(8)}.json"
    body = json.dumps({"mcpServers": {"formpath_tab": {"type": "http", "url": terminal.engine_url() + "/mcp", "headers": {INAPP_HEADER: token}}}})
    try:
        token_dir().mkdir(mode=0o700, parents=True, exist_ok=True)
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as handle:
            handle.write(body)
    except OSError as exc:
        path.unlink(missing_ok=True)
        raise ValueError(f"Claude Code cannot be connected to formpath: {path} cannot be written ({exc.strerror or exc}).") from None
    TOKENS[token] = path
    return token, str(path)


def issue_env() -> str:
    token = secrets.token_urlsafe(32)
    TOKENS[token] = token_dir() / f"env-{secrets.token_hex(8)}"
    return token


def revoke(token: str | None) -> None:
    path = TOKENS.pop(token, None) if token else None
    if path is not None:
        path.unlink(missing_ok=True)
    _drop(FILES.pop(token, []) if token else [])


def _drop(paths: list[Path]) -> None:
    for gone in paths:
        try:
            gone.unlink()
            if gone.parent.name == BESIDE:
                gone.parent.rmdir()
        except OSError:
            pass


def _private_file(path: Path, text: str) -> Path:
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as handle:
        handle.write(text)
    return path


def note_file(token: str, text: str = NOTE) -> str:
    token_dir().mkdir(mode=0o700, parents=True, exist_ok=True)
    path = _private_file(token_dir() / f"note-{secrets.token_hex(8)}.txt", text)
    FILES.setdefault(token, []).append(path)
    return str(path)


def beside(folder: Path, token: str, *paths: str) -> list[str]:
    home = folder / BESIDE
    home.mkdir(mode=0o700, exist_ok=True)
    out = []
    for path in paths:
        source = Path(path)
        copy = _private_file(home / f"{secrets.token_hex(8)}{source.suffix}", source.read_text(encoding="utf-8"))
        FILES.setdefault(token, []).append(copy)
        out.append(os.path.join(BESIDE, copy.name))
    return out


def windows_words(path: str, mcp_file: str, token: str, folder: Path, text: str = NOTE) -> tuple[str, str, str]:
    note = note_file(token, text)
    path, mcp_file, note = agent_lookup.short_name(path), agent_lookup.short_name(mcp_file), agent_lookup.short_name(note)
    if spaced(mcp_file) or spaced(note):
        mcp_file, note = beside(folder, token, mcp_file, note)
    return path, mcp_file, note


def spaced(word: str) -> bool:
    return any(c in word for c in " \t")


def is_inapp(value: str | None) -> bool:
    if not isinstance(value, str) or not value:
        return False
    for token in list(TOKENS):
        if secrets.compare_digest(value.encode("utf-8"), token.encode("utf-8")):
            _forget_file(token)
            return True
    return False


def _forget_file(token: str) -> None:
    path = TOKENS.get(token)
    if path is None:
        return
    TOKENS[token] = None
    try:
        path.unlink()
    except OSError:
        pass
    copies = [p for p in FILES.get(token, []) if p.suffix == ".json"]
    FILES[token] = [p for p in FILES.get(token, []) if p not in copies]
    _drop(copies)


def token_dir() -> Path:
    return config.data_dir() / "AgentTokens"


def sweep() -> None:
    try:
        for stale in token_dir().glob("mcp-*.json"):
            stale.unlink(missing_ok=True)
    except OSError:
        pass


def workdir() -> Path:
    raw = _pref("claudeFolder") or os.environ.get("FORMPATH_AGENT_DIR", "").strip()
    folder = Path(raw).expanduser() if raw else config.data_dir() / "Agent"
    try:
        folder.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise ValueError(f"Claude Code cannot start in {folder}: {exc.strerror or exc}. Choose another folder in Preferences > Agents.") from None
    return folder


def _start_env(path: str) -> dict | None:
    return child_env(path) if os.name == "nt" else None



def _start(cmd: list[str]) -> list[str]:
    try:
        return agent_lookup.start_argv(cmd, _start_env(cmd[0]))
    except agent_lookup.CommandLineRefused as exc:
        raise ValueError(str(exc)) from None


def _words(path: str, mcp_file: str, prompt: str | None, resume: str | None = None, note: str | None = None) -> list[str]:
    cmd = [path, "--mcp-config", mcp_file, "--allowedTools", "mcp__formpath_tab"] + (["--append-system-prompt-file", note] if note else ["--append-system-prompt", NOTE])
    if resume:
        cmd += ["--resume", resume]
    if prompt:
        cmd += ["--", prompt]
    return agent_lookup.start_argv(cmd, _start_env(path))


def argv(path: str, mcp_file: str, prompt: str | None, resume: str | None = None, note: str | None = None) -> list[str]:
    try:
        return _words(path, mcp_file, prompt, resume, note)
    except agent_lookup.CommandLineRefused as exc:
        raise ValueError(str(exc)) from None


def launch(path: str, mcp_file: str, prompt: str | None, resume: str | None, token: str, folder: Path) -> tuple[list[str], str | None]:
    try:
        return _words(path, mcp_file, prompt, resume), None
    except agent_lookup.CommandLineRefused as exc:
        if not agent_lookup.windows():
            raise ValueError(str(exc)) from None
    try:
        path, mcp_file, note = windows_words(path, mcp_file, token, folder)
        try:
            return _words(path, mcp_file, prompt, resume, note), None
        except agent_lookup.CommandLineRefused:
            if not prompt:
                raise
        return _words(path, mcp_file, None, resume, note), prompt
    except agent_lookup.CommandLineRefused as exc:
        raise ValueError(str(exc)) from None


def type_when_ready(session: terminal.Session, text: str, limit: float = 45.0) -> None:
    def wait() -> None:
        started, seen, still = time.time(), "", 0.0
        while session.alive and time.time() - started < limit:
            time.sleep(0.3)
            now = session.scrollback()[-2000:]
            still = still + 0.3 if now and now == seen else 0.0
            seen = now
            if still >= 1.5:
                terminal.write(session.id, PASTE[0] + text.replace(PASTE[1], "") + PASTE[1] + "\r")
                return
    threading.Thread(target=wait, name=f"first-message-{session.id}", daemon=True).start()


def status() -> dict:
    tab = next((s.describe() for s in terminal.SESSIONS.values() if s.kind == "claude"), None)
    chosen = _pref("claudeBin")
    note = f"{chosen} is not a program formpath can run, so it uses the one found on this computer." if chosen and not _runnable(chosen) else ""
    try:
        folder = str(workdir())
    except ValueError as exc:
        folder, note = "", str(exc)
    return info(fresh=True) | {"folder": folder, "terminal": tab, "binNote": note, "firstMessage": _pref("claudeFirstMessage"), "seal": prefs()["seal"], "sealBroken": prefs()["sealBroken"]}


def open_tab(prompt: str | None = None, cols: int = 100, rows: int = 30, fresh: bool = False, resume: str | None = None) -> dict:
    running = next((s for s in terminal.SESSIONS.values() if s.kind == "claude" and s.alive), None)
    if running is not None and not fresh and not resume:
        if prompt:
            terminal.type_line(running.id, prompt)
        return running.describe()
    found = info(fresh=True)
    if not found["installed"]:
        raise LookupError(found["said"])
    prompt = prompt or _pref("claudeFirstMessage") or None
    title = "Claude Code (from Chat)" if resume else "Claude Code"
    folder = workdir()
    token, mcp_file = issue()
    try:
        cmd, later = launch(found["path"], mcp_file, prompt, resume, token, folder)
        session = terminal.open_session(str(folder), cols, rows, title, cmd, child_env(found["path"]), "claude", token)
    except BaseException:
        revoke(token)
        raise
    session.renew = lambda: _renew(session, found["path"], prompt, resume, folder)
    if later:
        type_when_ready(session, later)
    return session.describe()


def _renew(session: terminal.Session, path: str, prompt: str | None, resume: str | None, folder: Path):
    token, mcp_file = issue()
    try:
        cmd, later = launch(path, mcp_file, prompt, resume, token, folder)
    except BaseException:
        revoke(token)
        raise
    revoke(session.token)
    session.argv, session.token = cmd, token
    return (lambda: type_when_ready(session, later)) if later else None


def _blank_usage() -> dict:
    return {"input": 0, "output": 0, "costUsd": 0.0, "context": 0, "window": 0, "model": ""}


CHAT: dict[str, Any] = {"session": None, "proc": None, "busy": False, "messages": [], "turn": 0, "usage": _blank_usage(), "cancelled": False}
SUBSCRIBERS: set[asyncio.Queue] = set()


def _deliver(msg: dict) -> None:
    for q in list(SUBSCRIBERS):
        if q.qsize() < 4000:
            q.put_nowait(msg)


def publish(kind: str, **data: Any) -> None:
    terminal.call_in_loop(_deliver, {"type": kind, "turn": CHAT["turn"], **data})


def _tool_name(name: str) -> str:
    return name.split("__")[-1] if name.startswith("mcp__") else name


def _brief(value: Any) -> str:
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    return text if len(text) <= 160 else text[:157] + "..."


def _save_image(block: dict) -> str | None:
    src = block.get("source") or {}
    if src.get("type") != "base64" or not src.get("data"):
        return None
    ext = {"image/png": "png", "image/webp": "webp"}.get(str(src.get("media_type")), "jpg")
    folder = config.data_dir() / "Chat"
    try:
        folder.mkdir(parents=True, exist_ok=True)
        name = f"{uuid.uuid4().hex}.{ext}"
        (folder / name).write_bytes(base64.b64decode(src["data"]))
    except (OSError, ValueError):
        return None
    return name


def chat_image(name: str) -> Path | None:
    if not name or "/" in name or "\\" in name or name.startswith("."):
        return None
    path = config.data_dir() / "Chat" / name
    return path if path.is_file() else None


def _chat_words(path: str, mcp_file: str, session: str | None, note: str | None = None) -> list[str]:
    cmd = [path, "-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
           "--mcp-config", mcp_file, "--allowedTools", "mcp__formpath_tab"] + (["--append-system-prompt-file", note] if note else ["--append-system-prompt", CHAT_NOTE])
    if session:
        cmd += ["--resume", session]
    return cmd


def _chat_argv(path: str, mcp_file: str, session: str | None, token: str | None = None, folder: Path | None = None) -> list[str]:
    cmd = _chat_words(path, mcp_file, session)
    try:
        agent_lookup.start_argv(cmd, _start_env(path))
    except agent_lookup.CommandLineRefused:
        if agent_lookup.windows() and token and folder:
            path, mcp_file, note = windows_words(path, mcp_file, token, folder, CHAT_NOTE)
            cmd = _chat_words(path, mcp_file, session, note)
    return _start(cmd)


def _feed(proc: subprocess.Popen, text: str) -> None:
    try:
        proc.stdin.buffer.write(text.encode("utf-8"))
        proc.stdin.close()
    except (OSError, ValueError):
        pass


def _usage_of(u: dict) -> tuple[int, int]:
    context = int(u.get("input_tokens") or 0) + int(u.get("cache_creation_input_tokens") or 0) + int(u.get("cache_read_input_tokens") or 0)
    return context, int(u.get("output_tokens") or 0)


def _run(text: str, path: str, folder: str) -> None:
    reply: dict[str, Any] = {"role": "assistant", "parts": [], "error": "", "meta": {}}
    tail: list[str] = []
    started = time.time()
    result: dict | None = None
    usage = CHAT["usage"]
    token = None
    try:
        token, mcp_file = issue()
        cmd = _chat_argv(path, mcp_file, CHAT["session"], token, Path(folder))
        proc = subprocess.Popen(cmd, cwd=folder, env=child_env(path), stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1, encoding="utf-8", errors="replace")
        CHAT["proc"] = proc
        threading.Thread(target=_feed, args=(proc, text), daemon=True).start()

        def drain() -> None:
            for line in proc.stderr:
                tail.append(line.rstrip())
                del tail[:-15]
        threading.Thread(target=drain, daemon=True).start()
        for line in proc.stdout:
            try:
                ev = json.loads(line)
            except ValueError:
                continue
            t = ev.get("type")
            if ev.get("parent_tool_use_id"):
                continue
            if t == "system" and ev.get("subtype") == "init":
                CHAT["session"] = ev.get("session_id") or CHAT["session"]
                usage["model"] = str(ev.get("model") or usage["model"])
            elif t == "stream_event":
                e = ev.get("event") or {}
                d = e.get("delta") or {}
                if e.get("type") == "message_start":
                    u = (e.get("message") or {}).get("usage")
                    if isinstance(u, dict):
                        usage["context"] = _usage_of(u)[0] or usage["context"]
                        publish("usage", context=usage["context"], window=usage["window"], model=usage["model"])
                elif e.get("type") == "content_block_delta" and d.get("type") == "text_delta" and d.get("text"):
                    if not reply["parts"] or reply["parts"][-1]["kind"] != "text":
                        reply["parts"].append({"kind": "text", "text": ""})
                    reply["parts"][-1]["text"] += d["text"]
                    publish("delta", text=d["text"])
            elif t == "assistant":
                for b in (ev.get("message") or {}).get("content") or []:
                    if isinstance(b, dict) and b.get("type") == "tool_use" and b.get("name") not in HIDDEN:
                        part = {"kind": "tool", "id": b.get("id"), "name": _tool_name(str(b.get("name") or "")), "input": _brief(b.get("input") or {}), "status": "running"}
                        reply["parts"].append(part)
                        publish("tool", **{k: part[k] for k in ("id", "name", "input")})
            elif t == "user":
                for b in (ev.get("message") or {}).get("content") or []:
                    if isinstance(b, dict) and b.get("type") == "tool_result" and any(p["kind"] == "tool" and p["id"] == b.get("tool_use_id") for p in reply["parts"]):
                        state = "error" if b.get("is_error") else "done"
                        content = b.get("content") if isinstance(b.get("content"), list) else []
                        images = [p for p in (_save_image(c) for c in content if isinstance(c, dict) and c.get("type") == "image") if p]
                        for p in reply["parts"]:
                            if p["kind"] == "tool" and p["id"] == b.get("tool_use_id"):
                                p["status"] = state
                                if images:
                                    p["images"] = images
                        publish("toolDone", id=b.get("tool_use_id"), status=state, images=images)
            elif t == "result":
                result = ev
                CHAT["session"] = ev.get("session_id") or CHAT["session"]
                total = ev.get("usage") or {}
                usage["input"] += _usage_of(total)[0]
                usage["output"] += int(total.get("output_tokens") or 0)
                usage["costUsd"] = round(usage["costUsd"] + float(ev.get("total_cost_usd") or 0), 6)
                per = (ev.get("modelUsage") or {}).get(usage["model"]) or {}
                usage["window"] = int(per.get("contextWindow") or usage["window"] or 0)
        proc.wait(timeout=30)
    except (OSError, subprocess.SubprocessError, ValueError) as exc:
        reply["error"] = f"Claude Code could not run: {exc}"
    finally:
        CHAT["proc"] = None
        revoke(token)
    if result is None and not reply["error"]:
        reply["error"] = "Stopped" if CHAT.get("cancelled") else "Claude Code stopped before answering" + (f": {tail[-1]}" if tail else "")
    elif result is not None and result.get("is_error"):
        reply["error"] = str(result.get("result") or result.get("subtype") or "Claude Code reported an error")
        if "login" in reply["error"].lower() or "api key" in reply["error"].lower():
            reply["error"] += ". Open the Claude Code tab, sign in with /login, then send again."
    reply["meta"] = {"seconds": round(time.time() - started, 1), "turns": (result or {}).get("num_turns"), "costUsd": (result or {}).get("total_cost_usd")}
    with _lock:
        CHAT["messages"].append(reply)
        del CHAT["messages"][:-MAX_MESSAGES]
        CHAT["busy"] = False
        CHAT["cancelled"] = False
    publish("done", error=reply["error"], meta=reply["meta"], usage=dict(usage))


def chat_state() -> dict:
    return {"busy": CHAT["busy"], "messages": CHAT["messages"], "session": CHAT["session"] or "", "turn": CHAT["turn"], "usage": CHAT["usage"]}


def chat_send(text: str, context: str = "", note: str = "") -> dict:
    shown = str(text or "").strip()
    if not shown:
        raise ValueError("Type a message first.")
    prompt = f"{shown} ({context.strip()})" if context.strip() else shown
    found = info(fresh=True)
    if not found["installed"]:
        raise LookupError(found["said"])
    folder = str(workdir())
    with _lock:
        if CHAT["busy"]:
            raise RuntimeError("Claude is still answering; wait or press Stop.")
        CHAT["busy"] = True
        CHAT["turn"] += 1
        CHAT["messages"].append({"role": "user", "text": shown, "note": note.strip()})
    publish("start", text=shown, note=note.strip())
    threading.Thread(target=_run, args=(prompt, found["path"], folder), daemon=True).start()
    return {"turn": CHAT["turn"]}


def chat_cancel() -> dict:
    proc = CHAT["proc"]
    if proc is not None and proc.poll() is None:
        CHAT["cancelled"] = True
        proc.terminate()
    return {"stopped": proc is not None}


def chat_reset() -> dict:
    chat_cancel()
    with _lock:
        CHAT["session"] = None
        CHAT["messages"] = []
        CHAT["turn"] += 1
        CHAT["usage"] = _blank_usage()
    publish("reset")
    return {"reset": True}


def _project_dir(folder: str) -> Path:
    root = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude").expanduser()
    return root / "projects" / "".join(ch if ch.isascii() and ch.isalnum() else "-" for ch in folder)


def _transcript(path: Path) -> list[dict]:
    out: list[dict] = []
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return out
    for line in lines:
        try:
            ev = json.loads(line)
        except ValueError:
            continue
        msg = ev.get("message") or {}
        if ev.get("type") not in ("user", "assistant") or ev.get("isSidechain") or ev.get("isMeta"):
            continue
        content = msg.get("content")
        texts = [content] if isinstance(content, str) else [b.get("text", "") for b in content or [] if isinstance(b, dict) and b.get("type") == "text"]
        tools = [b for b in content or [] if isinstance(b, dict) and b.get("type") == "tool_use"] if isinstance(content, list) else []
        text = "\n\n".join(t for t in texts if t and not t.startswith("<"))
        if ev["type"] == "user" and text:
            out.append({"role": "user", "text": text, "note": "from Claude Code"})
        elif ev["type"] == "assistant" and (text or tools):
            parts = [{"kind": "tool", "id": b.get("id"), "name": _tool_name(str(b.get("name") or "")), "input": _brief(b.get("input") or {}), "status": "done"}
                     for b in tools if b.get("name") not in HIDDEN]
            if text:
                parts.append({"kind": "text", "text": text})
            if out and out[-1]["role"] == "assistant":
                out[-1]["parts"] += parts
            elif parts:
                out.append({"role": "assistant", "parts": parts, "error": "", "meta": {}})
    return out[-MAX_MESSAGES:]


def chat_sessions() -> dict:
    folder = _project_dir(str(workdir()))
    items = []
    for f in sorted(folder.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)[:20]:
        first = next((m["text"] for m in _transcript(f) if m["role"] == "user"), "")
        items.append({"id": f.stem, "modified": f.stat().st_mtime, "title": first[:90], "current": f.stem == CHAT["session"]})
    return {"sessions": items, "folder": str(folder)}


def chat_adopt(session: str = "") -> dict:
    if CHAT["busy"]:
        raise RuntimeError("Claude is still answering; wait or press Stop.")
    listed = chat_sessions()["sessions"]
    pick = next((s for s in listed if s["id"] == session), None) if session else (listed[0] if listed else None)
    if pick is None:
        raise LookupError("No Claude Code conversation was found in formpath's agent folder yet.")
    messages = _transcript(_project_dir(str(workdir())) / f"{pick['id']}.jsonl")
    with _lock:
        CHAT["session"] = pick["id"]
        CHAT["messages"] = messages
        CHAT["turn"] += 1
        CHAT["usage"] = _blank_usage()
    publish("adopted", session=pick["id"], count=len(messages))
    return {"session": pick["id"], "messages": len(messages)}
