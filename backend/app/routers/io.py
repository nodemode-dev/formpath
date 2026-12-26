import re
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import Response

from app.core import config
from app.services import dwg, vectorimport

router = APIRouter(prefix="/api/io", tags=["io"])
SAFE = re.compile(r'[\\/:*?"<>|\x00-\x1f\x7f]+')
MAX = 512 * 1024 * 1024
NO_READER = ("Opening .cdr and .cmx drawings needs the drawing reader (vectorimport), which is not installed on this computer. "
             "Unpack it into the vectorimport folder in formpath's data folder, or set VECTORIMPORT_BIN to the program, then open the drawing again.")


def _local(request: Request) -> None:
    host = request.client.host if request.client else ""
    served = (request.headers.get("host") or "").rsplit(":", 1)[0].strip("[]")
    if host not in ("127.0.0.1", "::1", "localhost", "testclient") or served not in ("127.0.0.1", "localhost", "::1", "tauri.localhost"):
        raise HTTPException(status_code=403, detail="DWG conversion runs a program on this computer, so it only works from this computer.")


@router.get("/dwg/converters")
def dwg_converters(request: Request) -> dict:
    _local(request)
    return {"converters": dwg.converters()}


@router.post("/dwg/to-dxf")
def dwg_to_dxf(request: Request, file: UploadFile = File(...)) -> Response:
    _local(request)
    data = file.file.read()
    if len(data) > MAX:
        raise HTTPException(status_code=413, detail="The drawing is larger than 512 MiB.")
    try:
        dxf, used = dwg.to_dxf(data)
    except dwg.DwgError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return Response(dxf, media_type="application/dxf", headers={"X-Converter": used})


@router.post("/vector-import")
def vector_import(request: Request, name: str = Form("drawing.cdr"), file: UploadFile = File(...)) -> dict:
    _local(request)
    suffix = Path(name).suffix.lower()
    if suffix not in vectorimport.EXTENSIONS:
        raise HTTPException(status_code=422, detail="formpath reads .cdr and .cmx drawings here.")
    program = vectorimport.find(config.data_dir())
    if program is None:
        raise HTTPException(status_code=424, detail=NO_READER)
    data = file.file.read(MAX + 1)
    if len(data) > MAX:
        raise HTTPException(status_code=413, detail="The drawing is larger than 512 MiB.")
    with tempfile.TemporaryDirectory(prefix="formpath-drawing-", ignore_cleanup_errors=True) as tmp:
        source = Path(tmp) / f"drawing{suffix}"
        source.write_bytes(data)
        try:
            made = vectorimport.read_drawing(source, program=program)
        except vectorimport.VectorImportError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"pages": [{"svg": p.svg, "width": p.width, "height": p.height, "unit": p.unit} for p in made.pages], "warnings": made.warnings}


@router.post("/export")
def export(name: str = Form(...), file: UploadFile = File(...)) -> dict:
    clean = SAFE.sub("_", Path(name).name).strip(" .") or "export"
    data = file.file.read()
    if len(data) > MAX:
        raise HTTPException(status_code=413, detail="The export is larger than 512 MiB.")
    folder = config.exports_dir()
    target = folder / clean
    stem, suffix, n = target.stem, target.suffix, 1
    while target.exists():
        n += 1
        target = folder / f"{stem} {n}{suffix}"
    target.write_bytes(data)
    return {"path": str(target), "bytes": len(data)}
