import contextlib
import os
import stat
import tempfile
from pathlib import Path

NEW_FILE_MODE = 0o644


def write_atomic(path: Path, data: bytes) -> Path:
    """Write data to path through a temporary file in the same folder, so an existing file is replaced whole or not at all."""
    target = Path(os.path.realpath(path)) if path.is_symlink() else path
    try:
        mode = stat.S_IMODE(target.stat().st_mode)
    except FileNotFoundError:
        mode = NEW_FILE_MODE
    fd, tmp = tempfile.mkstemp(dir=target.parent, prefix=f".{target.name}.", suffix=".part")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(tmp, mode)
        os.replace(tmp, target)
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(tmp)
        raise
    return path


def write_new(path: Path, data: bytes, limit: int = 10_000) -> Path:
    """Write data under path's name, or under 'name 2', 'name 3' and so on when a file already has that name."""
    stem, suffix = path.stem, path.suffix
    for n in range(1, limit + 1):
        target = path if n == 1 else path.with_name(f"{stem} {n}{suffix}")
        try:
            handle = open(target, "xb")
        except FileExistsError:
            continue
        try:
            with handle:
                handle.write(data)
        except BaseException:
            with contextlib.suppress(OSError):
                os.unlink(target)
            raise
        return target
    raise FileExistsError(f"Every name like {path.name} is taken in {path.parent}.")


def write_exclusive(path: Path, data: bytes) -> Path:
    """Write data to path only when nothing is there yet; FileExistsError otherwise, and a failed write leaves no file behind."""
    handle = open(path, "xb")
    try:
        with handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(path)
        raise
    return path
