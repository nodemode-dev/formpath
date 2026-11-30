import glob
import json
import os
import subprocess
import tomllib
from typing import Dict, List, Optional, Tuple

ROOT_CRATE = "formpath"
LICENCE_PREFIXES = ("LICENSE", "LICENCE", "COPYING", "NOTICE", "COPYRIGHT", "UNLICENSE", "AUTHORS")
Crate = Tuple[str, str]


def locked_crates(tauri_dir: str) -> List[Crate]:
    with open(os.path.join(tauri_dir, "Cargo.lock"), "rb") as handle:
        packages = tomllib.load(handle)["package"]
    versions: Dict[str, List[str]] = {}
    for package in packages:
        versions.setdefault(package["name"], []).append(package["version"])
    by_key = {(p["name"], p["version"]): p for p in packages}
    root = next(p for p in packages if p["name"] == ROOT_CRATE)
    seen, queue = set(), [(root["name"], root["version"])]
    while queue:
        key = queue.pop()
        for spec in by_key[key].get("dependencies", []):
            dep = _dependency(spec, versions)
            if dep not in seen:
                seen.add(dep)
                queue.append(dep)
    return sorted(crate for crate in seen if "source" in by_key[crate])


def _dependency(spec: str, versions: Dict[str, List[str]]) -> Crate:
    parts = spec.split(" ")
    if len(parts) >= 2:
        return parts[0], parts[1]
    return parts[0], versions[parts[0]][0]


def cargo_metadata(tauri_dir: str, offline: bool) -> Dict[Crate, dict]:
    cargo = os.environ.get("CARGO", "cargo")
    command = [cargo, "metadata", "--format-version", "1", "--locked"] + (["--offline"] if offline else [])
    try:
        done = subprocess.run(command, cwd=tauri_dir, capture_output=True, text=True, check=True, timeout=900)
    except (OSError, subprocess.SubprocessError):
        return {}
    return {(p["name"], p["version"]): p for p in json.loads(done.stdout)["packages"]}


def _source_roots() -> List[str]:
    home = os.environ.get("CARGO_HOME", os.path.join(os.path.expanduser("~"), ".cargo"))
    extra = [d for d in os.environ.get("NOTICES_CRATE_SRC", "").split(os.pathsep) if d]
    return [*glob.glob(os.path.join(home, "registry", "src", "*")), *extra]


def _registry_manifest(crate: Crate) -> Optional[str]:
    for root in _source_roots():
        path = os.path.join(root, f"{crate[0]}-{crate[1]}", "Cargo.toml")
        if os.path.isfile(path):
            return path
    return None


def _from_manifest(path: str) -> dict:
    with open(path, "rb") as handle:
        package = tomllib.load(handle).get("package", {})
    return {"license": package.get("license"), "license_file": package.get("license-file"),
            "repository": package.get("repository"), "manifest_path": path}


def describe(crate: Crate, metadata: Dict[Crate, dict]) -> dict:
    meta = metadata.get(crate)
    if meta is None:
        manifest = _registry_manifest(crate)
        meta = _from_manifest(manifest) if manifest else {}
    folder = os.path.dirname(meta["manifest_path"]) if meta.get("manifest_path") else None
    files = _licence_files(folder, meta.get("license_file")) if folder and os.path.isdir(folder) else []
    return {
        "licence": meta.get("license") or ("see licence file" if meta.get("license_file") else "unknown here"),
        "source": meta.get("repository") or f"https://crates.io/crates/{crate[0]}/{crate[1]}",
        "files": files,
        "state": "files" if files else ("no-files" if folder and os.path.isdir(folder) else "missing"),
    }


def _licence_files(folder: str, named: Optional[str]) -> List[Tuple[str, str]]:
    names = sorted(name for name in os.listdir(folder) if name.upper().startswith(LICENCE_PREFIXES)
                   and os.path.isfile(os.path.join(folder, name)))
    if named and named not in names and os.path.isfile(os.path.join(folder, named)):
        names.append(named)
    files = []
    for name in names:
        with open(os.path.join(folder, name), "r", encoding="utf-8", errors="replace") as handle:
            files.append((name, handle.read()))
    return files


# Crates published without a licence file: the upstream texts (or a text reconstructed from the SPDX list) are kept
# under setup/notices_texts/crates/<name>-<version>/, with a SOURCE.txt saying where each file came from.
TEXTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "notices_texts", "crates")
SOURCE_FILE = "SOURCE.txt"


def kept_texts(crate: Crate) -> Optional[Tuple[List[Tuple[str, str]], str]]:
    folder = os.path.join(TEXTS, f"{crate[0]}-{crate[1]}")
    source_path = os.path.join(folder, SOURCE_FILE)
    if not os.path.isfile(source_path):
        return None
    files = []
    for name in sorted(os.listdir(folder)):
        if name != SOURCE_FILE and os.path.isfile(os.path.join(folder, name)):
            with open(os.path.join(folder, name), "r", encoding="utf-8") as handle:
                files.append((name, handle.read()))
    with open(source_path, "r", encoding="utf-8") as handle:
        source = handle.read().split("\n")
    return files, _kept_note(source, os.path.relpath(source_path, os.path.dirname(os.path.dirname(TEXTS))))


def _field(lines: List[str], key: str) -> List[str]:
    return [line[len(key):].strip() for line in lines if line.startswith(key)]


def _kept_note(source: List[str], where: str) -> str:
    lead = "The published crate carries no licence file; "
    if source and source[0].startswith("reconstructed"):
        licence = ", ".join(_field(source, "Declared licence:"))
        standard = ", ".join(_field(source, "Standard text:"))
        return (f"{lead}none exists upstream, so its text is reconstructed from the SPDX {licence} text ({standard}) "
                f"(see setup/{where}).")
    repo = ", ".join(_field(source, "Repository:"))
    refs = ", ".join(dict.fromkeys(_field(source, "Ref:")))
    return f"{lead}its licence texts are the upstream files from {repo} at {refs} (see setup/{where})."
