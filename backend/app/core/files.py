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


NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)
CLOEXEC = getattr(os, "O_CLOEXEC", 0)
DIRECTORY = getattr(os, "O_DIRECTORY", 0)


def _open_folder(folder: tuple[str, int, int]) -> int:
    path, dev, ino = folder
    fd = os.open(path, os.O_RDONLY | DIRECTORY | NOFOLLOW | CLOEXEC)
    st = os.fstat(fd)
    if not stat.S_ISDIR(st.st_mode) or (st.st_dev, st.st_ino) != (dev, ino):
        os.close(fd)
        raise PermissionError(f"The folder {path} changed after the person was asked; nothing was written.")
    return fd


def write_in(folder: tuple[str, int, int], name: str, data: bytes, replace: bool) -> Path:
    """Write data as name inside the folder whose identity was checked when the person was asked: through the folder's descriptor, never through a link at the name, and never over an existing file unless replace."""
    if os.name == "nt":
        target = Path(folder[0]) / name
        return write_atomic(target, data) if replace else write_exclusive(target, data)
    if os.sep in name or (os.altsep and os.altsep in name) or name in ("", ".", ".."):
        raise OSError(f"{name} is not a file name.")
    dfd = _open_folder(folder)
    part = f".{name[:60]}.{os.getpid()}.{os.urandom(6).hex()}.part"
    try:
        fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_EXCL | NOFOLLOW | CLOEXEC, NEW_FILE_MODE, dir_fd=dfd)
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        if replace:
            try:
                st = os.stat(name, dir_fd=dfd, follow_symlinks=False)
                if stat.S_ISDIR(st.st_mode):
                    raise IsADirectoryError(f"{name} is a folder.")
                if stat.S_ISREG(st.st_mode) and st.st_nlink > 1:
                    raise PermissionError(f"{name} has other names (a hard link); formpath does not replace it for an agent.")
            except FileNotFoundError:
                pass
            os.replace(part, name, src_dir_fd=dfd, dst_dir_fd=dfd)
        else:
            os.link(part, name, src_dir_fd=dfd, dst_dir_fd=dfd, follow_symlinks=False)
        return Path(folder[0]) / name
    finally:
        try:
            os.unlink(part, dir_fd=dfd)
        except OSError:
            pass
        os.close(dfd)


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
