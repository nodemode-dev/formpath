import json
import os
import re
import secrets
import stat
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from app.core import config

AGENT_FOLDER = "Agent"
FOLDERS_FILE = "agent-folders.json"
FOLDERS_MAX = 50
NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)
NOFOLLOW_ANY = getattr(os, "O_NOFOLLOW_ANY", 0)
CLOEXEC = getattr(os, "O_CLOEXEC", 0)
DIRECTORY = getattr(os, "O_DIRECTORY", 0)
F_GETPATH = 50
MAXPATHLEN = 1024
SCHEME = re.compile(r"[A-Za-z0-9+.\-]+[:,]")
DRIVE = re.compile(r"[A-Za-z]:\\")


class OutsideAgentFolders(PermissionError):
    pass


@dataclass(frozen=True)
class Target:
    given: Path
    real: Path
    dev: int
    ino: int
    folder: bool


def agent_dir() -> Path:
    folder = config.data_dir() / AGENT_FOLDER
    folder.mkdir(parents=True, exist_ok=True)
    if os.name != "nt":
        os.chmod(folder, 0o700)
    return folder


def _folders_file() -> Path:
    return config.data_dir() / FOLDERS_FILE


def _valid_folder(value) -> bool:
    return isinstance(value, str) and bool(value) and value == value.strip() and Path(value).is_absolute() and ".." not in Path(value).parts


def chosen() -> list[str]:
    try:
        raw = json.loads(_folders_file().read_text(encoding="utf-8")).get("folders")
    except (OSError, ValueError, AttributeError):
        return []
    return [x for x in raw if _valid_folder(x)][:FOLDERS_MAX] if isinstance(raw, list) else []


def set_chosen(raw) -> list[str]:
    if not isinstance(raw, list) or len(raw) > FOLDERS_MAX or not all(_valid_folder(x) for x in raw):
        raise ValueError(f"folders is a list of at most {FOLDERS_MAX} absolute folder paths")
    clean = list(dict.fromkeys(raw))
    target = _folders_file()
    temp = target.with_name(f".{FOLDERS_FILE}.{secrets.token_hex(6)}")
    try:
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump({"folders": clean}, handle)
        os.replace(temp, target)
    except OSError as exc:
        temp.unlink(missing_ok=True)
        raise ValueError(f"The agent folders could not be saved: {exc.strerror or exc}") from None
    return clean


def granted() -> list[Path]:
    return [agent_dir(), config.exports_dir(), *[Path(x) for x in chosen()]]


def real(path) -> Path:
    return Path(os.path.realpath(path))


def inside(path, folders: list[Path] | None = None) -> bool:
    target = real(path)
    for folder in folders if folders is not None else granted():
        try:
            target.relative_to(real(folder))
            return True
        except ValueError:
            continue
    return False


def scheme_like(raw: str) -> bool:
    return bool(SCHEME.match(raw)) and not DRIVE.match(raw)


def argument(raw) -> Path:
    if not isinstance(raw, str) or not raw:
        raise ValueError("Give a full path, for example /Users/you/Documents/poster.svg.")
    if raw != raw.strip():
        raise ValueError("The path starts or ends with white space; give the path exactly.")
    if raw.startswith("~"):
        raise ValueError("Give the full path without ~, for example /Users/you/Documents/poster.svg.")
    if scheme_like(raw):
        raise ValueError("Give a plain full path; formpath does not take a scheme or a prefix such as file: before it.")
    path = Path(raw)
    if not path.is_absolute():
        raise ValueError("Give a full path, for example /Users/you/Documents/poster.svg; a relative path is refused.")
    if ".." in path.parts:
        raise ValueError("The path has .. in it; give the full path without it.")
    return path


def for_read(raw) -> Target:
    given = argument(raw)
    target = real(given)
    try:
        st = os.stat(target)
    except OSError:
        raise ValueError(f"There is no file at {given}.") from None
    if not stat.S_ISREG(st.st_mode):
        raise ValueError(f"{given} is not a file.")
    return Target(given, target, st.st_dev, st.st_ino, False)


def for_write(raw) -> Target:
    given = argument(raw)
    if given.name in ("", ".", ".."):
        raise ValueError(f"{given} has no file name.")
    parent = real(given.parent)
    try:
        st = os.stat(parent)
    except OSError:
        raise ValueError(f"The folder {given.parent} does not exist: create it first, or choose another.") from None
    if not stat.S_ISDIR(st.st_mode):
        raise ValueError(f"The folder {given.parent} does not exist: create it first, or choose another.")
    final = parent / given.name
    if os.path.islink(final):
        raise ValueError(f"{given} is a link; formpath does not write through a link for an agent. Give the real path.")
    return Target(given, final, st.st_dev, st.st_ino, True)


def fd_path(fd: int) -> Path | None:
    if sys.platform == "darwin":
        import fcntl

        try:
            raw = fcntl.fcntl(fd, F_GETPATH, b"\0" * MAXPATHLEN)
        except OSError:
            return None
        return Path(os.fsdecode(raw.split(b"\0", 1)[0]))
    if sys.platform.startswith("linux"):
        try:
            return Path(os.readlink(f"/proc/self/fd/{fd}"))
        except OSError:
            return None
    return None


def _refused(why: str) -> OutsideAgentFolders:
    return OutsideAgentFolders(why)


def _changed(target: Target) -> OutsideAgentFolders:
    return _refused(f"{target.given} changed after the person was asked; formpath did not use it. Ask again.")


def read(target: Target, limit: int) -> bytes:
    fd = os.open(target.real, os.O_RDONLY | (NOFOLLOW_ANY or NOFOLLOW) | CLOEXEC)
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or (st.st_dev, st.st_ino) != (target.dev, target.ino):
            raise _changed(target)
        if st.st_nlink > 1:
            raise _refused(f"{target.given} has other names (a hard link), so formpath cannot tell where it really lives; agents may not read it. Copy it into formpath's Agent folder instead.")
        opened = fd_path(fd)
        if opened is not None and real(opened) != target.real:
            raise _changed(target)
        if st.st_size > limit:
            raise ValueError(f"{target.given.name} is larger than {limit // (1024 * 1024)} MB.")
        chunks, total = [], 0
        while True:
            chunk = os.read(fd, 1 << 20)
            if not chunk:
                break
            total += len(chunk)
            if total > limit:
                raise ValueError(f"{target.given.name} is larger than {limit // (1024 * 1024)} MB.")
            chunks.append(chunk)
        return b"".join(chunks)
    finally:
        os.close(fd)


def sibling(target: Target, name: str) -> Target | None:
    if not name or name != Path(name).name or name in (".", ".."):
        return None
    path = target.real.parent / name
    try:
        st = os.lstat(path)
    except OSError:
        return None
    if not stat.S_ISREG(st.st_mode):
        return None
    return Target(path, path, st.st_dev, st.st_ino, False)


def write(target: Target, data: bytes, replace: bool) -> Path:
    if not target.folder:
        raise _changed(target)
    from app.core import files

    return files.write_in((str(target.real.parent), target.dev, target.ino), target.real.name, data, replace)


HIDDEN = frozenset({"Cc", "Cf", "Zl", "Zp", "Co", "Cs", "Cn"})
HIDDEN_IN_PATHS = HIDDEN | {"Mn", "Mc", "Me"}


def shown(text: str, categories: frozenset = HIDDEN) -> str:
    return "".join(f"\\u{{{ord(ch):04x}}}" if unicodedata.category(ch) in categories else ch for ch in text)


def shown_path(path) -> str:
    return shown(str(path), HIDDEN_IN_PATHS)
