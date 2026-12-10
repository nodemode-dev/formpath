import asyncio
import base64
import importlib
import os

import pytest

from app.core import files


def mcp():
    return importlib.import_module("app.routers.mcp")


def planned_what(tool, args):
    return mcp()._what(tool, args, mcp()._plan(tool, args))


def test_the_question_for_saving_names_the_file(tmp_path):
    target = tmp_path / "poster.fpth"
    assert planned_what("save_project", {"path": str(target)}) == f"save the project to {target}"


def test_the_question_for_exporting_says_it_replaces_a_file_already_there(tmp_path):
    target = tmp_path / "contract.pdf"
    target.write_bytes(b"kept")
    what = planned_what("export_file", {"path": str(target), "replace": True})
    assert str(target) in what and what.endswith("replacing the file already there")


@pytest.mark.parametrize("tool", ["open_file", "place_image"])
def test_the_question_for_reading_names_the_file(tmp_path, tool):
    target = tmp_path / "art.svg"
    target.write_text("<svg xmlns='http://www.w3.org/2000/svg'/>")
    assert str(target) in planned_what(tool, {"path": str(target)})


def test_the_question_escapes_unprintable_characters_and_shows_long_paths_in_full(tmp_path):
    what = planned_what("export_file", {"path": f"{tmp_path}/a‮b{'x' * 600}.svg"})
    assert "‮" not in what and "\\u{202e}" in what and "x" * 600 in what and what.endswith(".svg")


def test_the_question_without_a_path_names_the_tool():
    assert mcp()._what("export_file", {}) == "use export file"


def test_a_written_file_replaces_the_old_one_whole(tmp_path):
    target = tmp_path / "brand.fpth"
    target.write_bytes(b"old")
    os.chmod(target, 0o640)
    files.write_atomic(target, b"new")
    assert target.read_bytes() == b"new"
    assert os.stat(target).st_mode & 0o777 == 0o640
    assert sorted(p.name for p in tmp_path.iterdir()) == ["brand.fpth"]


def test_a_write_that_fails_part_way_leaves_the_old_file(tmp_path, monkeypatch):
    target = tmp_path / "brand.fpth"
    target.write_bytes(b"old")

    def broken(*_):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(files.os, "replace", broken)
    with pytest.raises(OSError):
        files.write_atomic(target, b"new")
    assert target.read_bytes() == b"old"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["brand.fpth"]


def test_writing_through_a_link_changes_the_linked_file(tmp_path):
    real = tmp_path / "real.svg"
    real.write_bytes(b"old")
    link = tmp_path / "link.svg"
    link.symlink_to(real)
    files.write_atomic(link, b"new")
    assert link.is_symlink() and real.read_bytes() == b"new"


def test_a_new_file_takes_the_next_free_name(tmp_path):
    first = files.write_new(tmp_path / "Image.png", b"one")
    second = files.write_new(tmp_path / "Image.png", b"two")
    assert first.name == "Image.png" and second.name == "Image 2.png"
    assert first.read_bytes() == b"one" and second.read_bytes() == b"two"


def test_an_agent_export_that_fails_part_way_leaves_the_old_file(tmp_path, monkeypatch):
    target = tmp_path / "contract.pdf"
    target.write_bytes(b"old")
    monkeypatch.setattr(files.os, "replace", lambda *_, **__: (_ for _ in ()).throw(OSError(28, "No space left on device")))
    out = {"structuredContent": {"data": base64.b64encode(b"new").decode()}}
    from app.services import agent_paths

    with pytest.raises(OSError):
        asyncio.run(mcp()._write(agent_paths.for_write(str(target)), out, True))
    assert target.read_bytes() == b"old"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["contract.pdf"]


WINDOW = {"origin": "http://localhost:5230"}


def window_write(client, folder, name, data, **extra):
    fields = {"folder": str(folder), "name": name, **extra}
    return client.post("/api/files/write", headers=WINDOW, data=fields, files={"file": (name, data)})


def test_the_window_can_ask_for_a_new_name_instead_of_replacing(client, tmp_path):
    first = window_write(client, tmp_path, "Image.png", b"one", unique="true")
    second = window_write(client, tmp_path, "Image.png", b"two", unique="true")
    assert first.status_code == 200 and second.status_code == 200, second.text
    assert first.json()["path"] == str(tmp_path / "Image.png")
    assert second.json()["path"] == str(tmp_path / "Image 2.png")
    assert (tmp_path / "Image.png").read_bytes() == b"one" and (tmp_path / "Image 2.png").read_bytes() == b"two"


def test_a_window_write_without_a_new_name_replaces_the_file_whole(client, tmp_path):
    (tmp_path / "logo.svg").write_bytes(b"old")
    r = window_write(client, tmp_path, "logo.svg", b"new")
    assert r.status_code == 200 and r.json()["path"] == str(tmp_path / "logo.svg")
    assert (tmp_path / "logo.svg").read_bytes() == b"new"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["logo.svg"]


def test_an_agent_write_to_a_link_is_refused(tmp_path):
    real = tmp_path / "contract.pdf"
    real.write_bytes(b"kept")
    link = tmp_path / "notes.pdf"
    link.symlink_to(real)
    with pytest.raises(ValueError, match="is a link"):
        mcp()._plan("export_file", {"path": str(link), "replace": True})


def test_the_question_names_the_real_folder_a_linked_folder_reaches(tmp_path):
    (tmp_path / "work").mkdir()
    (tmp_path / "alias").symlink_to(tmp_path / "work")
    (tmp_path / "work" / "brand.fpth").write_bytes(b"kept")
    what = planned_what("save_project", {"path": f"{tmp_path}/alias/brand.fpth", "replace": True})
    assert what == f"save the project to {tmp_path / 'work' / 'brand.fpth'}, replacing the file already there"


def test_a_parent_step_in_an_agent_path_is_refused(tmp_path):
    with pytest.raises(ValueError):
        mcp()._plan("save_project", {"path": f"{tmp_path}/work/../brand.fpth"})


def test_the_question_for_a_batch_names_the_output_folder(tmp_path):
    what = mcp()._what("actions", {"action": "batch", "folder": str(tmp_path / "in"), "out": str(tmp_path / "out"), "format": "png"})
    assert what == f"run an action in a batch and save the results into {tmp_path / 'out'}"


def test_the_question_for_a_batch_into_its_own_folder_says_it_replaces_the_files(tmp_path):
    what = mcp()._what("actions", {"action": "batch", "folder": str(tmp_path), "out": f"{tmp_path}/"})
    assert what.endswith("replacing the files there") and str(tmp_path) in what


def test_the_question_for_a_data_set_export_names_the_folder(tmp_path):
    assert mcp()._what("variables", {"action": "export", "folder": str(tmp_path)}) == f"write data set files into {tmp_path}"


@pytest.mark.parametrize("args", [{"action": "list"}, {"action": "batch"}, {"action": "batch", "out": ["/x"]}])
def test_the_question_for_actions_without_a_folder_names_the_tool(args):
    assert mcp()._what("actions", args) == "use actions"
