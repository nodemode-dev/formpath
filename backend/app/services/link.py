import logging
import os
import subprocess
import sys
from pathlib import Path

from app.core import config

VENDOR = config.BACKEND_DIR / "vendor"
if VENDOR.is_dir() and str(VENDOR) not in sys.path:
    sys.path.append(str(VENDOR))

try:
    import formlink
    from formlink import fastapi_routes
except ImportError:
    formlink = fastapi_routes = None

APP = "formpath"
NAME = "FormPath"
ACCEPTS = [("vector", ["svg", "fpth"]), ("picture", ["png", "tiff", "psd"])]
DOES = ["vector-edit"]
DEPTH = 5
STARTED: list[subprocess.Popen] = []
log = logging.getLogger("formpath")


def available() -> bool:
    return formlink is not None and not config.ANDROID


def announce() -> None:
    if not available():
        return
    try:
        formlink.announce(APP, NAME, config.VERSION, f"http://127.0.0.1:{config.port()}", ACCEPTS, DOES)
    except (formlink.LinkError, OSError) as exc:
        log.warning("other Form apps cannot see formpath: %s", exc)


def withdraw() -> None:
    if available():
        formlink.withdraw()


def _is_program(path: Path, app: str) -> bool:
    suffix = path.suffix.lower()
    if sys.platform == "darwin":
        return suffix == ".app" and path.is_dir()
    if not path.is_file():
        return False
    if sys.platform == "win32":
        return suffix == ".exe" and path.stem.lower() == app
    return os.access(path, os.X_OK) and (suffix == ".appimage" or path.stem.lower() == app)


def _program(folder: Path, app: str) -> list[str]:
    level = [folder]
    for _ in range(DEPTH):
        found = next((p for p in level if _is_program(p, app)), None)
        if found is not None:
            return ["/usr/bin/open", str(found)] if sys.platform == "darwin" else [str(found)]
        level = sorted(p for d in level if d.is_dir() and not d.is_symlink() for p in d.iterdir())
    raise LookupError(f"formpath found nothing to open in {folder}. Open the app yourself, then send again.")


def start(app: str) -> bool:
    """Opens an installed Form app that is not running, from the place FormPortal recorded. True when it was started."""
    found = next((a for a in formlink.apps() if a.app == app and a.app != APP), None)
    if found is None or (not found.running and found.path is None):
        raise LookupError(f"FormPortal has no install of {app} on this computer. Open the app yourself, then send again.")
    if found.running:
        return False
    argv = _program(found.path, app)
    env = {k: v for k, v in os.environ.items() if not k.startswith(("FORMPATH_", "_PYI", "_MEI")) and k not in ("APPDIR", "APPIMAGE", "OWD", "ARGV0")}
    if "LD_LIBRARY_PATH_ORIG" in env:
        env["LD_LIBRARY_PATH"] = env.pop("LD_LIBRARY_PATH_ORIG")
    elif getattr(sys, "frozen", False):
        env.pop("LD_LIBRARY_PATH", None)
    STARTED[:] = [p for p in STARTED if p.poll() is None]
    STARTED.append(subprocess.Popen(argv, env=env,cwd=str(Path.home()), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True))
    return True
