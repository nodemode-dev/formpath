from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import PlainTextResponse

from app.core import config, window_key

router = APIRouter(tags=["system"])


@router.post("/window/key")
async def claim_window_key(request: Request) -> dict:
    if window_key.stdout_mode():
        raise HTTPException(404, "Not Found")
    if not window_key.STATE["claimed"] and not window_key.claim_printable():
        raise HTTPException(404, window_key.CLAIM_CLOSED)
    try:
        body = await request.json()
    except ValueError:
        body = {}
    code = body.get("code") if isinstance(body, dict) else None
    key = window_key.claim(code)
    if key is None:
        if window_key.STATE["claimed"] and window_key.code_matches(code):
            raise HTTPException(409, "Another window already holds this engine's window key; use that window, or restart formpath")
        raise HTTPException(403, window_key.CLAIM_CLOSED)
    return {"key": key}


@router.post("/window/ticket")
def window_ticket(request: Request) -> dict:
    window_key.require(request)
    return {"ticket": window_key.ticket()}


@router.post("/window/signing-key")
def window_signing_key(request: Request) -> dict:
    window_key.require(request)
    return {"key": window_key.signing_key(), "params": list(window_key.SIGNATURE_PARAMS), "max": window_key.SIGNED_MAX}


@router.get("/agents/folders")
def agent_folders(request: Request) -> dict:
    window_key.require(request)
    from app.services import agent_paths

    return {"folders": [str(p) for p in agent_paths.granted()], "chosen": agent_paths.chosen()}


@router.post("/agents/folders")
async def set_agent_folders(request: Request) -> dict:
    window_key.require(request)
    from app.services import agent_paths

    try:
        body = await request.json()
    except ValueError:
        body = {}
    try:
        return {"folders": agent_paths.set_chosen(body.get("folders") if isinstance(body, dict) else None)}
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from None


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


NOTICES_CAP = 16 * 1024 * 1024


@router.get("/notices", response_class=PlainTextResponse)
def notices() -> PlainTextResponse:
    try:
        with open(config.notices_path(), encoding="utf-8") as handle:
            text = handle.read(NOTICES_CAP + 1)
    except OSError:
        raise HTTPException(404, "The third-party notices are not in this build") from None
    if len(text) > NOTICES_CAP:
        raise HTTPException(500, "The third-party notices file is larger than expected")
    return PlainTextResponse(text, headers={"Cache-Control": "no-store"})


@router.get("/version")
def version() -> dict:
    return {"name": config.APP_NAME, "version": config.VERSION}


@router.get("/capabilities")
def capabilities() -> dict:
    return {
        "name": config.APP_NAME,
        "version": config.VERSION,
        "desktop": config.is_desktop(),
        "dataDir": str(config.data_dir()),
        "libraryDir": str(config.projects_dir()),
        "fonts": True,
        "secondWindowClaim": window_key.STATE["secondClaim"],
    }
