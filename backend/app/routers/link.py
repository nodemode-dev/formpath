from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.core import window_key
from app.services import link

router = APIRouter(tags=["link"])


class StartBody(BaseModel):
    app: str


@router.post("/api/link/start")
def start(request: Request, body: StartBody) -> dict:
    window_key.require(request)
    if not link.available():
        raise HTTPException(404, "Sending to other Form apps is not in this build.")
    try:
        return {"started": link.start(body.app)}
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except link.formlink.LinkError as exc:
        raise HTTPException(422, str(exc)) from None
    except OSError as exc:
        raise HTTPException(502, f"The app could not be opened: {exc.strerror or exc}. Open it yourself, then send again.") from None


if link.available():
    router.include_router(link.fastapi_routes.router(link.APP, guard=window_key.require))
