import json
import re
import tempfile
import threading
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import Response

from app.core import config
from app.services import dwg, vectorimport

router = APIRouter(prefix="/api/io", tags=["io"])
SAFE = re.compile(r'[\\/:*?"<>|\x00-\x1f\x7f]+')
MAX = 512 * 1024 * 1024
INSTALLING = threading.Lock()
READER_RECORD =Path(vectorimport.__file__).with_name("vectorimport.json")
NO_READER = ("Opening .cdr and .cmx drawings needs the drawing reader, a small separate program that is not installed. "
             "Open the drawing from the formpath window, which offers to install it.")
NO_BUILD = ("There is no drawing reader for this kind of computer yet, so formpath cannot open .cdr and .cmx drawings here. "
            "If you built the vectorimport program yourself, set VECTORIMPORT_BIN to it.")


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


def _reader_record() -> dict | None:
    try:
        record = json.loads(READER_RECORD.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return record if vectorimport.triple() in record.get("targets", {}) else None


@router.post("/vector-import/install")
def install_vector_import(request: Request) -> dict:
    _local(request)
    record = _reader_record()
    if record is None:
        raise HTTPException(status_code=501, detail=NO_BUILD)
    with INSTALLING:
        if vectorimport.find(config.data_dir()) is None:
            try:
                vectorimport.install(record, config.data_dir())
            except vectorimport.VectorImportError as exc:
                raise HTTPException(status_code=502, detail=f"{exc} {exc.detail}".strip()) from exc
    return {"installed": True}


@router.post("/vector-import")
def vector_import(request: Request, name: str = Form("drawing.cdr"), file: UploadFile = File(...)) -> dict:
    _local(request)
    suffix = Path(name).suffix.lower()
    if suffix not in vectorimport.EXTENSIONS:
        raise HTTPException(status_code=422, detail="formpath reads .cdr and .cmx drawings here.")
    program = vectorimport.find(config.data_dir())
    if program is None:
        raise HTTPException(status_code=424, detail=NO_READER) if _reader_record() else HTTPException(status_code=501, detail=NO_BUILD)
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
