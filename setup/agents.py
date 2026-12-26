#!/usr/bin/env python3
"""./formpath agents: drawing in formpath from Claude Code, Codex, Cursor, Antigravity and OpenCode.

  sync [--check]            write agents/manifest.json, generate the harness skill's tool reference from the engine's MCP catalogue and mirror the
                            harness and skillset skills from .claude/skills to .agents/skills (Codex, Cursor);
                            --check: exit 1 if drifted
  install [--dry-run] [claude|codex|cursor|antigravity|opencode ...]
                            set them up for this user account (all by default): the MCP server (./formpath mcp at
                            this folder's absolute path) and the harness skill; files backed up before changing;
                            running it again changes nothing. Antigravity gets the MCP server only, in
                            ~/.gemini/config/mcp_config.json; OpenCode gets it under mcp.servers in
                            ~/.config/opencode/opencode.json and reads the skill from ~/.agents/skills; a server named
                            formpath that formpath did not write is left alone
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "agents" / "manifest.json"
APP = "formpath"
DOCK = {"present": True, "positions": ["bottom", "right"], "tabs": ["chat", "claude", "codex", "cursor", "antigravity", "grok", "opencode", "ollama", "shell"]}
DOCK_DIR = ROOT / "frontend" / "src" / "dock"
ENGINE_FACTS = """
import json
from app.main import app
from app.routers import mcp
print(json.dumps({
    "tools": [t["name"] for t in mcp.TOOLS],
    "read_only": [t["name"] for t in mcp.TOOLS if t["annotations"]["readOnlyHint"]],
    "approval_gated": list(mcp.APPROVAL_GATED),
    "http": "post" in app.openapi().get("paths", {}).get("/mcp", {}),
}))
"""
NAME = "formpath-harness"
SKILL = ROOT / ".claude" / "skills" / NAME
MIRRORED = (NAME, "formpath-skillset")
LAUNCH = str(ROOT / ("formpath.bat" if os.name == "nt" else "formpath"))
GROUPS = [
    ("Look", {"get_document", "get_image", "get_svg", "get_object"}),
    ("Files and documents", {"new_document", "open_file", "save_project", "export_file", "switch_document", "place_image", "links", "form_apps", "send_to_app", "document_setup"}),
    ("Selecting", {"select", "select_same", "select_similar"}),
    ("Drawing", {"draw_path", "draw_shape", "edit_shape", "add_text", "edit_anchors", "add_dimension", "perspective"}),
    ("Paint and appearance", {"set_paint", "set_stroke", "set_appearance", "add_swatch", "swatch_library", "swatch_group", "color_harmony", "graphic_style"}),
    ("Objects and layers", {"set_object", "arrange", "group", "compound_path", "attributes", "clipping_mask", "opacity_mask", "delete_objects", "duplicate_objects", "add_layer", "set_layer", "delete_layer", "move_to_layer", "layer_action"}),
    ("Transform and align", {"transform", "align", "puppet_warp"}),
    ("Path operations", {"pathfinder", "path_operation", "shape_builder", "shaper"}),
    ("Effects and live objects", {"apply_effect", "three_d", "expand", "make_blend", "envelope", "repeat", "symbol", "symbolism", "apply_brush", "new_brush", "brush_library", "image_trace", "live_paint", "intertwine", "gradient_mesh", "make_pattern", "edit_pattern", "recolor"}),
    ("Colour management", {"list_color_profiles", "set_color_settings", "convert_to_profile", "proof_colors"}),
    ("Artboards", {"artboard"}),
    ("Type", {"set_text", "text_flow", "text_style", "find_font", "create_outlines", "retype"}),
    ("Generative", {"generative_shape_fill", "generate_patterns", "text_to_vector", "generative_recolor"}),
    ("Graphs and data", {"graph", "variables"}),
    ("Commands", {"list_commands", "run_command", "actions"}),
    ("History", {"undo", "redo"}),
]


def tools_reference() -> str:
    sys.path.insert(0, str(ROOT / "backend"))
    from app.routers.mcp import TOOLS
    out = ["# formpath tools", "", "Generated from the engine's catalogue by `./formpath agents sync`; do not edit by hand.", "", "## Contents", ""]
    listed = set()
    for title, names in GROUPS:
        here = [t["name"] for t in TOOLS if t["name"] in names]
        listed.update(here)
        if here:
            out.append(f"- {title}: " + ", ".join(f"`{n}`" for n in here))
    rest = [t["name"] for t in TOOLS if t["name"] not in listed]
    if rest:
        out.append("- Other: " + ", ".join(f"`{n}`" for n in rest))
    out.append("")
    for t in TOOLS:
        a = t["annotations"]
        marks = [m for m, on in (("read-only", a["readOnlyHint"]), ("replaces or removes", a["destructiveHint"]), ("reaches outside this computer", a["openWorldHint"])) if on]
        out += [f"## {t['name']}", "", t["description"], ""]
        props, required = t["inputSchema"]["properties"], set(t["inputSchema"]["required"])
        for k, v in props.items():
            kind = v.get("type", "any")
            if isinstance(kind, list):
                kind = " or ".join(kind)
            kind += f" ({' | '.join(map(str, v['enum']))})" if "enum" in v else ""
            extra = "; ".join(x for x in (("required" if k in required else ""), (f"default {json.dumps(v['default'])}" if "default" in v else ""), v.get("description", "")) if x)
            out.append(f"- `{k}`: {kind}" + (f"; {extra}" if extra else ""))
        if not props:
            out.append("- no parameters")
        if marks:
            out += ["", "Note: " + ", ".join(marks) + "."]
        out.append("")
    return "\n".join(out)


COVERS = re.compile(r"(Covers ([^.]*?) and )(\d+)( more tools\.)")


def description_wanted(text: str) -> str:
    sys.path.insert(0, str(ROOT / "backend"))
    from app.routers.mcp import TOOLS
    found = COVERS.search(text)
    if found is None:
        return text
    named = len(found.group(2).split(", "))
    return text[:found.start(3)] + str(len(TOOLS) - named) + text[found.end(3):]


def commands_reference() -> str | None:
    path = Path(os.environ.get("FORMPATH_DATA_DIR") or str(Path.home() / "Formpath")).expanduser() / "commands-catalogue.json"
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    entries = data if isinstance(data, list) else data.get("commands", [])
    out = ["# formpath commands", "", "Generated from the engine's stored catalogue by `./formpath agents sync`; do not edit by hand.", ""]
    groups: dict = {}
    for e in entries:
        if e.get("kind", "command") == "command":
            groups.setdefault(e.get("group", "Other"), []).append(e)
    for g in sorted(groups):
        out += [f"## {g}", ""]
        for e in sorted(groups[g], key=lambda x: x["id"]):
            line = f"- `{e['id']}` ({e.get('path', e.get('label', ''))}): {e.get('description', '')}"
            if e.get("when"):
                line += f" {e['when']}"
            out.append(line)
        out.append("")
    return "\n".join(out)


def _files(folder: Path) -> dict:
    return {str(p.relative_to(folder)): p.read_bytes() for p in sorted(folder.rglob("*")) if p.is_file()}


def engine_facts() -> dict:
    with tempfile.TemporaryDirectory(prefix="formpath-manifest-") as scratch:
        env = {**os.environ, "FORMPATH_DATA_DIR": scratch, "PYTHONDONTWRITEBYTECODE": "1"}
        done = subprocess.run([sys.executable, "-c", ENGINE_FACTS], cwd=ROOT / "backend", env=env, capture_output=True, text=True)
    if done.returncode != 0:
        raise RuntimeError("cannot read the MCP registry from the engine code (install backend/requirements.txt, then run again): " + (done.stderr.strip().splitlines() or ["no output"])[-1])
    return json.loads(done.stdout.strip().splitlines()[-1])


def skill_entries() -> list[dict]:
    base = ROOT / ".claude" / "skills"
    out = []
    for folder in sorted(p for p in base.iterdir() if (p / "SKILL.md").is_file()) if base.is_dir() else []:
        subs = folder / "sub-skills"
        names = sorted(p.name for p in subs.iterdir() if (p / "SUB-SKILL.md").is_file()) if subs.is_dir() else []
        out.append({"name": folder.name, "sub_skills": names})
    return out


def packaged_launch() -> dict:
    bins = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))["bundle"]["externalBin"]
    entry = (ROOT / "backend" / "formpath_engine.py").read_text(encoding="utf-8")
    engine = next((Path(b).name for b in bins if Path(b).name == f"{APP}-engine"), None)
    return {"launch": {"binary": engine, "args": ["run", "mcp"]}} if engine and "engine_start.prepare()" in entry else {}


def manifest_text() -> str:
    facts = engine_facts()
    transports = (["stdio"] if (ROOT / "setup" / "mcp_stdio.py").is_file() else []) + (["http"] if facts["http"] else [])
    body = {
        "format": "form-agent-manifest",
        "version": 1,
        "app": APP,
        "mcp": {"tools": facts["tools"], "read_only": facts["read_only"], "approval_gated": facts["approval_gated"], "transports": transports, **packaged_launch()},
        "skills": skill_entries(),
        "dock": DOCK,
        "extensions": None,
    }
    return json.dumps(body, indent=2) + "\n"


def manifest_drift() -> bool:
    return not MANIFEST.is_file() or MANIFEST.read_text(encoding="utf-8") != manifest_text()


def dock_problems(folder: Path = DOCK_DIR) -> list[str]:
    listed = folder / "MANIFEST.json"
    try:
        files = json.loads(listed.read_text(encoding="utf-8"))["files"]
    except (OSError, ValueError, KeyError):
        return [f"{listed}: missing or unreadable"]
    out = []
    for name, digest in sorted(files.items()):
        path = folder / name
        if not path.is_file():
            out.append(f"{path}: missing")
        elif hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            out.append(f"{path}: differs from MANIFEST.json (copy it again from FormVis; this folder is never edited here)")
    for path in sorted(folder.iterdir()):
        if path.name != "MANIFEST.json" and path.name not in files:
            out.append(f"{path}: not in MANIFEST.json")
        if path.suffix == ".ts":
            for spec in re.findall(r"""(?:from|import)\s*\(?\s*['"]([^'"]+)['"]""", path.read_text(encoding="utf-8")):
                if not (spec.startswith("@xterm/") or (spec.startswith("./") and "/" not in spec[2:])):
                    out.append(f"{path}: imports {spec} (the dock folder imports nothing from the app)")
    return out


LOOKUP = ROOT / "backend" / "app" / "services" / "agent_lookup.py"
LOOKUP_HASHES = {
    "1.1.0": "313fcd40541199c920314516026a0b225aeb4915e9a5dc26bf51d1ba05f1da8e",
    "1.2.0": "83cce4f6826747d70ade7f0340e69602187ca27b8e386e0f913ac06b5bfd911b",
}


def lookup_problems() -> list[str]:
    rel = LOOKUP.relative_to(ROOT).as_posix()
    try:
        raw = LOOKUP.read_bytes()
    except OSError:
        return [f"{rel}: missing (the shared finder for the agent programs)"]
    said = re.search(rb'^VERSION = "([^"\r\n]+)"\r?$', raw, re.M)
    version = said.group(1).decode("ascii", "replace") if said else "unknown"
    if LOOKUP_HASHES.get(version) != hashlib.sha256(raw).hexdigest():
        return [f"{rel}: does not match the hash recorded for version {version} (the shared finder changes only as a whole new version)"]
    return []


def sync(check: bool) -> int:
    ref = SKILL / "references" / "tools.md"
    want = tools_reference()
    drift = []
    wanted = manifest_text()
    if not MANIFEST.is_file() or MANIFEST.read_text(encoding="utf-8") != wanted:
        drift.append(str(MANIFEST.relative_to(ROOT)))
        if not check:
            MANIFEST.parent.mkdir(parents=True, exist_ok=True)
            MANIFEST.write_text(wanted, encoding="utf-8")
    if not ref.exists() or ref.read_text(encoding="utf-8") != want:
        drift.append(str(ref.relative_to(ROOT)))
        if not check:
            ref.parent.mkdir(parents=True, exist_ok=True)
            ref.write_text(want, encoding="utf-8")
    entry = SKILL / "SKILL.md"
    entry_text = entry.read_text(encoding="utf-8")
    entry_want = description_wanted(entry_text)
    if entry_text != entry_want:
        drift.append(str(entry.relative_to(ROOT)) + " (the tool count in the description)")
        if not check:
            entry.write_text(entry_want, encoding="utf-8")
    cref, cwant = SKILL / "references" / "commands.md", commands_reference()
    if cwant is None:
        print("agents: no stored command catalogue yet; skipping references/commands.md")
    elif not cref.exists() or cref.read_text(encoding="utf-8") != cwant:
        drift.append(str(cref.relative_to(ROOT)))
        if not check:
            cref.write_text(cwant, encoding="utf-8")
    for name in MIRRORED:
        src, dst = ROOT / ".claude" / "skills" / name, ROOT / ".agents" / "skills" / name
        if not dst.exists() or _files(dst) != _files(src):
            drift.append(str(dst.relative_to(ROOT)))
            if not check:
                shutil.rmtree(dst, ignore_errors=True)
                shutil.copytree(src, dst)
    shared = dock_problems() + lookup_problems()
    for line in shared:
        print("agents: " + line)
    if check:
        print("agents: in step" if not drift else "agents: drifted: " + ", ".join(drift) + " (run ./formpath agents sync)")
        return 1 if drift or shared else 0
    print("agents: " + ("updated " + ", ".join(drift) if drift else "already in step"))
    return 1 if shared else 0


def _backup(path: Path, dry: bool) -> None:
    if path.exists() and not dry:
        shutil.copy2(path, path.with_name(path.name + f".bak-{time.strftime('%Y%m%d-%H%M%S')}"))


def _copy_skill(to: Path, dry: bool, said: list) -> None:
    if to.exists() and _files(to) == _files(SKILL):
        said.append(f"  skill already at {to}")
        return
    said.append(f"  skill -> {to}")
    if not dry:
        shutil.rmtree(to, ignore_errors=True)
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(SKILL, to)


def lookup(path: Path = LOOKUP):
    import importlib.util
    spec = importlib.util.spec_from_file_location("formpath_" + path.stem, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def _refused(finder, cmd: list, env: dict) -> str | None:
    try:
        finder.start_argv(cmd, env)
    except finder.CommandLineRefused as exc:
        return str(exc)
    return None


def install_claude(home: Path, dry: bool, said: list) -> None:
    said.append("Claude Code:")
    finder = lookup()
    found = finder.check(finder.find("claude", override_vars=("FORMPATH_CLAUDE_BIN",), home=home))
    claude = found.path if found.state == "runs" else None
    env = finder.child_env(claude, home=home) if claude else {}
    refused = _refused(finder, [claude, "mcp", "add", "--scope", "user", "formpath", "--", LAUNCH, "mcp"], env) if claude else None
    if refused:
        said.append(f"  {refused}")
    elif claude:
        have = finder.run([claude, "mcp", "get", "formpath"], env, 60)
        if have.returncode == 0 and LAUNCH in have.stdout:
            said.append("  MCP server formpath already set (user scope)")
        else:
            said.append(f"  claude mcp add --scope user formpath -- {LAUNCH} mcp")
            if not dry:
                if have.returncode == 0:
                    finder.run([claude, "mcp", "remove", "formpath", "--scope", "user"], env, 60)
                finder.run([claude, "mcp", "add", "--scope", "user", "formpath", "--", LAUNCH, "mcp"], env, 60).check_returncode()
    else:
        said.append(f"  {finder.sentence(found, finder.install('claude'))} Once it runs: claude mcp add --scope user formpath -- {LAUNCH} mcp")
    _copy_skill(home / ".claude" / "skills" / NAME, dry, said)


def install_codex(home: Path, dry: bool, said: list) -> None:
    said.append("Codex:")
    cfg = Path(os.environ.get("CODEX_HOME", home / ".codex")) / "config.toml"
    launch = LAUNCH.replace("\\", "\\\\")
    block = f'[mcp_servers.formpath]\ncommand = "{launch}"\nargs = ["mcp"]\nstartup_timeout_sec = 90\ntool_timeout_sec = 600\n'
    text = cfg.read_text(encoding="utf-8") if cfg.exists() else ""
    found = re.search(r"(?ms)^\[mcp_servers\.formpath\]\n.*?(?=^\[|\Z)", text)
    if found and found.group(0).strip() == block.strip():
        said.append(f"  MCP server formpath already in {cfg}")
    else:
        said.append(f"  MCP server formpath -> {cfg}")
        if not dry:
            _backup(cfg, dry)
            cfg.parent.mkdir(parents=True, exist_ok=True)
            new = text[:found.start()] + block + "\n" + text[found.end():] if found else (text.rstrip("\n") + "\n\n" if text.strip() else "") + block
            cfg.write_text(new, encoding="utf-8")
    _copy_skill(home / ".agents" / "skills" / NAME, dry, said)


def install_cursor(home: Path, dry: bool, said: list) -> None:
    said.append("Cursor:")
    cfg = home / ".cursor" / "mcp.json"
    data = json.loads(cfg.read_text(encoding="utf-8")) if cfg.exists() and cfg.read_text(encoding="utf-8").strip() else {}
    entry = {"command": LAUNCH, "args": ["mcp"]}
    if data.get("mcpServers", {}).get("formpath") == entry:
        said.append(f"  MCP server formpath already in {cfg}")
    else:
        said.append(f"  MCP server formpath -> {cfg}")
        if not dry:
            _backup(cfg, dry)
            data.setdefault("mcpServers", {})["formpath"] = entry
            cfg.parent.mkdir(parents=True, exist_ok=True)
            cfg.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    _copy_skill(home / ".agents" / "skills" / NAME, dry, said)


def _ours(entry: object) -> bool:
    return isinstance(entry, dict) and entry.get("args") == ["mcp"] and Path(str(entry.get("command", ""))).name == Path(LAUNCH).name


def install_antigravity(home: Path, dry: bool, said: list) -> None:
    said.append("Antigravity:")
    cfg = home / ".gemini" / "config" / "mcp_config.json"
    older = home / ".gemini" / "antigravity-cli" / "mcp_config.json"
    if older.exists() and not cfg.exists():
        said.append(f"  an older file was seen at {older} and left alone; the documented file is {cfg}")
    try:
        data = json.loads(cfg.read_text(encoding="utf-8") or "{}") if cfg.exists() else {}
    except ValueError:
        data = None
    if not isinstance(data, dict) or not isinstance(data.get("mcpServers", {}), dict):
        said.append(f"  {cfg} is not an MCP servers file formpath can read; left alone")
        return
    entry = {"command": LAUNCH, "args": ["mcp"]}
    have = data.get("mcpServers", {}).get("formpath")
    if have == entry:
        said.append(f"  MCP server formpath already in {cfg}")
    elif have is not None and not _ours(have):
        said.append(f"  {cfg} has a server named formpath that formpath did not write; left alone")
    else:
        said.append(f"  MCP server formpath -> {cfg}")
        if not dry:
            _backup(cfg, dry)
            data.setdefault("mcpServers", {})["formpath"] = entry
            cfg.parent.mkdir(parents=True, exist_ok=True)
            part = cfg.with_name(cfg.name + f".part-{os.getpid()}")
            part.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
            os.replace(part, cfg)


def install_opencode(home: Path, dry: bool, said: list) -> None:
    said.append("OpenCode:")
    cfg = Path(os.environ.get("XDG_CONFIG_HOME") or home / ".config") / "opencode" / "opencode.json"
    try:
        data = json.loads(cfg.read_text(encoding="utf-8") or "{}") if cfg.exists() else {}
    except ValueError:
        data = None
    held = data.get("mcp", {}) if isinstance(data, dict) else None
    if not isinstance(held, dict) or not isinstance(held.get("servers", {}), dict):
        said.append(f"  {cfg} is not an OpenCode settings file formpath can read; left alone")
        return
    entry = {"type": "local", "command": [LAUNCH, "mcp"], "enabled": True}
    have = held.get("servers", {}).get("formpath")
    if have == entry:
        said.append(f"  MCP server formpath already in {cfg}")
    elif have is not None and not (isinstance(have, dict) and isinstance(have.get("command"), list) and have["command"][1:] == ["mcp"]
                                   and Path(str(have["command"][0])).name == Path(LAUNCH).name):
        said.append(f"  {cfg} has a server named formpath that formpath did not write; left alone")
    else:
        said.append(f"  MCP server formpath -> {cfg}")
        if not dry:
            _backup(cfg, dry)
            data.setdefault("$schema", "https://opencode.ai/config.json")
            data.setdefault("mcp", {}).setdefault("servers", {})["formpath"] = entry
            cfg.parent.mkdir(parents=True, exist_ok=True)
            part = cfg.with_name(cfg.name + f".part-{os.getpid()}")
            part.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
            os.replace(part, cfg)
    _copy_skill(home / ".agents" / "skills" / NAME, dry, said)


CLIENTS = ("claude", "codex", "cursor", "antigravity", "opencode")


def main(argv: list[str]) -> int:
    cmd = argv[0] if argv else "install"
    rest = argv[1:]
    if cmd == "sync":
        return sync("--check" in rest)
    if cmd == "install":
        dry = "--dry-run" in rest
        which = [a for a in rest if not a.startswith("--")] or list(CLIENTS)
        bad = [w for w in which if w not in CLIENTS]
        if bad:
            print(f"agents: unknown client {', '.join(bad)} (claude, codex, cursor, antigravity or opencode)", file=sys.stderr)
            return 2
        home, said = Path(os.environ.get("HOME", str(Path.home()))), []
        for w in which:
            {"claude": install_claude, "codex": install_codex, "cursor": install_cursor, "antigravity": install_antigravity, "opencode": install_opencode}[w](home, dry, said)
        print(("Would do (dry run):\n" if dry else "") + "\n".join(said))
        if not dry:
            print("\nRestart the clients. The first drawing asks you once, in the formpath window, to allow outside agents.")
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
