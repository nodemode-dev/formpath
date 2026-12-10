import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import stat
import sys
import time
from collections.abc import Callable
from pathlib import Path

from fastapi import HTTPException, Request

HEADER = "x-formpath-window-key"
STDOUT_ENV = "FORMPATH_WINDOW_KEY_STDOUT"
CLAIM_ENV = "FORMPATH_WINDOW_CLAIM_CODE"
CLAIM_PRINT_ENV = "FORMPATH_WINDOW_CLAIM_PRINT"
LINE = "formpath-window-key: "
CLAIM_LINE = "formpath window: open "
REFUSED = "Only the formpath window can do this"
AGENT_REFUSED = ("formpath's MCP server needs its agent key. Connect through formpath's stdio bridge (./formpath mcp), "
                 "or run ./formpath agents install to set up Claude Code, Codex, Cursor and Antigravity.")
CLAIM_CLOSED = ("This engine hands its window key only to the window it opened. Open formpath (the app, or the address "
                "./formpath printed in its terminal).")
TICKET_LIFE = 30.0
SIGNED_MAX = 1860
SIGNATURE_PARAMS = ("fpx", "fps")
SIGNED_READS = (re.compile(r"/api/claude/chat/image/[^/]+"),)
READS = ("GET", "HEAD")
OPEN = ("/api/window/key", "/api/health", "/api/version")
AGENT_PATHS = ("/mcp",)
AGENT_READS = ("/api/commands", "/api/capabilities")
GUARDED = "/api/"
SESSION_FILE = "window-session.json"


def _digest(value: str) -> bytes:
    return hashlib.sha256(value.encode("utf-8")).digest()


KEY = secrets.token_urlsafe(32)
SIGNING_KEY = secrets.token_bytes(32)
_CLAIM_GIVEN = os.environ.pop(CLAIM_ENV, "").strip()
CLAIM_CODE = _CLAIM_GIVEN or secrets.token_urlsafe(18)
STATE = {"claimed": False, "secondClaim": False}
_DIGESTS: dict[str, bytes] = {"key": _digest(KEY)}
_SESSION: dict[str, Path | None] = {"path": None}
TICKETS: dict[str, float] = {}


def stdout_mode() -> bool:
    return os.environ.get(STDOUT_ENV) == "1"


def _same(given, digest: bytes) -> bool:
    return isinstance(given, str) and bool(given) and hmac.compare_digest(_digest(given), digest)


def valid(value) -> bool:
    return _same(value, _DIGESTS["key"])


def canonical_query(query: str) -> str:
    from urllib.parse import parse_qsl

    pairs = sorted([k, v] for k, v in parse_qsl(query, keep_blank_values=True) if k not in SIGNATURE_PARAMS)
    return json.dumps(pairs, ensure_ascii=False, separators=(",", ":"))


def sign(path: str, exp: int, query: str = "") -> str:
    message = f"{int(exp)}\n{path}\n{canonical_query(query)}".encode("utf-8", "surrogatepass")
    digest = hmac.new(SIGNING_KEY, message, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


def signing_key() -> str:
    return base64.urlsafe_b64encode(SIGNING_KEY).decode("ascii").rstrip("=")


def _signed_read(scope, path: str) -> bool:
    if not any(rule.fullmatch(path) for rule in SIGNED_READS):
        return False
    from urllib.parse import parse_qs

    raw = scope.get("query_string", b"").decode("latin-1")
    query = parse_qs(raw, keep_blank_values=True)
    given_exp = (query.get(SIGNATURE_PARAMS[0]) or [""])[-1]
    given = (query.get(SIGNATURE_PARAMS[1]) or [""])[-1]
    if not given_exp.isascii() or not given_exp.isdigit() or len(given_exp) > 12 or not given or not given.isascii():
        return False
    exp, now = int(given_exp), time.time()
    if not (now <= exp <= now + SIGNED_MAX):
        return False
    try:
        raw_text = raw.encode("latin-1").decode("utf-8")
    except UnicodeDecodeError:
        return False
    return hmac.compare_digest(sign(path, exp, raw_text).encode("ascii"), given.encode("ascii"))


class HideSignatures(logging.Filter):
    PATTERN = re.compile(rf"([?&]{SIGNATURE_PARAMS[1]}=)[^&\s]*")

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple):
            record.args = tuple(self.PATTERN.sub(r"\1-", a) if isinstance(a, str) else a for a in record.args)
        return True


logging.getLogger("uvicorn.access").addFilter(HideSignatures())


def _save() -> None:
    target = _SESSION["path"]
    if target is None or not STATE["claimed"]:
        return
    record = {"key": _DIGESTS["key"].hex(), "mac": _record_mac(_DIGESTS["key"])}
    temp = target.with_name(f".{SESSION_FILE}.{secrets.token_hex(6)}")
    try:
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(record, handle)
        os.replace(temp, target)
    except OSError:
        temp.unlink(missing_ok=True)


def _record_mac(key_digest: bytes) -> str:
    return hmac.new(CLAIM_CODE.encode("utf-8"), b"formpath-window-session\n" + key_digest, hashlib.sha256).hexdigest()


def _private_file(target: Path) -> bool:
    st = os.lstat(target)
    if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1:
        return False
    if os.name == "nt":
        return True
    return st.st_uid == os.getuid() and stat.S_IMODE(st.st_mode) & 0o077 == 0


def restore(data: Path) -> bool:
    if not _CLAIM_GIVEN or stdout_mode():
        return False
    target = Path(data) / SESSION_FILE
    _SESSION["path"] = target
    try:
        if not _private_file(target):
            target.unlink(missing_ok=True)
            return False
        record = json.loads(target.read_text(encoding="utf-8"))
        key_digest = bytes.fromhex(record["key"])
        if len(key_digest) != 32 or not hmac.compare_digest(str(record["mac"]).encode("ascii"), _record_mac(key_digest).encode("ascii")):
            target.unlink(missing_ok=True)
            return False
        _DIGESTS["key"] = key_digest
    except (OSError, ValueError, KeyError, TypeError, AttributeError, UnicodeEncodeError):
        return False
    STATE["claimed"] = True
    return True


def require(request: Request) -> None:
    if not valid(request.headers.get(HEADER)):
        raise HTTPException(403, REFUSED)


def is_open(path: str) -> bool:
    return path in OPEN


def _under(path: str, prefixes) -> bool:
    return any(path == p or path.startswith(p + "/") for p in prefixes)


def is_agent_path(path: str) -> bool:
    return _under(path, AGENT_PATHS)


def claim_printable() -> bool:
    if stdout_mode():
        return False
    if os.environ.get(CLAIM_PRINT_ENV) == "1":
        return True
    try:
        return sys.stderr.isatty()
    except (AttributeError, ValueError):
        return False


def claim_line(base: str) -> str:
    return f"{CLAIM_LINE}{base}/#claim={CLAIM_CODE}"


def announce(base: str) -> bool:
    if not claim_printable():
        return False
    print(claim_line(base), file=sys.stderr, flush=True)
    return True


def code_matches(code) -> bool:
    return isinstance(code, str) and bool(code) and hmac.compare_digest(_digest(code), _digest(CLAIM_CODE))


def claim(code=None) -> str | None:
    if not code_matches(code):
        return None
    if STATE["claimed"]:
        STATE["secondClaim"] = True
        return None
    STATE["claimed"] = True
    _save()
    return KEY


def ticket() -> str:
    now = time.monotonic()
    for old in [t for t, at in TICKETS.items() if now - at > TICKET_LIFE]:
        TICKETS.pop(old, None)
    value = secrets.token_urlsafe(24)
    TICKETS[value] = now
    return value


def spend(value) -> bool:
    if not isinstance(value, str) or not value:
        return False
    at = TICKETS.pop(value, None)
    return at is not None and time.monotonic() - at <= TICKET_LIFE


def _headers(scope) -> dict[str, str]:
    return {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}


def bearer(headers: dict[str, str]) -> str | None:
    scheme, _, value = headers.get("authorization", "").partition(" ")
    return value.strip() if scheme.lower() == "bearer" and value.strip() else None


def _clean(path: str) -> str:
    parts = [p for p in path.split("/") if p not in ("", ".")]
    if ".." in parts:
        return ""
    return "/" + "/".join(parts) if parts else "/"


class WindowKeyGuard:
    def __init__(self, app, tab_token: Callable[[dict[str, str]], bool] | None = None) -> None:
        self.app = app
        self.tab_token = tab_token

    def caller(self, scope, path: str) -> str | None:
        from app.core import agent_key

        headers = _headers(scope)
        method = scope.get("method")
        if valid(headers.get(HEADER)):
            return "window"
        if is_agent_path(path):
            if agent_key.valid(bearer(headers)):
                return "agent"
            if self.tab_token is not None and self.tab_token(headers):
                return "tab"
            return None
        if method in READS and _signed_read(scope, path):
            return "window"
        if method in READS and _under(path, AGENT_READS) and agent_key.valid(bearer(headers)):
            return "agent"
        return None

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        method = scope.get("method")
        raw = str(scope.get("path", ""))
        path = _clean(raw)
        guarded = path == "" or path.startswith(GUARDED) or is_agent_path(path) or raw.startswith(GUARDED) or is_agent_path(raw)
        if method == "OPTIONS" or not guarded or (path == raw and is_open(path)):
            await self.app(scope, receive, send)
            return
        if path == raw:
            who = self.caller(scope, path)
        else:
            who = "window" if valid(_headers(scope).get(HEADER)) else None
        if who is not None:
            await self.app({**scope, "formpath_caller": who}, receive, send)
            return
        body = json.dumps({"detail": AGENT_REFUSED if is_agent_path(path) else REFUSED}).encode("utf-8")
        await send({"type": "http.response.start", "status": 403, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})
