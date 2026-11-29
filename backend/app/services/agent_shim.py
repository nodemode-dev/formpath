from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

LIMIT = 16384
BATCH = (".cmd", ".bat")
ALLOWED_SETS = {"dp0", "_prog", "pathext"}
UNSAFE = re.compile(r'[\x00-\x1f\x7f"%^&|<>!()]')
NEVER = re.compile(r'[\x00-\x1f\x7f%!]')
CMD_SPECIAL = frozenset('^&|<>()')


def windows(platform: str | None = None) -> bool:
    return (platform or sys.platform).startswith("win")


def through_cmd(cmd: list, platform: str | None = None) -> bool:
    return bool(cmd) and windows(platform) and str(cmd[0]).rstrip(" .").lower().endswith(BATCH)


def plain(text: str) -> bool:
    return not UNSAFE.search(text)


def _exposed(line: str) -> bool:
    quoted = False
    for ch in line:
        if ch == '"':
            quoted = not quoted
        elif not quoted and ch in CMD_SPECIAL:
            return True
    return False


def cmd_safe(words: list) -> bool:
    """Whether every word reaches the program unchanged through cmd.exe /c. %, ! and control characters never do. cmd's own
    characters are kept only between quotes, read as cmd reads the line subprocess builds, and also as it reads it after
    taking off the first and last quote, which cmd /c does to most lines that start with one."""
    words = [str(w) for w in words]
    if any(NEVER.search(w) for w in words):
        return False
    line = subprocess.list2cmdline(words)
    readings = [line]
    if line.startswith('"'):
        last = line.rindex('"')
        readings.append(line[1:last] + line[last + 1:])
    return not any(_exposed(r) for r in readings)


def refusal(cmd: list, platform: str | None = None) -> str | None:
    if not through_cmd(cmd, platform) or cmd_safe(cmd):
        return None
    return (f"{cmd[0]} starts through the Windows command interpreter, which would change part of its command line (%, !, a line "
            "break, or ^ & | < > ( ) outside quotes). Reinstall it so it starts directly, or use a folder without those characters.")


def _local(folder: Path, rel: str) -> Path:
    return folder.joinpath(*[p for p in rel.replace("/", "\\").split("\\") if p])


def npm_target(shim: str | os.PathLike, search_path: str | None = None) -> list[str] | None:
    try:
        data = Path(shim).read_bytes()
        text = data.decode("utf-8") if len(data) <= LIMIT else ""
    except (OSError, UnicodeDecodeError):
        return None
    if text.count("%*") != 1 or any(name.lower() not in ALLOWED_SETS for name in re.findall(r'^\s*@?SET\s+"?([^=\s"]+)=', text, re.I | re.M)):
        return None
    folder = Path(shim).parent
    direct = re.search(r'^"%dp0%\\([^"%]+)"\s+%\*\s*$', text, re.M)
    if direct:
        target = _local(folder, direct.group(1))
        return [str(target)] if target.suffix.lower() in (".exe", ".com") and target.is_file() else None
    run = re.search(r'"%_prog%"\s+(?P<args>[^"%]*?)\s*"%dp0%\\(?P<target>[^"%]+)"\s+%\*\s*$', text, re.M)
    near = re.search(r'^IF EXIST "%dp0%\\([^"%\\]+\.exe)"\s*\(\s*$', text, re.I | re.M)
    named = re.search(r'^\s*SET "_prog=([^"%\\/]+)"\s*$', text, re.I | re.M)
    if not (run and near and named) or not plain(run.group("args")):
        return None
    script = _local(folder, run.group("target"))
    local = folder / near.group(1)
    prog = str(local) if local.is_file() else shutil.which(named.group(1), path=search_path)
    if not prog or prog.lower().endswith(BATCH) or not script.is_file():
        return None
    return [prog, *run.group("args").split(), str(script)]


def unshim(cmd: list, search_path: str | None = None, platform: str | None = None) -> list[str]:
    words = [str(c) for c in cmd]
    if not through_cmd(words, platform):
        return words
    real = npm_target(words[0], search_path)
    return real + words[1:] if real else words
