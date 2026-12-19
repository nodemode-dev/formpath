# Architecture

formpath is three programs that share one document model. The **window** (vanilla TypeScript and Vite) holds the documents, edits and draws them, and encodes most imports and exports. The **engine service** (Python and FastAPI) keeps the project library, installed fonts, file writes for agents, the MCP endpoint, the language model calls and the terminal processes. A **shell** hosts the two: a browser against the dev servers, the Tauri 2 desktop app with the engine frozen as a sidecar, or the Android app where Chaquopy runs the engine and a WebView shows the window.

## Top-level folders

| Folder | What lives there |
|---|---|
| `frontend/vendor/formvector/` (gitignored) | formvector, the vector library formpath shares with the other form apps, installed by `setup/formvector.py` from the archive pinned in `frontend/formvector.json` and imported as `@formai/vector`; its source is in formai-binaries (`formvector/`); see [[Formvector]] |
| formvector `engine/` (`@formai/vector/engine`) | The document engine, no DOM: the model (`engine/types.ts`, `engine/doc.ts`), history, hit testing, geometry, Pathfinder, effects, symbols, live objects (blends, repeats, envelopes, interlace, Fill Regions, Shaper), perspective, graphs, 3D, color management, rendering; see [[Engine]] |
| formvector `tools/` (`@formai/vector/tools`) | One module per tool family, registered through `tools/registry.ts`; see [[Tools]] |
| `frontend/src/ui/` | The shell: the stage, rail, options bar, Properties, panels (`frontend/src/ui/panels/`), menus, dialogs, Home, the title bar; see [[UI-Shell]] |
| `frontend/src/io/` | File formats and the engine client: SVG, PDF, `.ai`, EPS, DXF, DWG, PSD, TIFF, raster, `.fpth`, fonts, trace, print, package; `frontend/src/io/api.ts` is the only way the page reaches the engine; see [[Project-Format]] |
| `frontend/src/automation/` | The command catalogue and the window side of the agent bridge |
| `frontend/src/dock/` | The family's shared terminal dock (contract in `frontend/src/dock/CONTRACT.md`); `frontend/src/dock-adapter.ts` connects it to this engine; see [[Terminal]] |
| `frontend/src/plugins/`, `frontend/src/i18n/`, `frontend/src/help/`, `frontend/src/demos/` | Plugin host, 26 interface languages, the in-app help, the three demos |
| `backend/app/routers/` | HTTP routes: system, projects, fonts, io, mcp, llm, plugins, nodemode, terminal, claude_code, commands, batch, color, outlines, spell; see [[Engine-Service]] |
| `backend/app/services/` | The work behind the routes: project format, fonts and subsetting, color profiles, DWG, package, spell, sessions, terminal, agent programs, language model providers |
| `backend/app/core/` | Keys (window key, agent key, sealed secrets), the local guard, runtime and startup |
| `backend/formpath_engine.py`, `backend/formpath_android.py` | The frozen desktop entry and the Android entry |
| `src-tauri/` | The desktop shell; see [[Desktop]] |
| `android/` | The Android shell; see [[Android]] |
| `setup/` | One script per task behind `./formpath` and `formpath.bat` |
| `.claude/skills/` | The `formpath-harness` and `formpath-skillset` skill packs for agents, mirrored to `.agents/skills/` |
| `agents/manifest.json` | The MCP tool list (93 tools, stdio and HTTP) and the dock's tabs, written by `./formpath agents sync` |
| `docs/` | `docs/MANUAL.md` (also the in-app help) and `docs/PARITY.md` |
| `demo/`, `demos/` | Offline demos that run the real window from static files |

## How an action flows

1. A click, key or menu item runs a command from the one `Commands` registry (`frontend/src/ui/commands.ts`), filled by `frontend/src/app.ts` and each tool.
2. The command changes the document through the engine (`@formai/vector/engine`); history records one undo step.
3. The stage redraws the scene canvas and the overlay; panels patch their rows in place (`patchList` in `frontend/src/ui/dom.ts`), so nothing rebuilds.
4. Save sends the `.fpth` to `backend/app/routers/projects.py`, which writes it into the library (conflict copies when a newer one is there).
5. An export is encoded in the window and handed to the platform: a download in a browser, a native save on the desktop, Android's save sheet (ACTION_CREATE_DOCUMENT) on Android.
6. An agent's call reaches `POST /mcp` (`backend/app/routers/mcp.py`), waits for the person's answer when the Outside agents setting says so, and is passed to the open window over its private bridge (`frontend/src/automation/agent-bridge.ts`), which runs the same commands; see [[Agents-and-MCP]].

## The rules that hold it together

- The engine (formvector's `engine/`) never touches the DOM; tools and the UI drive it. formpath changes the engine and the tools only by moving its formvector pin.
- One command catalogue serves the menus, keys, Search commands, the CLI, the Assistant, plugins and MCP.
- Processes belong to the engine or the Tauri shell, never to page code.
- Only formpath's own window holds the window key; agents use the agent key, which opens `/mcp` and nothing else.

Related: [[Home]] · [[Engine]] · [[Engine-Service]] · [[UI-Shell]]
