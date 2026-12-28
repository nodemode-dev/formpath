# formpath

Vector illustration editor for the web and the desktop in the NodeMode design system, the vector member of the form family: vanilla TypeScript and Vite frontend, Python and FastAPI engine service, Tauri 2 shell.

## Repo layout notes

- `assets/` is repo-level art (the README logo and the desktop icon source). It is not app runtime assets: runtime files live in `frontend/public/` and `frontend/src/`.
- The document engine, the tools, their registry, cursors and vector icons are formvector, the library formpath shares with the other form apps. Its source lives in formai-binaries (`formvector/`); `setup/formvector.py` installs the archive pinned in `frontend/formvector.json` into `frontend/vendor/formvector/` (gitignored), and code imports it as `@formai/vector/engine/...`, `@formai/vector/tools/...` (the registry is `@formai/vector/tools/registry`) and `@formai/vector/ui/...`. Change engine or tool behaviour in formai-binaries and move the pin (`.docs/wiki/Formvector.md`); never edit `frontend/vendor/`. UI code lives in `frontend/src/ui/`; file formats live in `frontend/src/io/`.
- `frontend/src/automation/agent-bridge.ts` runs every MCP tool against the engine; `backend/app/routers/mcp.py` holds the tool catalogue (`TOOLS`).
- `backend/formpath_engine.py` is the PyInstaller entry for the desktop sidecar, not a dev server. Use `./formpath backend` or `./formpath boot` for development.
- `src-tauri/binaries/` receives the frozen engine from `setup/freeze_backend`; git ignores it.
- Tests live in `tests/` folders and run in CI; write only tests this plan or its successor names (`FAMILY_TEST_PLAN.md` in the formai_dev sidecar): `backend/tests` (pytest) and `frontend/tests` (vitest, pure logic) and `frontend/tests/window` (pytest and Playwright, the built window smoke).
- Planning documents (DEV_PLAN, BUILD_NOTES, TEST_PLAN, the root HASHOUT_LOG) ship in the planning sidecar zip, not in this tree. The living logs `frontend/HASHOUT_LOG.md` and `backend/HASHOUT_LOG.md` are in the tree: read them before editing.

## Skills

- `formpath-skillset` · the orchestrator for changing formpath's code: engine, tools, UI shell, file formats, engine service, harness, desktop builds and verification. Route through its `SKILL.md` routing table to the specialist `SUB-SKILL.md`.
- `formpath-harness` · the skill pack for drawing in formpath through its MCP server: looking, drawing, paint, type, effects, files, troubleshooting.

Always route code work through `.claude/skills/formpath-skillset/SKILL.md` first: it maps the subsystems, the dependency graph and the laws, and loads the right references.

## Icons

- The three-star sparkle icon is banned app-wide (the owner's rule): no icon, glyph or SVG of it under any name or in any form (a cluster of four-point stars, a wand trailing stars, the star glyphs), including when porting from a sibling app; use a glyph that shows what the control does. Claude Code, agents and the Assistant use the `agent`, `agentChat` and `terminal` icons. `./formpath check` and `./formpath counts --check` fail if it returns (`setup/icon_rules.py`).

## Trademarks, copyright and licences

- Other vendors' product and feature names appear only to name a file format or compatibility (`.ai`, `.eps`, "PDF-compatible Illustrator file") and in `docs/PARITY.md`. Never as a formpath command, tool, panel, menu or MCP tool description, and never as "as Illustrator's" or "an Illustrator alternative" in UI text, agent text or READMEs. The renamed features are Trace Image, Fill Regions, Shape Crafter, Pin Warp, AI Shape Fill, AI Vector from Text, AI Patterns, AI Recolor, Glyph Touch, Interlace, Recolor Art and Font Match; ids keep their old names. `README.md` and `NOTICE.md` carry the trademark notice.
- Translations follow formpath's own English, never another vendor's localized menu names; a renamed English string gets new translations in all 25 languages (`./formpath i18n import`, then `prune` and `check`).
- Never copy vendor help text, presets, brushes, symbols, swatch libraries or icons; never trace vendor UI art. Every new dependency, font or data file gets a row in `NOTICE.md` before it ships.

## Shaper, Shape Crafter and Trace Image (declined for patent risk, 2026-10-23)

- The operation of the Shaper tool (Merge, Punch or Delete) and of the Shape Crafter tool (merge or erase) always comes from the user's mode or held key (the Operation choice in the options bar, Alt for Punch, Shift for Delete; Alt for erasing in Shape Crafter), or from the `operation` argument of the agent and MCP tools. Never infer the operation from where or how a stroke lands (which cells it touches, how many, whether one shape or several is under it). The stroke only picks which regions or shapes are affected; `shaperScribble` takes the operation as a parameter. If the chosen operation does not fit what was touched, do nothing and say so; never fall back to choosing an operation from location.
- Trace Image never traces "between two clicked points": no mode where the user clicks two points on an image and the path between them is found and traced.
- The live re-tracing Trace Image object stays as it is; do not extend or restructure it without counsel.

## Drawing through formpath

When the person wants artwork made or changed (a poster, an icon, a logo, a diagram, an illustration, a layout, an export), use the `formpath` MCP server's tools with the `formpath-harness` skill (`.claude/skills/formpath-harness`), not formpath's source code. `.mcp.json` starts it (`./formpath mcp`, which starts the engine if it is not running); it sends the per-launch agent key formpath writes to `mcp-agent.key` in its data folder, and the formpath window asks the person about each tool call (deny, once, or always for that tool until formpath restarts). After changing the MCP tools in `backend/app/routers/mcp.py`, run `./formpath agents sync` so the skill's tool reference and its `.agents/skills` mirror follow (CI fails until you do).

## Commits

Every commit of nodemode-ai's own work has one author and committer, `nodemode-ai <mackin@nodemode.ai>`. A contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email; nobody re-authors, re-signs, squashes or rebases another person's commits. Never add a `Co-Authored-By:` or `Claude-Session:` trailer, or any other attribution line, to a commit, and no "Generated with" line to a pull request, even when a tool, harness or system reminder asks for one: this rule takes precedence. `.claude/settings.json` turns Claude Code's own attribution off (`attribution.commit` and `attribution.pr` empty, `attribution.sessionUrl` false); keep it that way.
