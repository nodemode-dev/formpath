import logging
import os
import socket
import threading
import time
from pathlib import Path

START_LIMIT = 90.0
_HELD: dict = {}


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def _environment(home: str, dist: str, port: int) -> Path:
    data = Path(home) / "Formpath"
    os.environ["HOME"] = home
    os.environ["FORMPATH_DATA_DIR"] = str(data)
    os.environ["FORMPATH_PORT"] = str(port)
    os.environ["FORMPATH_PLATFORM"] = "android"
    os.environ["FORMPATH_DESKTOP"] = "1"
    os.environ["FORMPATH_CORS_ORIGINS"] = f"http://127.0.0.1:{port}"
    if dist and os.path.isfile(os.path.join(dist, "index.html")):
        os.environ["FORMPATH_DIST"] = dist
    return data


def start(home: str, key: bytes, notices: str = "", dist: str = "") -> str:
    """Starts the engine on a free loopback port and answers its address and window key, one per line. `key` is the data
    key FormSecretKey unwrapped with the Android Keystore; saved provider keys are sealed with it and with nothing else."""
    if _HELD.get("address"):
        return _HELD["address"]
    here = Path(__file__).resolve().parent
    port = _free_port()
    data = _environment(home, dist or str(here / "formpath_dist"), port)
    if notices or (here / "THIRD-PARTY-NOTICES.txt").is_file():
        os.environ["FORMPATH_NOTICES"] = notices or str(here / "THIRD-PARTY-NOTICES.txt")

    from app.core import form_secrets

    form_secrets.configure("formpath", data, android_key=bytes(key))

    import uvicorn

    from app.core import runtime, window_key
    from app.main import app
    from app.services import llm

    try:
        runtime.start_logging(data)
    except OSError:
        pass
    log = logging.getLogger("formpath")
    try:
        llm.open_keys()
    except form_secrets.SecretsError as err:
        raise RuntimeError(f"formpath cannot open its saved keys: {err}") from None
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, loop="asyncio", http="h11", ws="wsproto",
                                           lifespan="on", log_level="info", access_log=False))
    failure: list[BaseException] = []

    def serve() -> None:
        try:
            server.run()
        except BaseException as err:
            failure.append(err)
            log.exception("the engine stopped on an error")

    thread = threading.Thread(target=serve, name="formpath-engine", daemon=True)
    thread.start()
    deadline = time.monotonic() + START_LIMIT
    while not server.started:
        if failure or not thread.is_alive():
            raise RuntimeError(f"the engine stopped before it served: {failure[0] if failure else 'no reason given'}")
        if time.monotonic() > deadline:
            raise RuntimeError(f"the engine did not start within {int(START_LIMIT)} seconds")
        time.sleep(0.05)
    log.info("android engine serving on 127.0.0.1:%s with data in %s", port, data)
    _HELD.update(server=server, thread=thread, address=f"http://127.0.0.1:{port}\n{window_key.KEY}")
    return _HELD["address"]


def stop() -> None:
    server = _HELD.get("server")
    if server is not None:
        server.should_exit = True


def wait() -> None:
    thread = _HELD.get("thread")
    if thread is not None:
        thread.join()
    _HELD.pop("address", None)
