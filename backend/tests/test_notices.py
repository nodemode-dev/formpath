import importlib.util
import sys
from pathlib import Path

import pytest

SETUP = Path(__file__).resolve().parents[2] / "setup"


@pytest.fixture(scope="module")
def notices():
    sys.path.insert(0, str(SETUP))
    try:
        spec = importlib.util.spec_from_file_location("formpath_notices_test", SETUP / "notices.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        yield module
    finally:
        sys.path.remove(str(SETUP))


def test_the_engine_serves_the_third_party_notices(client):
    res = client.get("/api/notices")
    assert res.status_code == 200 and res.headers["content-type"].startswith("text/plain")
    for line in ("runtime: python ", "python: fastapi 0.141.1", "python: pywinpty 3.0.5", "npm: paper 0.12.18", "crate: tauri ", "vendored: harfbuzz "):
        assert line in res.text


def test_missing_notices_are_reported_not_invented(client, tmp_path, monkeypatch):
    from app.core import config

    monkeypatch.setattr(config, "notices_path", lambda: tmp_path / "none.txt")
    assert client.get("/api/notices").status_code == 404


def test_the_notices_cover_everything_that_ships(notices):
    assert notices.check() == []


def test_the_check_names_what_has_no_notice(notices, tmp_path, monkeypatch):
    sections = [s for s in notices.parse(Path(notices.OUT).read_text(encoding="utf-8")) if s.name not in ("paper", "fastapi")]
    out = tmp_path / "THIRD-PARTY-NOTICES.txt"
    out.write_text(notices.render(sections), encoding="utf-8")
    monkeypatch.setattr(notices, "OUT", str(out))
    problems = notices.check()
    assert "npm paper 0.12.18 ships but has no notice" in problems
    assert any(p.startswith("python fastapi 0.141.1 is pinned") for p in problems)


def test_every_section_carries_a_licence_text_or_says_why_not(notices):
    for section in notices.parse(Path(notices.OUT).read_text(encoding="utf-8")):
        assert section.licence and section.source
        assert section.files or section.note, f"{section.kind} {section.name}"
        assert all(body.strip() for _name, body in section.files), f"{section.kind} {section.name}"


def test_parse_keeps_every_section_and_text(notices):
    text = Path(notices.OUT).read_text(encoding="utf-8")
    sections = notices.parse(text)
    assert len(sections) == sum(1 for line in text.split("\n") if notices.HEADER_LINE.match(line))
    again = notices.parse(notices.render(sections))
    assert [(s.kind, s.name, s.version, [b.strip() for _n, b in s.files]) for s in again] == \
        [(s.kind, s.name, s.version, [b.strip() for _n, b in s.files]) for s in sorted(sections, key=lambda s: (notices.KIND_ORDER[s.kind], s.name, s.version))]


def test_an_extra_named_in_the_requirements_is_followed(notices):
    assert "standard" in notices.requirement_extras()["uvicorn"]
    assert notices._wanted('httptools>=0.6.3; extra == "standard"', {"standard"}) == "httptools"
    assert notices._wanted('httptools>=0.6.3; extra == "standard"', set()) is None
    assert notices._wanted('pywinpty; sys_platform == "win32"', set()) == "pywinpty"


def test_crates_published_without_a_licence_file_carry_the_kept_texts(notices):
    kept = {s.name + "-" + s.version: s for s in notices.parse(Path(notices.OUT).read_text(encoding="utf-8"))
            if s.kind == "crate" and "notices_texts/crates/" in s.note}
    folders = sorted(p.name for p in (SETUP / "notices_texts" / "crates").iterdir() if (p / "SOURCE.txt").is_file())
    assert folders and sorted(kept) == folders
    for name, section in kept.items():
        assert section.files and f"crates/{name}/SOURCE.txt" in section.note
        assert " at " in section.note or "reconstructed from the SPDX" in section.note
