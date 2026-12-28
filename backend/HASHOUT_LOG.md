# HASHOUT_LOG · backend

Living context log for `backend/`. In-code comments are near zero; the explanations, rationale, removed code and todos that would have been comments live here, anchored to the file and symbol. Read this before editing.

## Org-navi-map

```text
backend/
├── formpath_engine.py           PyInstaller entry for the desktop sidecar, --selfcheck, run mcp
├── engine_start.py              first call of the entry: no WMI question on Windows, `run mcp` in every spelling, --check, the start watch (family file, copied unchanged)
├── engine_mcp.py                MCP on stdio from the engine: the running app when there is one, the lists by itself when not (family file, copied unchanged)
├── formpath_android.py          Chaquopy entry for the Android app: start(home, key), stop, wait
├── requirements_android.txt     the engine's packages for Android (Chaquopy)
├── boot_backend(.bat)          dev launcher: uvicorn with reload on 127.0.0.1:8230
├── oc_install(.bat)            venv and requirements
├── requirements.txt            engine dependencies (pinned)
├── requirements_macos.txt      the same for macOS
├── requirements_desktop.txt    plus PyInstaller, for freezing
├── requirements_desktop_macos.txt
├── .env.example                configuration template; .env is never committed
└── app/
    ├── __init__.py             __version__
    ├── main.py                 FastAPI app, routers, CORS, the built frontend mount
    ├── core/
    │   ├── config.py           ports, limits, data and library folders, .env loading
    │   ├── window_key.py       window key guard, launcher claim, signed element addresses
    │   ├── agent_key.py        per-launch agent key file for /mcp, and the mcp-address file
    │   ├── form_secrets.py     the Form family's shared key store (copied unchanged)
    │   ├── key_index.py        which keys are saved and their last four characters, read without the keychain
    │   └── local_guard.py      middleware: loopback Host and window Origin only
    ├── routers/
    │   ├── system.py           health, version, capabilities
    │   ├── projects.py         .fpth library: list, save with conflict copies, package, import, folder
    │   ├── fonts.py            installed fonts: list, find, file
    │   ├── outlines.py         glyph outlines of a font program the window sends (a PDF's embedded font)
    │   ├── io.py               writes exports for the window
    │   ├── mcp.py              MCP endpoint, the TOOLS catalogue, the window bridge
    │   ├── batch.py            action library, folder listing, file read and write for batch and data merge
    │   ├── llm.py              the assistant's model, status and step
    │   ├── plugins.py          installed plugin scripts
    │   └── nodemode.py         send artwork to a NodeMode canvas
    └── services/
        ├── agent_paths.py      agent folders, exact path checks, no-follow reads and writes
        ├── project_format.py   .fpth package validation and writing
        ├── sessions.py         temporary opened-project sessions, pruned at start
        ├── fonts.py            system font folders scan and lookup
        ├── outlines.py         reads a TrueType, OpenType or bare CFF program and draws its glyphs as cubic paths
        ├── llm.py              Ollama and OpenAI-compatible clients
        ├── secrets.py          API keys in the system keyring
        └── outbound.py         outbound URL checks and errors for NodeMode
```

## Table of contents

Scripts with entries, in folder order. Every other script is in the map above with its role and has no entries yet.

- formpath_engine.py
- oc_install
- app/core/config.py
- app/core/local_guard.py
- app/routers/mcp.py
- app/services/llm.py
- app/routers/batch.py
- app/routers/projects.py
- app/routers/fonts.py
- app/services/fonts.py
- app/routers/outlines.py
- app/services/outlines.py
- app/main.py
- formpath and setup (the launchers)

## formpath_engine.py

### formpath_engine.py · main
- refers-to: formpath_engine.py :: main, selfcheck
- kind: explainer
- logged: v0.9.0 · 2026-10-07

The desktop shell starts this with `FORMPATH_PORT=0`; Uvicorn binds a free loopback port and prints `http://127.0.0.1:[port]`, which the shell reads from stdout. A bundled `frontend_dist` folder is served when present. `--selfcheck` prints the Python and package versions, the formpath version and the MCP tool count as JSON, and is run by `setup/freeze_backend` and CI.

### formpath_engine.py · frozen on Windows with Windows paths
- refers-to: setup/freeze_backend :: root, --add-data, the entry script
- kind: decision
- logged: v0.52.7 · 2026-10-30

formcompiler runs `./formpath desktop build` in Git Bash on Windows. `--add-data` took `$FORMPATH_ROOT/frontend/dist;frontend_dist`, an MSYS path such as `/d/a/formpath/formpath/frontend/dist` joined to its destination by `;` inside one argument, which Git Bash may not convert to a Windows path before it reaches PyInstaller, so the build could fail to find the frontend or freeze an engine without it. On Windows the script now takes `root` from `cygpath -w "$FORMPATH_ROOT"` and uses it for the `--add-data` source and the entry script; macOS and Linux keep `$FORMPATH_ROOT`. The paths stay absolute because `--specpath build/pyinstaller` makes relative ones resolve against the spec folder. There is no `--add-binary`. Found by the family builds audit of 2026-10-30.

### formpath_engine.py · the engine knows the port it listens on
- refers-to: formpath_engine.py :: main; app/core/config.py :: port; app/services/terminal.py :: engine_url, base_env; app/services/claude_code.py :: mcp_config
- kind: fix
- logged: v0.53.1 · 2026-11-10

The desktop shell starts the sidecar with `FORMPATH_PORT=0`, and `config.port()` read that "0" as a real value (a non-empty string, so the `or BACKEND_PORT` fallback never ran), while nothing recorded the port Uvicorn then picked. So in the desktop app Claude Code's `--mcp-config` (the Claude Code tab and every Chat message) named `http://127.0.0.1:0/mcp` and the dock's shells got `FORMPATH_ENGINE_URL`, `FORMPATH_MCP_URL` and `FORMPATH_URL` on port 0: no formpath tools in Claude Code, and `./formpath cli` and the stdio bridge failed inside the dock. When the port is 0, `main` now binds a socket to 127.0.0.1 port 0, reads the free port the system gave it, closes it, writes that port to `FORMPATH_PORT` and passes it to Uvicorn, which still prints the `http://127.0.0.1:<port>` line the shell reads. A set port is used as before. The port is free between the close and Uvicorn's bind for a few milliseconds only; another program taking that exact port in between would make the engine fail to start, as any taken port does. Checked: the engine run with `FORMPATH_PORT=0` printed port 48863, and a dock shell opened through `POST /api/terminal` echoed `FORMPATH_MCP_URL=http://127.0.0.1:48863/mcp`; the backend tests pass. The frozen sidecar and the desktop app were not built here.

### formpath_engine.py · the Windows desktop build freezes the fresh frontend
- refers-to: setup/desktop.bat; setup/freeze_backend.bat :: the frontend\dist check; setup/desktop_build
- kind: fix
- logged: v0.53.1 · 2026-11-10

`setup/desktop.bat` (run by `build_app.bat` and `formpath.bat desktop build`) froze the engine first and rebuilt the frontend after. `freeze_backend.bat` builds the frontend only when `frontend\dist\index.html` is missing, so after any earlier build the sidecar bundled the previous `dist` as its `frontend_dist`; the rebuilt `dist` then reached only Tauri's splash, while the main window is served by the engine from its bundled copy, so the Windows installer showed the old UI. The bash path (`setup/desktop_build`) already builds first. `desktop.bat build` now runs `build_frontend.bat` and then `freeze_backend.bat`; `desktop.bat dev` freezes as before. The icon line now runs before the freeze; `src-tauri\icons\icon.ico` is tracked, so it does nothing in a checkout. CRLF endings kept. Not run on Windows: reasoned from the order of the calls.

## oc_install

### oc_install · Python on Windows and the venv layout
- refers-to: oc_install :: PY, act
- kind: decision
- logged: v0.52.7 · 2026-10-30

formcompiler runs `./formpath install` in Git Bash on its Windows runner, where setup-python provides `python` (and `py`) and `python3` may not exist, so the candidate list tried only python3.14 to python3 and stopped with "Python 3.12 or newer is required". `python` is now the last candidate, the same list as `setup/lib.sh :: fp_python` and formpdf and formtxt; the version check still refuses an older one. The activate script is `venv/bin/activate` on macOS and Linux and `venv/Scripts/activate` on Windows; the script now picks whichever exists and stops with a message when neither does (a half-made venv), instead of a bare `source` error. Found by the family builds audit of 2026-10-30.

### oc_install.bat · stops when the venv cannot be made
- refers-to: oc_install.bat :: venv, activate; setup/install_all.bat
- kind: fix
- logged: v0.53.1 · 2026-11-10

When `%PY% -m venv venv` failed (a Python without venv, a locked folder), the script went on: `call venv\Scripts\activate.bat` failed, `python -m pip` and `pip install` ran against the system Python, `install_all.bat` reported success, and boot later said the venv was missing. The venv step now exits 1 when it fails, and the script stops with a message when `venv\Scripts\activate.bat` is missing (also a half-made venv left by an earlier run), before any pip runs. `install_all.bat` already stops on that exit code. CRLF endings kept. Not run on Windows: reasoned from cmd's `||` and `if not exist` rules.

## app/core/config.py

### app/core/config.py · ports and folders
- refers-to: app/core/config.py :: BACKEND_PORT, data_dir, projects_dir
- kind: rationale
- logged: v0.9.0 · 2026-10-07

8230 so formpath runs beside formvis (8190). Data lives in `~/Formpath` unless `FORMPATH_DATA_DIR` is set; the library folder can be moved (`FORMPATH_LIBRARY_DIR`, or `library.json` written by the app), including into a synced folder.

### app/core/config.py · opened-project sessions live in the data folder
- refers-to: app/core/config.py :: sessions_dir; app/services/sessions.py :: create, prune, asset path
- kind: fix
- logged: v0.53.1 · 2026-11-10

Sessions (the images of an opened project, served to the window) were kept in `<temp>/formpath-sessions`. On Linux that is the shared `/tmp`: a second account on the machine could not open projects (the folder belonged to the first, PermissionError and a 500), the images were readable by every account, and a local user who made `/tmp/formpath-sessions` or a symlink by that name first received every opened project's images. macOS and Windows give each account its own temp folder, so they were not exposed. `sessions_dir` is now `sessions` inside the data folder (`~/Formpath` or `FORMPATH_DATA_DIR`), which belongs to the person like `Chat`, `profiles` and `plugins` beside it; `prune` still removes sessions older than a day, and an old `/tmp/formpath-sessions` is no longer read or cleaned. Checked: `sessions.create` writes under `<data>/sessions/<id>/images`; the backend tests pass; `ruff check` on config.py passes.

## app/core/local_guard.py

### app/core/local_guard.py · only this computer's own window and agents reach the engine
- refers-to: app/core/local_guard.py :: LocalGuard; app/core/config.py :: window_origins; app/main.py :: add_middleware
- kind: decision
- logged: v0.52.2 · 2026-10-25

Family stabilization plan Phase 3a (`FAMILY_DEV_PLAN.md` v0.4.2, formai_dev sidecar; ledger FB-032). The engine checked Host and Origin only inside a few routes (`require_local` and `origin_ok` for the terminals, spell checking and colour profiles, and the two websockets), and nothing for the rest. `curl -H 'Host: evil.example:8230' http://127.0.0.1:8230/api/health` answered 200, so a DNS-rebinding page (a hostile name that resolves to 127.0.0.1) reached every route as if it were the window: the project library and its saves, file import and export, `/mcp` and the MCP bridge (run any drawing tool), the Claude Code chat and the terminals' open route, plugins and the NodeMode routes. CORS decides whether a page may read a response, not whether the request runs. The route-level `origin_ok` also accepts any loopback Origin on any port, which another local web server could use.

LocalGuard is a pure ASGI middleware added in `main.py` after the CORS middleware, so it runs first on every http and websocket request; the route checks stay as a second line. It refuses a Host that is not 127.0.0.1, localhost or ::1. When an Origin header is present it must be one of `config.window_origins()` (the dev window on 5230, the preview on 5231, `tauri://localhost`, `http://tauri.localhost`, plus whatever `FORMPATH_CORS_ORIGINS` lists) or exactly the engine's own origin, compared on parsed scheme, host and port, never by prefix, so `http://localhost.evil.com` and `null` fail. `window_origins()` is new because `cors_origins()` lists only the dev port and the preview window posts from 5231. The desktop window loads from the engine's own `http://127.0.0.1:<port>` with a port picked at launch, so "own origin" is the request's Host and needs no list entry. Requests with no Origin (the CLI, `setup/mcp_stdio.py`, the `.mcp.json` client) pass once the Host is local. HTTP refusals answer 403 with a JSON detail naming formpath; websocket refusals close with 4403 before accept.

Left for the family standard: a per-launch token on routes that write files, run processes or answer consent, and a review of GET routes with side effects, which a cross-site page can still trigger without an Origin.

Checked against the running engine (built window served through `FORMPATH_DIST`): 403 for `Host: evil.example:8230`, `Origin: http://evil.example`, `Origin: http://localhost.evil.com`, `Origin: null` on `/api/health`, and for a rebound-Host `POST /mcp`; 200 for no Origin, `Origin: http://127.0.0.1:8230`, `http://localhost:5230`, `http://localhost:5231` and `tauri://localhost`. `/api/claude/chat/stream`: foreign Origin and rebound Host refused with 403, own origin, dev origin and no Origin open. `setup/mcp_stdio.py` initialize with no Origin answers with serverInfo formpath. Built window in Chromium under 4x CPU and network throttling: no errors, no 403 from the window (the 7 lines of 403 in the log are the probes). Layout shift is 0.0054 with one shift (`SECTION.cv-home-section` at 2.1 s), and the same 0.0054 on the engine as it was before the guard, so the guard did not cause it; it is a Home screen shift that predates this change and is left alone.

### app/core/local_guard.py · refuses cross-site requests that carry no Origin
- refers-to: app/core/local_guard.py :: LocalGuard._permitted
- kind: decision
- logged: v0.52.3 · 2026-10-25

The family agent-stack standard, rule G4 (`AGENT_STACK_STANDARD.md` v0.2.0, owner decision D4, ledger FB-035, formai_dev sidecar). The entry above let a request with no Origin through once its Host was local, so a web page could still make the engine answer a GET by pointing an `<img>` or a link at `http://127.0.0.1:<port>/...`: browsers send no Origin on those, and any GET route with a side effect would run. Proven on formsculpt 1.18.6, where such a GET answered 200 and its side effect ran.

Browsers label every request with `Sec-Fetch-Site`, and only a page on another site gets `cross-site`. So a request with no Origin is now refused when that header says `cross-site` (trimmed, case-insensitive). A request that carries an Origin is still decided by the Origin rule alone, and `same-site` is kept on purpose: a dev window on `localhost:5230` loading straight from `localhost:8230` is same-site, and no outside page can be same-site with localhost. The CLI, `setup/mcp_stdio.py` and Claude Code's MCP client send neither header and pass as before.

Checked against the running engine (built window served through `FORMPATH_DIST`): no Origin with `cross-site` 403 (also ` Cross-Site ` padded); `same-site`, `same-origin`, `none`, no header at all, and `cross-site` with the allowed Origin `http://localhost:5230` 200; `Host: evil.example` and `Origin: http://evil.example` still 403. In Chromium, a page served from `http://127.0.0.2:9902` with an `<img>` and a clicked link pointing at `/api/health` got 403 for both, shown in the engine log. The built window served by the engine in Chromium under 4x CPU and network throttling, two shift runs and one throttle run: layout shift 0.0054 (the Home screen shift recorded above, unchanged), no errors, no 403 line produced by the window. `setup/mcp_stdio.py` initializes (formpath 0.52.2) and lists 93 tools.

## app/routers/mcp.py

### app/routers/mcp.py · transport
- refers-to: app/routers/mcp.py :: mcp, bridge_next, bridge_result
- kind: explainer
- logged: v0.9.0 · 2026-10-07

Stateless JSON-RPC on `POST /mcp` (protocol versions 2026-07-28 and 2025-11-25). Tool calls queue for the window, which long-polls `/api/mcp/bridge/next` and posts results to `/api/mcp/bridge/result`. Only local origins are accepted.

### app/routers/mcp.py · consent
- refers-to: app/routers/mcp.py :: _call
- kind: explainer
- logged: v0.9.0 · 2026-10-07

The first call queues `__consent__`; the window asks the person once. A refusal holds for ten minutes so an agent loop cannot keep re-asking. When no window has polled recently, the engine opens one in the browser (never in the desktop app) and waits up to 45 seconds.

### app/routers/mcp.py · file tools
- refers-to: app/routers/mcp.py :: _run, _path, _write
- kind: rationale
- logged: v0.9.0 · 2026-10-07

Paths are checked here, not in the window: absolute, an allowed extension, the file present when reading, the folder present when writing. The window only produces or consumes bytes. Every error says what to do next. A .dwg is now one of those files: it is passed through like a .dxf, and the window decides whether its native reader or the converter route reads it.

### app/routers/mcp.py · add_text description
- refers-to: app/routers/mcp.py :: TOOLS, add_text
- kind: explainer
- logged: v0.9.0 · 2026-10-07

States that type is black unless `color` is given, matching the bridge's default. After changing any entry in `TOOLS`, run `./formpath agents sync`; CI checks it.

### app/routers/mcp.py · type tools
- refers-to: app/routers/mcp.py :: TOOLS, set_text, text_flow, text_style, find_font
- kind: explainer
- logged: v0.10.0 · 2026-10-07

`text_flow` folds threading and text wrap into one tool with an `action`, since both decide where a story's lines go and an agent reaches for them at the same moment (copy that does not fit). `text_style` covers both style kinds with `kind`. `find_font` is not marked read-only because `replace` edits. `set_text` gained `caps` and `features`; `features` replaces the whole list, so an agent adds a tag by sending the old tags with it. Object descriptions now carry `overflow`, `next`, `wrapped` and `wrap`, which is how an agent sees that a frame needs threading. The catalogue is at 58 tools.

### app/routers/mcp.py · paint and shape tools
- refers-to: app/routers/mcp.py :: TOOLS, _FILL, select_similar, edit_shape, color_harmony, set_paint
- kind: explainer
- logged: v0.11.0 · 2026-10-07

`set_paint` takes its fill as `_FILL`, which adds freeform gradients to `_COLOR`; strokes keep `_COLOR` because Illustrator has no freeform strokes. Freeform points are fractions of each object's bounds unless `absolute` is true, so one call can paint several objects of different sizes. `select_similar` is the Magic Wand with tolerances; `select_same` stays for exact matches on the twelve Select Same attributes. `edit_shape` reaches the live shape parameters; `get_object` reports them under `shape` in the same units. `color_harmony` is the Color Guide. The window now squashes every history step one call makes into one (`Engine.beginStep` and `endStep`), so an agent's undo always takes back exactly one call. The catalogue is at 61 tools.

### app/routers/mcp.py · live object tools
- refers-to: app/routers/mcp.py :: TOOLS, image_trace, live_paint, symbolism, gradient_mesh, edit_pattern
- kind: explainer
- logged: v0.12.0 · 2026-10-07

`image_trace` now leaves a live tracing object, as the app does; `expand: true` keeps the old one-call behaviour for agents that only want paths, and passing a tracing object's id traces it again. Its preset list names the presets that exist (the old list advertised outline, line art and technical drawing that the tracer did not have, and `corners` and `noise`, which it ignored; the last two are gone and the three presets now exist). Preset names match by their words, so `6_colors`, `colors 6` and `6 Colors` are the same preset, and a subset such as `black_and_white` finds Black and White Logo. `live_paint` answers with the face count and a point inside each of the first twelve faces, because an agent cannot see where faces are and needs a point to fill. `symbolism` applies to every instance unless x, y and radius give a brush, and `repeat` stands in for holding the mouse down; all repeats are one undo step. `gradient_mesh` addresses points by row and column, which `list` reports with their colours. `edit_pattern` changes a swatch in place without pattern editing mode, which is modal and meant for people. `group` now returns the new group's `id` beside `selection`. The catalogue is at 65 tools.

### app/routers/mcp.py · three_d
- refers-to: app/routers/mcp.py :: TOOLS three_d; frontend/src/automation/agent-bridge.ts :: three_d
- kind: rationale
- logged: v0.15.0 · 2026-10-07

3D could be reached through `apply_effect` alone, but an agent then has to know four effect ids, rotate in raw degrees and resend every parameter to change one. `three_d` takes a plain kind, named positions and only the parameters to change, keeps the rest (as the panel does through `Engine.set3d`), and answers with the full parameter set so the next call can adjust from it. The catalogue is at 66 tools.

### app/routers/mcp.py · three_d Map Art and shadows
- refers-to: app/routers/mcp.py :: TOOLS three_d; frontend/src/automation/agent-bridge.ts :: three_d
- kind: explainer
- logged: v0.16.0 · 2026-10-07

`map_symbol` takes a symbol name (or id) and fails with the list of the document's symbols when it matches none, or says to make one first when there are none, because a silent miss would leave a plain face the agent cannot tell from a wrong scale. It is stored as the id so a rename keeps the mapping, and the answer names the symbol rather than the id. The shadow parameters and `shade_art` pass straight through; Inflate takes rx, ry and rz to tilt and ignores Map Art and shadows, which are vector-face features. The tool count is unchanged.

### app/routers/mcp.py · window bridge session
- refers-to: app/routers/mcp.py :: _app_origin, _bridge_refusal, bridge_session, bridge_next, bridge_next_get, bridge_result, bridge_stop, _secret, _superseded, _delivered
- kind: rationale
- logged: v0.17.0 · 2026-10-08

An audit found that `GET /api/mcp/bridge/next?allowed=1` set the consent flag for any caller (a missing `allowed` counted as yes, and a cross-site image could fire it), and that any local client could pose as the window: take queued calls (including the file bytes `open_file` reads here), answer `__consent__` itself, drain the queue, or post results through `/api/mcp/bridge/result`. The window now opens a session with `POST /api/mcp/bridge/session`, which issues a fresh `secrets.token_urlsafe(32)` only when the request's Origin is formpath's own page: the CORS origins (the Vite dev server on 5230), the Vite preview on 5231, and `http://localhost`, `127.0.0.1` or `[::1]` on the port this server is actually listening on (`request.scope["server"]`, so the desktop sidecar's random port works). It is a POST because browsers send Origin on every POST, while a same-origin GET carries none. Every bridge call is a POST from that Origin with the secret in `X-Formpath-Bridge`; anything else gets 403 and changes nothing, and `GET /api/mcp/bridge/next` answers 405 without touching state. `allowed` now comes from the JSON body and only `true` allows; a missing value means not allowed. A new session supersedes the last: only the newest secret receives queued calls, a window still polling with an older one gets 205 (a success status, so the browser logs no error) and waits for focus before taking the bridge back. Each delivered call remembers which secret took it (`_delivered`), and its result is accepted only from that secret, so a window that is superseded mid-call can still finish it while nobody else can answer for it. `POST /mcp` is unchanged (agents' clients send no Origin, and a foreign Origin is still refused there); the stdio bridge in `setup/mcp_stdio.py` only talks to it. Origin is a browser guarantee: a local program can forge it, but a local program already has the person's files, and the point is that no web page can drive or read the bridge.

### app/routers/mcp.py · tauri origins left out of the bridge
- refers-to: app/routers/mcp.py :: _app_origin; src-tauri/src/main.rs :: WebviewUrl::External; src-tauri/tauri.conf.json :: app.security.csp
- kind: rationale
- logged: v0.17.0 · 2026-10-08

The desktop shell loads the main window from the sidecar as an external URL (`http://127.0.0.1:[port]`), so its Origin is the engine's own and is already accepted. `tauri://localhost` and `http://tauri.localhost` serve only the splash, and every Tauri app on the machine shares them, so they are not bridge origins (`_local_origin` for `POST /mcp` keeps accepting them as before). For the same reason the Tauri CSP stays `null`: it applies only to pages Tauri serves itself (the splash, which loads nothing remote) and would never reach the main window, and setting it cannot be checked without a desktop build. The app's own policy is the `frame-src 'none'; object-src 'none'` meta in `frontend/index.html`, which holds in the browser and the desktop alike.

### app/routers/mcp.py · attributes, apply_effect item and graphic_style actions
- refers-to: app/routers/mcp.py :: TOOLS attributes, apply_effect, graphic_style, set_appearance
- kind: explainer
- logged: v0.17.0 · 2026-10-08

`attributes` mirrors the Attributes panel: `fill_rule` sets nonzero or evenodd on paths and compound paths (groups pass it down), `reverse` reverses path direction (one compound subpath when its own id is passed), and `note` sets the object note; it answers with each object's rule and note. `apply_effect` gained `item`, an index into `ap.items` as `get_object` lists it, for effects on one fill or stroke; 3D effects are refused there because they turn the whole object. `graphic_style` gained `redefine`, `break_link`, `libraries` and `load_library`, and `apply` with `library` adds one library style to the document and applies it. `set_appearance` says that groups and layers have their own stack. The catalogue is at 67 tools.

### app/routers/mcp.py · graph, variables and actions tools
- refers-to: app/routers/mcp.py :: TOOLS graph, variables, actions; setup/agents.py :: GROUPS
- kind: explainer
- logged: v0.20.0 · 2026-10-10

Three tools run in the window like every other: graph (create, update, get, make_design), variables (list, make, bind, unbind, rename, delete, capture, update, import, show, export) and actions (list, play, batch). Their folder arguments are not handled by _run here: the window writes and reads through batch.py, which it may call because it has the app origin. setup/agents.py lists graph and variables under Graphs and data and actions under Commands.

### app/routers/mcp.py · perspective tool
- refers-to: app/routers/mcp.py :: TOOLS perspective; setup/agents.py :: GROUPS
- kind: explainer
- logged: v0.21.0 · 2026-10-10

One tool covers the perspective grid with an action: get, grid (preset or type plus the Define Grid values, show, lock, snap, active_plane), draw (a shape in plane coordinates), place, attach, move, scale, release and match_plane. Agents say horizontal for the ground plane, as Illustrator's menus do; the engine calls it floor. Plane coordinates are explained in the description because an agent cannot see the grid's local frames; get reports each plane's extent in them. It runs in the window and needs nothing from _run. setup/agents.py lists it under Drawing.

### app/routers/mcp.py · EPS, DXF, DWG and the generative tools
- refers-to: app/routers/mcp.py :: _OPENABLE, _PLACEABLE, _EXPORTS, _run, open_file, export_file, place_image, generative_shape_fill, generate_patterns, retype; setup/agents.py :: GROUPS
- kind: explainer
- logged: v0.23.0 · 2026-10-10

.eps, .epsf, .ps and .dxf open; .eps and .dxf place; .eps and .dxf export (the window builds the bytes, _write writes them). A .dwg path is answered in _run before the extension check with the sentence that DWG is not read and to save a DXF, rather than the generic list of extensions. The new parameters on open_file, place_image and export_file are optional with defaults, so older calls are unchanged. generative_shape_fill, generate_patterns and retype run in the window, which calls /api/llm/generate on the person's configured model; they are marked openWorld because that model may be a remote service the person chose. setup/agents.py lists retype under Type and the other two under a new Generative group.

## app/services/llm.py

### app/services/llm.py · generate and the vision flag
- refers-to: app/services/llm.py :: generate, save, status; app/routers/llm.py :: generate, settings
- kind: rationale
- logged: v0.23.0 · 2026-10-10

`generate` is one chat completion with an optional system message and, when the person marked the model as reading images (`vision` in llm.json, the Preferences checkbox The model reads images), an image as an OpenAI-style image_url content part with a data URL. It goes to the same base URL, model and key as the Assistant through `_call`, so no other service is ever contacted, and an unset model gives the same 428 sentence. Without the vision flag an image request is refused before anything is sent, because many local models reject image parts with an unhelpful error. Temperature and max_tokens are clamped; the answer text is capped at 400 KB. The route takes JSON and returns {text, model}.

## app/routers/batch.py

### app/routers/batch.py · library and folder access for the window
- refers-to: app/routers/batch.py :: actions_list, actions_save, actions_delete, files_list, files_read, files_write, _folder, READABLE, WRITABLE
- kind: rationale
- logged: v0.20.0 · 2026-10-10

Action sets are .fpaction JSON files in the data folder's Actions directory, one per set named after it (no slashes or control characters, 16 MiB cap). Batch and data merge need to list a folder, read the files in it and write results to another; those endpoints read and write any absolute path, so every one is a POST that refuses requests without formpath's own Origin (mcp._app_origin, the same check that guards the agent bridge): a web page cannot call them, and a page that sends no Origin is refused too. Reads are limited to the formats formpath opens plus CSV, TSV, text, JSON, XML and .fpaction; writes to the formats it exports plus text, CSV, JSON, .fpaction and zip, with the file name reduced to a plain name and the destination folder created when missing. 512 MiB caps both directions.

### app/routers/batch.py · stat, read headers and folders for linked images
- refers-to: app/routers/batch.py :: files_stat, files_read, files_list; app/services/project_format.py :: _walk; app/routers/mcp.py :: place_image, links, _run
- kind: rationale
- logged: v0.22.0 · 2026-10-10

Linked images need the size and modified time of their files: files_stat answers up to 2000 paths in one POST (missing or non-file paths answer exists false, never an error) so the window can poll every few seconds cheaply, and files_read now sends X-Formpath-Size, X-Formpath-Mtime and X-Formpath-Path with the bytes so the values match the pixels read. The name and path headers are percent-encoded because response headers are Latin-1 and a file name may not be. files_list takes dirs true to also return the subfolder names and the parent folder, for the window's file chooser; without it the answer is as before. The same Origin rule guards all three. The project validator accepts an image node whose asset is absent when it carries linked (the person chose not to keep previews of linked images). place_image with link true hands the window the path instead of the bytes, and the links tool runs in the window, which reads files through these endpoints.

## app/routers/projects.py

### app/routers/projects.py · save conflicts
- refers-to: app/routers/projects.py :: save
- kind: explainer
- logged: v0.9.0 · 2026-10-07

Saving compares the version the window opened with the file's current version; if another device or window changed it, the incoming save is written beside it as a conflict copy and both are kept.

### app/routers/projects.py · moving the library is all or nothing
- refers-to: app/routers/projects.py :: set_folder
- kind: fix
- logged: v0.53.1 · 2026-11-10

`PUT /api/projects/folder` with `move` copied and deleted one project at a time and wrote `library.json` only after the loop. When a copy failed half-way (disk full, permission, a short copy), the projects already moved were gone from the old folder while the library still pointed there, so they disappeared from the app; an `OSError` from `copy2` was an unhandled 500. A name taken twice (`X.fpth` and `X (moved).fpth` both in the new folder) made `copy2` overwrite the earlier `X (moved).fpth`. Now every project is copied first; on any failure the copies made so far are removed, nothing is deleted, `library.json` is left as it was, and the answer is a 400 naming the file and the reason. Only after every copy succeeded are the originals deleted (one that cannot be deleted stays in both folders). A taken name tries `X (moved)`, then `X (moved 2)`, `X (moved 3)` and so on. Checked in a scratch run with `copy2` failing on the second of three projects: 400 "B.fpth could not be moved (No space left on device); nothing was moved.", all three still in the old folder, the new folder as before and the library still on the old folder; then a clean move moved 3, with `A.fpth` landing as `A (moved 2).fpth` and the existing `A (moved).fpth` untouched. The backend tests pass. `library.json` is still written in place, not through a temp file.

## app/routers/fonts.py

### app/routers/fonts.py · find and file
- refers-to: app/routers/fonts.py :: find, font_file
- kind: explainer
- logged: v0.9.0 · 2026-10-07

The browser and the desktop web views cannot read installed fonts, so the engine finds a face by family and style and serves its file by an opaque id; the frontend parses it with opentype.js for type outlines and PDF.

## app/services/fonts.py

### app/services/fonts.py · scan
- refers-to: app/services/fonts.py :: module
- kind: explainer
- logged: v0.9.0 · 2026-10-07

Scans the system font folders for macOS, Windows and Linux once and caches the list; ids are hashes of paths so no path leaves the engine.

### app/services/fonts.py · fontconfig folders
- refers-to: app/services/fonts.py :: _dirs
- kind: explainer
- logged: v0.13.0 · 2026-10-07

On Linux the `dir` entries of fontconfig's configuration are added to the standard folders, so fonts a distribution installs outside `/usr/share/fonts` (TeX Live's OpenType fonts, for instance) are listed as the desktop lists them. Relative entries are skipped, since the home folders are already scanned, and folders inside a scanned folder are not added twice.

### app/services/fonts.py · variable fonts
- refers-to: app/services/fonts.py :: _has_table, _members, _scan, listing, find
- kind: rationale
- logged: v0.18.0 · 2026-10-08

Each listed face now carries `variable`, true when its table directory has an `fvar` table, so the Character panel can mark and filter variable families without downloading them; the field is new and optional, so older clients ignore it. A variable family is listed by its files (Lora Regular and Lora Italic) while the window asks for named instances (Lora SemiBold, Lora Bold Italic), which match no file's style. `find` used to fall back to the family's Regular for any unknown style, which sent italic instances to the upright file; it now keeps to faces of the same slant (italic or oblique against upright), prefers variable files and then the plain Regular or Italic. Static families resolve as before, except that an unknown italic style now finds the family's Italic instead of its Regular.

## app/services/terminal.py

### app/services/terminal.py · engine PTYs
- refers-to: app/services/terminal.py :: Session, open_session, restart, write, resize, close, base_env, bind, call_in_loop
- kind: explainer
- logged: v0.24.0 · 2026-10-15

The terminal dock's shells are engine-owned PTYs, as formlit and formvis keep them: `ptyprocess` on macOS and Linux, `pywinpty` on Windows. A session holds its argv, environment and kind (`shell` or `claude`), a 256 KB scrollback ring and a set of subscriber queues; a reader thread per process pushes output to the queues through the event loop bound at startup (`main.lifespan` calls `bind`), so a WebSocket that attaches later gets the scrollback and then the live text. `restart` bumps a generation number so the old reader thread stops delivering, clears the scrollback and sends `ESC c` so xterm resets. The shell starts in the repository when the engine runs from a checkout (so `./formpath cli` and `formpath claude` work inside it) and in the home folder in the frozen desktop build. `base_env` sets `FORMPATH_TERMINAL`, `FORMPATH_ENGINE_URL`, `FORMPATH_MCP_URL` and `FORMPATH_URL`, and puts the repository on `PATH` outside the frozen build.

## app/routers/terminal.py

### app/routers/terminal.py · local only
- refers-to: app/routers/terminal.py :: origin_ok, require_local, attach
- kind: warning-context
- logged: v0.24.0 · 2026-10-15

A terminal is a shell on this computer, so every route and the WebSocket refuse a request whose Host is not a loopback name (a page that rebinds its domain to 127.0.0.1 still sends its own Host) and whose Origin is neither a configured CORS origin nor a loopback or `tauri://` origin. WebSockets are not covered by CORS, which is why the check is explicit. Output frames are text; the only control message (`exit`) is a binary frame, so shell output can never be read as one. `terminal_text` strips ANSI codes for `read`, which the CLI and agents use.

## app/services/claude_code.py

### app/services/claude_code.py · Claude Code in the window
- refers-to: app/services/claude_code.py :: cli, info, argv, open_tab, mcp_config, INAPP_TOKEN, chat_send, _run, chat_sessions, chat_adopt
- kind: explainer
- logged: v0.24.0 · 2026-10-15

Follows formlit's design. The Claude Code button runs the person's own `claude` (Preferences path, `FORMPATH_CLAUDE_BIN`, `PATH`, the usual install folders, then a login shell's `command -v`) in a PTY tab of kind `claude`, started through the login shell so the person's `PATH` and Node are found, with `--mcp-config` naming formpath's `/mcp` over HTTP plus the `x-formpath-inapp` header, `--allowedTools mcp__formpath` and a note appended to the system prompt. The token is minted per engine start and never written to disk, so only programs the engine starts carry it. The Chat tab runs `claude -p ... --output-format stream-json --include-partial-messages` per message, resuming the same session id, and publishes start, delta, tool, toolDone, usage, done, reset and adopted events to the chat WebSocket; tool result pictures are saved under the data folder's `Chat` and served by name only. Sign-in stays Claude Code's own: nothing here reads or stores a credential. `chat_sessions` reads Claude Code's own transcripts for the agent folder so a conversation started in a tab can be continued in Chat, and Open in Claude Code resumes a Chat conversation in a tab.

### app/services/claude_code.py · the person's text comes after `--`
- refers-to: app/services/claude_code.py :: argv, _chat_argv
- kind: fix
- logged: v0.53.1 · 2026-11-10

The Chat message and the tab's first message were positional arguments among the options (`-p <text> --output-format ...`, and the prompt appended after `--resume`), so a message starting with "-", such as a Markdown bullet `- make the circle red` or `--help me align these`, was read by Claude Code as an option: "unknown option" and the Chat answered "Claude Code stopped before answering". Both builders now put every option first and pass the text after `--`, the end-of-options marker. Checked against the installed Claude Code 2.1.322 with no sign-in: `-p --output-format text --help-me` fails with "unknown option '--help-me'", while `-p --output-format text -- --help-me` and the full Chat argument list ending in `-- '- red circle'` both get past parsing to "Not logged in"; `_chat_argv` ends in `--resume S1 -- '- red circle'`; the backend tests pass.

### app/services/claude_code.py · the transcripts folder for non-ASCII paths
- refers-to: app/services/claude_code.py :: _project_dir, chat_sessions, chat_adopt
- kind: fix
- logged: v0.53.1 · 2026-11-10

Claude Code names a project's transcript folder by turning every character outside ASCII letters and digits into "-", but `_project_dir` used `str.isalnum()`, which keeps é, ü and other letters. For an agent folder under a home such as `/Users/josé`, Chat looked in a folder that does not exist: no conversations to continue, and adopting one failed with "No Claude Code conversation was found". The test is now ASCII letters and digits only. Checked: the installed Claude Code 2.1.322 run in a folder named `josé_ü` reports its project folder as `...-jos---`, and `_project_dir` now gives the same name; the backend tests pass. Not checked: Claude Code's handling of very long paths.

### app/routers/mcp.py · in-app token
- refers-to: app/routers/mcp.py :: _inapp, _call, _ask, bridge_next (eligible)
- kind: rationale
- logged: v0.24.0 · 2026-10-15

A `tools/call` carrying the engine's in-app token sets the `_inapp` context variable, which skips the outside-agent consent question in `_call` and marks the queued item `inapp` so the window's long poll delivers it even while outside agents are not allowed. Every other client still meets the question and the window session secret. The window must still be open: the token removes the question, not the window.

### app/routers/mcp.py · a call that timed out leaves the queue
- refers-to: app/routers/mcp.py :: _ask, _put, _pending, bridge_next
- kind: fix
- logged: v0.53.1 · 2026-11-10

`_ask` queued the call for the window and, when the wait ran out (600 s for a tool, 180 s for `__consent__`), told the agent it failed but left the item in `_pending`; its `finally` cleared only `_waiting` and `_delivered`. Trigger: an agent calls a tool while the window was live in the last 30 s, then the window closes or stops polling before it takes the call. The next window to open, minutes or hours later, received and ran it: a stale draw, delete or `__open` changed the person's current document, or a stale consent question appeared. `_ask` now keeps the queued dict and removes it from `_pending` in the `finally` (a `ValueError` means the window already took it). Checked: `_ask("x", {}, 0.05)` with no window returns None and leaves `_pending` and `_waiting` empty; the backend tests pass. Left as it was: `bridge_next` puts a taken item back at the front when the window disconnects between taking and answering; if the call's wait ends in that same moment, the item could still stay queued.

### app/routers/mcp.py · a window that never polled is not live on a machine that has just started
- refers-to: app/routers/mcp.py :: _live, _open_window, _seen, _opened_at
- kind: fix
- logged: v0.53.2 · 2026-11-11

`_seen` and `_opened_at` start at 0.0 and were compared with `time.monotonic()` as if 0.0 were long ago. On Linux, macOS and Windows that clock counts from when the machine started, so for the first 30 s after a start `_live()` answered true with no window ever seen, and for the first 60 s `_open_window()` answered false as if a window had just been opened. An agent call in that half minute did not get "formpath is not open": it was queued for consent and waited 180 s for a window that was not there, and nothing opened the window for it. This is what failed CI on the merge of pull request 5: the runner had been up for under 30 s when `tests/test_f2_consent.py::test_with_no_window_every_tool_is_refused_and_nothing_is_queued` ran, the call waited for consent and the test's 40 s limit ended it with TimeoutError. The same tree had passed minutes earlier on a runner that had been up longer; the code is as old as 0.1.0. Both checks now treat 0.0 as never: `_live()` needs `_seen > 0` and `_open_window()` only holds back when `_opened_at > 0`. Reproduced with a scratch pytest plugin outside the repo that makes `time.monotonic()` read 3 s at the start of the run: before, that one test failed with TimeoutError after 40 s, as in CI; after, 108 passed, also with the clock starting at 29 s so that it crosses 30 s during the run.

## app/routers/commands.py

### app/routers/commands.py · the catalogue over HTTP
- refers-to: app/routers/commands.py :: mirror, listing, describe, run, _catalogue
- kind: explainer
- logged: v0.25.0 · 2026-10-15

The window mirrors its command catalogue here (`POST /api/commands/catalogue`) and the engine keeps it in memory and in the data folder's `commands-catalogue.json`, so `GET /api/commands?group=&text=` and `GET /api/commands/{id}` (with close-match suggestions on a miss) answer even when the window was opened in an earlier run. `POST /api/commands/{id}` takes the parameters as the JSON body and runs the command through the MCP router's `_call("run_command")`, which means the window must be open and the outside-agent question applies, exactly as for MCP clients; a request carrying the in-app token (the terminal dock's shells have it in `FORMPATH_INAPP_TOKEN`, which `setup/cli.py` sends) skips the question. All routes are local only.

### app/services/terminal.py · the dock's shells carry the in-app token
- refers-to: app/services/terminal.py :: base_env
- kind: rationale
- logged: v0.25.0 · 2026-10-15

A shell in the dock is the person's own terminal inside the window they are using, so `./formpath cli run ...` typed there should not ask them whether an outside agent may act. The token is per engine start and lives only in the environment of programs the engine starts.

## app/services/spell.py

### app/services/spell.py · spell check and personal dictionary

- refers-to: app/services/spell.py :: check, dictionary, edit_dictionary; app/routers/spell.py
- kind: explainer
- logged: v0.29.0 · 2026-10-15

`POST /api/spell/check` takes words and a language and returns only the unknown ones, each with up to 6 suggestions ranked by word frequency, on pyspellchecker (MIT) word lists; languages without a list fall back to English. The personal dictionary is `spell-dictionary.json` in the data folder, edited with `POST /api/spell/dictionary` (add and remove lists) and read with the matching GET. Every route requires a loopback origin and host like the terminal routes.

### app/services/fonts.py · similar

- refers-to: app/services/fonts.py :: similar, _measure; app/routers/fonts.py :: similar
- kind: explainer
- logged: v0.29.0 · 2026-10-15

`GET /api/fonts/similar?id=` scores every other installed family against a font from tables read directly with struct: weight and width class, OS/2 family class and PANOSE serif style, italic flag and post italic angle, x-height and cap-height over the em, and average advance. The best style of each family is kept and the ten nearest return with a 0 to 100 score. Glyph outlines are not parsed, so the serif test rests on PANOSE and the family class.

## app/services/package.py

### app/services/package.py · Package
- refers-to: app/services/package.py :: build; app/routers/projects.py :: package_full
- kind: explainer
- logged: v0.30.0 · 2026-10-15

`POST /api/projects/package-full` writes `<name> Folder` holding the .fpth, a `Links` folder of every linked image copied from its path, a `Fonts` folder of the installed font files the fonts service finds for the families used, and `<name> report.txt` (Document Info as text, built by the frontend). With `relink_copies` the manifest's `linked.path` values are rewritten to the copies. With `as_zip` it returns a zip instead of touching the disk. The route reads arbitrary paths, so it requires a loopback client and Host. Only image-like extensions under 1 GiB are copied; anything missing is listed in the reply, never fatal. An existing destination folder is refused rather than merged.

## app/services/package.py

### app/services/package.py · bundled fonts uploaded by the frontend
- refers-to: app/services/package.py :: resolve_fonts, build; app/routers/projects.py :: package_full
- kind: rationale
- logged: v0.31.0 · 2026-10-15

A bundled family such as JetBrains Mono has no installed file, so `resolve_fonts` found nothing and the Fonts folder was never written. `package-full` now accepts `font_files` (at most 32 uploads, 64 MiB each) and a `font_map` JSON of file name to "Family|Style"; the fonts service still wins, and an uploaded face is copied into Fonts only for a family it cannot find. The name must pass `safe_name`.

## app/routers/mcp.py

### app/routers/mcp.py · text_to_vector and generative_recolor
- refers-to: app/routers/mcp.py :: TOOLS
- kind: explainer
- logged: v0.31.0 · 2026-10-15

Two tools join the Generative group beside generative_shape_fill. Both run in the window through the bridge, call the language model set for the Assistant through the existing llm generate route, and refuse with a clear message when no model is set or Show generative features is off.

### app/routers/mcp.py · export_file live_text
- refers-to: app/routers/mcp.py :: TOOLS export_file
- kind: explainer
- logged: v0.32.0 · 2026-10-15

export_file takes live_text (default true) for PDF. The parameter rides in the existing rest of the arguments to the bridge, which passes it to exportPdf as liveText. It is an addition beside outline_text, so no existing name changed.

## app/services/subset.py

### app/services/subset.py · font subsets for PDF live text
- refers-to: app/services/subset.py :: build; app/routers/fonts.py :: subset_font; setup/freeze_backend :: --collect-submodules fontTools
- kind: rationale
- logged: v0.32.0 · 2026-10-15

POST /api/fonts/subset takes gids (JSON list), optional axes (JSON tag to number) and either font_id of an installed font or the font file itself (bundled Inter and JetBrains Mono live in the frontend, and a WOFF is read as is). It keeps glyph ids (retain_gids) so the PDF can use Identity for CIDToGIDMap and CID equals gid, drops layout tables, and writes plain sfnt. A variable font is fixed at the requested axis values with fontTools.varLib.instancer, every axis pinned (unlisted ones at their default), because a PDF cannot carry variations; any failure, and CFF2 outlines, answer 422 with what to do and the frontend then outlines that text. The reply header X-Font-Outlines says truetype or cff so the frontend picks FontFile2 or FontFile3. Like package-full the route requires a loopback client and Host, since font_id reads a file from this computer. fontTools is imported lazily for the instancer, which PyInstaller cannot see, so the freeze scripts use --collect-submodules fontTools; fonttools 4.67.0 (MIT) is pinned in requirements.txt and requirements_macos.txt and listed in NOTICE.md.

## app/services/color.py

### app/services/color.py · profile listing, ids and the generated CMYK profile
- refers-to: app/services/color.py :: listing, generic_cmyk_bytes, build_generic_cmyk, srgb_bytes; app/routers/color.py
- kind: rationale
- logged: v0.32.0 · 2026-10-15

Pillow 12.3.0 (LittleCMS 2) is a new dependency, pinned in requirements.txt and requirements_macos.txt and listed in NOTICE.md; it is imported lazily so the engine still starts without it and the routes answer with what to run. Profile ids are the sha1 of the bytes. lcms writes the creation time into its built-in sRGB, so its bytes (and id) changed every second; both built-ins are therefore cached under `profiles/.builtin/` on first use and the folder scan skips dot folders. formpath Generic CMYK is written in Python with struct: an ICC v2 output profile (prtr, CMYK, Lab PCS) with A2B0 to A2B2 sharing one 11 point lut16 and B2A0 to B2A2 sharing one 17 point lut16. The forward model is a Neugebauer model with Yule-Nielsen n 2.0 over 16 primaries given as Lab values of a generic coated press, dot gain of 15 percent (17 for black) at 50 percent, relative to its own paper, with the paper as the media white point. The separation table solves Lab to CMYK per node by Gauss-Newton on CMY with black fixed from lightness and chroma (a medium GCR), then limits total ink to 300 percent. It takes about 2 seconds to build once. It is a generic model, not a characterisation of FOGRA, SWOP or any press, and its copyright tag says so.

### app/routers/color.py · loopback only, table layouts
- refers-to: app/routers/color.py :: lut_rgb_to_cmyk, lut_cmyk_to_rgb, lut_proof; app/services/color.py :: rgb_to_cmyk, cmyk_to_rgb, proof
- kind: rationale
- logged: v0.32.0 · 2026-10-15

Every route uses origin_ok from terminal.py because uploads write to the data folder and the listing reads system folders. The table routes are POST with JSON and return raw bytes: RGB to CMYK is grid^3 by 4 (red slowest, blue fastest, 17 points), CMYK to RGB is grid^4 by 3 (cyan slowest, black fastest, 9 or 11 points), proof is grid^3 by 3 (17 or 33). Proof uses buildProofTransform with the document intent into the device and relative colorimetric (absolute with Simulate Paper Color) into sRGB; Simulate Black Ink drops black point compensation. The monitor is the built-in sRGB until the display profile is read. Transforms are cached by profile ids, intent and flags; the transform cache and the lock are reentrant because building a transform reads profile bytes through the same listing.

### app/services/dwg.py · DWG through an installed converter
- refers-to: app/services/dwg.py :: converters, to_dxf; app/routers/io.py :: dwg_to_dxf
- kind: rationale
- logged: v0.32.0 · 2026-10-15

DWG is read by converting it to DXF with a program already on the computer, then through the existing DXF reader, bc no DWG library is under a licence formpath can ship (LibreDWG is GPL 3, the ODA SDK is commercial), and running either as a separate program keeps formpath Apache 2.0. The ODA File Converter is tried first (free, reads every DWG release, found on PATH, at FORMPATH_ODA_CONVERTER or at its default install folder per OS), then LibreDWG's dwg2dxf. Qt's offscreen platform is set on Linux without a display bc the ODA converter is a Qt program. Without a converter the call answers 422 with where to get one. Since v0.35.0 the window reads DWG itself (frontend src/io/dwg.ts) and only calls this route for a version the native reader does not cover (R2007 and older); the MCP open_file and place_image tools no longer convert in the engine, they hand the window the .dwg bytes like any other file and the window falls back to this route.


## app/services/display.py

### app/services/display.py · finding the display profile
- refers-to: app/services/display.py :: detect, _colord, _xatom, _mac, _windows; app/services/color.py :: display_profile, _monitor, preserve; app/routers/color.py :: display_profile
- kind: rationale
- logged: v0.34.0 · 2026-10-15

Order: FORMPATH_DISPLAY_PROFILE (a path, for people whose desktop does not report one), then the platform. Windows asks GetICMProfileW for the primary display through ctypes. macOS asks CoreGraphics for the main display's colour space and its ICC data (ColorSync). Linux asks colord first (`colormgr get-devices-by-kind display`, then the first device's profile file) and falls back to the `_ICC_PROFILE` X11 root atom through xprop. All of them are wrapped, return None on any failure, and the answer is cached for 30 s because the route is hit when proofing starts. GET /api/color/display-profile returns `{"profile": null}` when nothing was found and the proof then uses the built-in sRGB monitor. Verified here: the env path, and the colord and X11 parsers against stand-in colormgr and xprop scripts; no real colord, ColorSync or Windows display was available, so the macOS and Windows paths and the real colormgr output format are untested.

### app/services/color.py · the preserve table
- refers-to: app/services/color.py :: preserve; app/routers/color.py :: lut_preserve
- kind: rationale
- logged: v0.34.0 · 2026-10-15

POST /api/color/lut/preserve returns a CMYK grid (grid^4 by 3, cyan slowest) of working-RGB pre-images: one transform takes the device CMYK to the monitor with the proof intent, a second takes the monitor back to the working RGB with the same intent and black point compensation. The browser draws CMYK colours through it so that the proof pass, which goes the other way, lands near the raw CMYK-to-monitor colour. It is limited to the working RGB gamut (values clip at 0 and 255).

### app/services/color.py · no real CMYK press profile is bundled
- refers-to: app/services/color.py :: generic_cmyk_bytes, listing; app/routers/color.py :: upload_profile
- kind: rationale
- logged: v0.37.0 · 2026-10-16

Decision: formpath still ships only the built-in sRGB and the synthetic formpath Generic CMYK; no press profile (FOGRA, SWOP, GRACoL, Japan Color, PSO) is added to the tree. What was checked: pip has no package carrying ICC press profiles under any name tried (icc-profiles, iccprofiles, icc_profiles, colour-icc-profiles and similar all return no distribution); on npm the transicc package (MIT code, 1.2.1) bundles 27 CMYK profiles and the imprint-pdf print package (Apache 2.0) carries none. The licence of the code does not cover the profiles inside transicc. The Adobe ones (SWOP v2 and 2006, FOGRA27, 28, 29 and 39, GRACoL 2006, the Japan Color set) carry only the line Copyright Adobe Systems and one of them points to Adobe's EULA, which restricts redistribution, so they are out. The ECI ones from 2008 on (PSO Coated v3 style NPscreen, PSO Uncoated, LWC, MFC, SNP) carry the text: made available by ECI with permission of Heidelberger Druckmaschinen AG, may be used, embedded, exchanged and shared without restriction, may not be altered or sold without written permission of ECI. That is a real grant of redistribution, but the no-sale and no-alteration conditions are field of use limits that Apache 2.0 does not let formpath pass on (anyone may sell an Apache licensed build), and the older ISO Coated v2 and Uncoated Yellowish files carry only a Heidelberger copyright line with no grant at all, so no profile is clearly under terms compatible with Apache 2.0 and none is bundled. Ghostscript's default_cmyk.icc is AGPL and stays out. People who need a press condition load the file with Edit > Color Settings > Load Profile (the engine stores it under the data folder, ECI offers the ISO Coated and PSO profiles at eci.org for free download). The verification here used FOGRA39L Coated, already loaded in this machine's data folder, and nothing from it was copied into the repo. If ECI publishes the profiles under a licence without the sale and alteration clauses, or the project accepts third party assets under their own terms listed in NOTICE.md, bundling PSO Coated NPscreen (1.8 MB) is the first candidate; the listing, upload and LUT code need no change for it.

### app/routers/mcp.py · export_file writes .dwg
- refers-to: app/routers/mcp.py :: TOOLS, export_file; frontend/src/automation/agent-bridge.ts :: export_file
- kind: decision
- logged: v0.38.0 · 2026-10-16

export_file accepts a .dwg path next to .dxf: the extension list, the description and the dxf_version text now say that .dwg is written as AutoCAD 2000 and that R12 is refused for it. The writing itself happens in the window (frontend/src/io/dwg-write.ts), so the engine only passes the format through; `./formpath agents sync` regenerated the tool reference and the .agents mirror. The DWG writer was built clean room: spec as remembered, byte-level study of samples, LibreDWG only as a black box (dwgread and dwg2dxf output), no GPL code read or copied.

### app/routers/mcp.py · gradient method in set_paint

- refers-to: app/routers/mcp.py :: _COLOR; frontend/src/engine/paint.ts :: paintFromInput
- kind: decision
- logged: v0.43.0 · 2026-10-16

The shared colour description for set_paint and the other paint parameters now documents `method: classic|perceptual` on a linear or radial gradient. It is a description change only (no new parameter on the schema level, the paint is a free object), and ./formpath agents sync regenerated the tool reference.

### app/services/rgb_profiles.py · built-in Adobe RGB (1998) compatible and Display P3
- refers-to: app/services/rgb_profiles.py :: build, SPACES; app/services/color.py :: _entries, profile_bytes
- kind: decision
- logged: v0.47.0 · 2026-10-16

formpath writes both RGB working spaces itself as ICC v2.4 matrix/TRC profiles from the published primaries (Adobe RGB: 0.64/0.33, 0.21/0.71, 0.15/0.06, D65, gamma 563/256; Display P3: 0.680/0.320, 0.265/0.690, 0.150/0.060, D65, sRGB curve as a 1024 point table). The colorants are the D65 matrix Bradford-adapted to the D50 PCS and a chad tag records the adaptation; no vendor file is copied. They are named "Adobe RGB (1998) compatible" and "Display P3", listed as builtin, and found by name in profile_bytes. Checked with PIL.ImageCms as a black box: both parse, colorants match the known D50 values (Adobe R 0.6097 0.3111 0.0195, P3 R 0.5151 0.2412 -0.0011) and white, mid grey and primaries convert to sRGB as expected.

### app/services/color.py · lists and serves the new RGB profiles
- refers-to: app/services/color.py :: _entries, profile_bytes
- kind: decision
- logged: v0.47.0 · 2026-10-16

_entries adds the two profiles after the generic CMYK so the first builtin RGB stays sRGB, which the frontend default lookup relies on; profile_bytes serves them by name.

### app/routers/mcp.py · psd_edit on export_file
- refers-to: app/routers/mcp.py :: export_file
- kind: decision
- logged: v0.44.0 · 2026-10-16

The bridge already read `psd_edit` (default true) after the editable PSD writer landed, but the catalogue did not declare it, so agents could not discover it. export_file now declares `psd_edit` beside `psd_layers`, and its description says what a .psd holds with and without it: Photoshop groups, editable type layers and shape layers, or one pixel layer per top-level layer. ./formpath agents sync regenerated the tool reference.

## app/main.py

### app/main.py · .js, .mjs and .css keep their types on Windows
- refers-to: app/main.py :: the three mimetypes.add_type calls after the last import
- kind: rationale
- logged: v0.52.8 · 2026-10-31

Python's `mimetypes` takes file types from the Windows registry (`HKEY_CLASSES_ROOT\.js`, value `Content Type`) over its own table, and some installers and editors set `.js` to `text/plain`. On those PCs the engine served the built window's scripts as `text/plain`, WebView2 refused every module script under strict MIME checking, and the desktop window stayed blank; macOS, Linux, dev mode (Vite serves the page) and Windows PCs with the default value never showed it. The three calls pin `.js` and `.mjs` to `text/javascript` and `.css` to `text/css`, which covers `StaticFiles`, `FileResponse` and any direct `guess_type`. They sit after the last import, not above the imports: a module that re-reads the registry while importing cannot undo them, and no import follows a statement (E402). They look redundant off Windows; keep them. Repro on a Windows PC: `reg add "HKCU\Software\Classes\.js" /v "Content Type" /d "text/plain" /f`, then launch the rebuilt app; restore with `/d "text/javascript"`. Checked here: with the table poisoned to `text/plain` for js, mjs and css through `mimetypes.init(files=...)`, the three calls return `text/javascript`, `text/javascript` and `text/css`; `py_compile` passes. Not yet run on a Windows PC.

## formpath and setup (the launchers)

### formpath · mcp, cli and i18n run a Python that is new enough
- refers-to: formpath :: the mcp, cli and i18n case; setup/lib.sh :: fp_python; setup/mcp_stdio.py, setup/cli.py, setup/i18n.py
- kind: fix
- logged: v0.53.1 · 2026-11-10

`./formpath mcp`, `cli` and `i18n` ran a bare `python3`, skipping the version check the other launchers make through `fp_python`. The three scripts use `X | None` annotations, which Python 3.9 evaluates at definition time and rejects with `TypeError: unsupported operand type(s) for |`, so an MCP client started from the macOS GUI (minimal `PATH`, where `/usr/bin/python3` is 3.9) saw the formpath server die at once; in Git Bash on Windows, where only `python` may exist, the command was not found. The three arms are now one: source `setup/lib.sh`, take `fp_python` (3.12 or newer, `python` last) and stop with "Python 3.12 or newer is required" on stderr when there is none, then exec the script with it. Where only an old Python is on `PATH` the command still cannot run, but it now says why instead of a traceback. Checked: `bash -n formpath`; `./formpath i18n check` exits 0, `./formpath cli` prints its usage, and `./formpath mcp` starts the bridge, which found no engine and started one, on this machine (Python 3.13). Not run on macOS or in Git Bash.

### setup/python.bat · returns Python's exit code
- refers-to: setup/python.bat; formpath.bat :: mcp, i18n, cli, claude, agents
- kind: fix
- logged: v0.53.1 · 2026-11-10

`( "%PY%" %* & exit /b %ERRORLEVEL% )` has `%ERRORLEVEL%` expanded when cmd parses the line, before Python runs, so the script returned the errorlevel from before (normally 0) and `formpath.bat agents sync --check`, `i18n check` and a failed `cli run` reported success. The same held for the `py -3` line. Both now end in a bare `exit /b`, which keeps the errorlevel current when it runs; the last two lines were already correct. CRLF endings kept. Not run on Windows: reasoned from cmd's parsing rules (percent expansion happens once per parsed line or block; `exit /b` without a number keeps the current errorlevel).

### setup/mcp_stdio.py · a slow answer is not a dead engine
- refers-to: setup/mcp_stdio.py :: forward, start_engine; app/routers/mcp.py :: _call, _ask
- kind: fix
- logged: v0.53.1 · 2026-11-10

`forward` waited 660 s for the engine, but one `tools/call` can take up to 845 s there (20 s for a live window, 45 s for a new one, 180 s for consent, 600 s for the tool). The read timeout is a `TimeoutError`, an `OSError`, so it fell into the "the engine is not answering" branch: the bridge started `./formpath serve` beside the running engine, `/api/version` answered 200 from the old one, and the same JSON-RPC request was posted again, so a draw or delete ran twice. A timeout (raised directly, or as the reason of a `URLError`) now answers the call once with "formpath did not answer in time" and never restarts or reposts; the wait is 900 s, above the engine's own longest. Checked: against a stub that takes 3 s, with the wait cut to 1 s for the check, the bridge answered the JSON-RPC error with the request's id and the stub saw one POST.

### setup/clean.bat · --all removes the venv on its own
- refers-to: setup/clean.bat :: --all
- kind: fix
- logged: v0.53.1 · 2026-11-10

The `--all` line was `( if exist frontend\node_modules rmdir ... & if exist backend\venv rmdir ... )`. In cmd, everything after an `if` condition on the same line, `&` included, is the `if`'s command, so the venv was removed only when `frontend\node_modules` existed, and `formpath.bat clean --all` left `backend\venv` in place once node_modules was gone. The two removals are now separate lines inside the block. CRLF endings kept. Not run on Windows: reasoned from cmd's parsing of `if` with `&`.

### setup/check, counts, doctor and formpath agents · the Windows venv layout
- refers-to: setup/check :: py; setup/counts :: py; setup/doctor :: vpy; formpath :: agents; setup/lib.sh :: fp_venv
- kind: fix
- logged: v0.53.1 · 2026-11-10

These four looked only at `backend/venv/bin/python`. In Git Bash on Windows the venv's interpreter is `backend/venv/Scripts/python.exe`, so `./formpath check` (engine self-check, harness sync check), `counts` and `agents` fell back to the system Python and failed to import fastapi although the venv was installed, and `doctor` skipped its keyring check. Each now tries `Scripts/python.exe` when `bin/python` is not there, the same two layouts `fp_venv` already accepts; the fallbacks after it are unchanged. Checked: `bash -n` on the four files; `./formpath doctor` runs as before on Linux. Not run in Git Bash on Windows.

### setup/agents.py and setup/command_counts.py · read FORMPATH_DATA_DIR
- refers-to: setup/agents.py :: commands_reference; setup/command_counts.py :: load; app/core/config.py :: data_dir
- kind: fix
- logged: v0.53.1 · 2026-11-10

Both read the stored command catalogue from `FORMPATH_DATA`, a name nothing else sets, while the engine writes it to `FORMPATH_DATA_DIR` (or `~/Formpath`). With `FORMPATH_DATA_DIR` set, `./formpath agents sync` built the harness skill's `references/commands.md` from a stale or missing `~/Formpath/commands-catalogue.json`, and `counts --commands` fell back to the wrong file when the engine was not answering. Both now read `FORMPATH_DATA_DIR`, an empty value counting as unset and `~` expanded, as `config.data_dir` does. Checked: with `FORMPATH_DATA_DIR` pointing at a scratch catalogue, `commands_reference` rendered it and `command_counts.load` (engine port unreachable) returned its one command.

### build_app · the macOS bundle is named from productName
- refers-to: build_app :: product, app, the disk image stage, the install to Applications; src-tauri/tauri.conf.json :: productName
- kind: fix
- logged: v0.53.1 · 2026-11-10

Tauri names the macOS bundle after `productName`, which is "FormPath" since 0.52.9, but `build_app` still looked for `bundle/macos/formpath.app`. On a case-sensitive volume a full build ended in "the build finished but .../formpath.app is missing" and exit 1; on the usual case-insensitive volume it worked but put the app in the disk image and in Applications as `formpath.app`. The script now reads `productName` from `tauri.conf.json`, as it reads `version`, and uses `$product.app` for the bundle, the disk image stage and the installed copy. Left as they were: `pgrep -x formpath` and `tell application "formpath" to quit`, because the running process's name depends on the bundle's executable name, which was not checked here; the quit is a courtesy and the copy goes ahead either way. Checked: `bash -n build_app`, and the read gives "FormPath". Not run on macOS.

### setup/icon_rules.py · a check that keeps the sparkle icon out
- refers-to: setup/icon_rules.py; setup/line_counts.py :: check; setup/check, setup/check.bat; .github/workflows/ci.yml :: No sparkle icon
- kind: rationale
- logged: v0.54.0 · 2026-11-13

The guard has three layers. Signatures: the formvis banned paths, the removed formpath paths and helper-built `sparkle:` keys, read in every source, `.json` and `.js` file and in `demo/` and `demos/`. Names: in interface code only, any key or string named sparkle. Geometry: any SVG line with two or more closed four-point stars, or three or more stars and plus-shaped glints together. It runs from `./formpath check`, `check.bat`, `counts --check` and CI. It flagged all eight old lines before they were removed and finds nothing in the current formvis or formdeck icons.

### setup/mcpb.py, setup/mcp_stdio.py, setup/agents.py · the desktop extension, attach mode, the plugin manifest and attribution settings
- refers-to: setup/mcpb.py; setup/mcpb/manifest.json; setup/mcp_stdio.py :: --attach, FORMPATH_MCP_ATTACH; setup/agents.py (mirror loop); .claude-plugin/plugin.json; .claude/settings.json
- kind: rationale
- logged: v0.54.0 · 2026-11-13

`./formpath mcpb check` validates the manifest and `mcpb build DIR` writes `formpath-<version>.mcpb` with the version filled in from `frontend/src/version.ts`, so the manifest is not a version site. The extension runs `mcp --attach`, which never starts the engine: while it is down the bridge answers `initialize`, `tools/list` and `tools/call` itself with only a ping tool, and once the engine answers it sends `notifications/tools/list_changed`. Unknown flags to `./formpath mcp` exit 2. `agents sync` mirrors `formpath-skillset` to `.agents/skills` beside `formpath-harness`, and `sync --check` fails while either mirror drifts. `.claude/settings.json` turns Claude Code's attribution off (empty commit and pr text, no session link). Known gap: `./formpath counts --check` fails with "README.md has no line-count sentence"; the README had no such sentence before this release and CI does not run that check.

### app/core/window_key.py · only the app window can write, open a terminal or change the agent program
- refers-to: app/core/window_key.py :: WindowKeyGuard, OPEN, ticket, spend; app/main.py :: app.add_middleware; app/routers/system.py :: claim_window_key, window_ticket; app/routers/terminal.py; app/routers/claude_code.py; formpath_engine.py :: main
- kind: rationale
- logged: v0.55.0 · 2026-11-19

The engine makes one random key per start and keeps it in memory. The desktop shell starts the engine with `FORMPATH_WINDOW_KEY_STDOUT=1`; the engine then prints one `formpath-window-key: ` line, flushed, before it logs its address, and the shell hands the key to its own window only. From source there is no shell, so `POST /api/window/key` gives the key once per start and answers 409 afterwards (recorded as `secondWindowClaim` in `/api/capabilities`); with the variable set that route is 404. `WindowKeyGuard` is added once in `main.py`: every request whose method is not GET, HEAD or OPTIONS needs the key unless its path is on the open list, which holds `/mcp` (outside agents come in there and go through the consent question) and the bootstrap. A list of sensitive routes was not enough, because the window's own routes (file write, terminal, bridge) would be a way round `/mcp`. Reads that return something private (the terminal list and text, the Claude status, chat and sessions) also need the key. The two sockets (a terminal's stream and the chat stream) close with 4403 unless they carry a ticket made with the key; a ticket works once and lives 30 seconds, because a browser cannot set headers on a socket. The existing Host and Origin check stays. `tests/test_window_key_default.py` walks `app.openapi()` and fails when a write route answers without the key and is not on the list. The plug-in frames (sandboxed, no network) never call a route: they ask the page, which runs the tool in-process, so they need and receive no key.

### app/services/claude_code.py · one agent token per tab, in a private file
- refers-to: app/services/claude_code.py :: issue, revoke, is_inapp, sweep, argv, _chat_argv; app/services/terminal.py :: base_env, Session.token, close
- kind: rationale
- logged: v0.55.0 · 2026-11-19

This replaces the single token that every shell tab carried and that sat inside the `claude` command line (see the 0.25.0 entry on the dock's shells, kept as history). Each Claude Code tab and each Chat run now gets its own token, written to a mode 0600 file in `AgentTokens/` under the data folder and handed to `claude` as `--mcp-config <file>`; the token is in no command line and no environment, and a plain Terminal tab gets neither. Closing the tab (or the end of the chat run) deletes the file and the token stops working; an engine start removes files left by an earlier run. Restarting a tab keeps its token, because the program is the same one. `./formpath cli run` no longer posts to the window's command route: it calls `run_command` over `/mcp`, so it follows the person's choice about outside agents like any other agent and cannot change it.

### app/core/seal.py · the program Claude Code runs as is sealed
- refers-to: app/core/seal.py; app/services/claude_code.py :: prefs, save_prefs, status
- kind: rationale
- logged: v0.55.0 · 2026-11-19

`agent.json` holds the program path and the folder Claude Code runs in. Both are signed with an HMAC whose key lives in the system keychain (service `FormPath`, account `settings-seal`, the `keyring` package already used for the assistant's key, imported lazily). A window write signs them. If the file is changed by hand to a non-empty program or folder, the engine treats both as unset and reports `sealBroken` in the Claude status until the next window write confirms. A hand edit that only empties them is not a break, and the first launch after this update, with a value and no seal yet, asks once. With no keychain the stored values stand and the status says `seal: "unavailable"`. The consent choice itself is not stored by the engine (the window keeps it and sends it with each poll), so it has nothing to seal here.

### setup/agents.py · sync also keeps the tool count in the harness skill description
- refers-to: setup/agents.py :: description_wanted, sync; .claude/skills/formpath-harness/SKILL.md (description); tests/test_agents_count.py
- kind: fix
- logged: v0.55.0 · 2026-11-19

The description ended "and 79 more tools" after nine named tools, which was 88 while the catalogue had 93; the wiki said 67 and PARITY.md 92. `sync` now reads "Covers a, b, c and N more tools." from the entry, counts the named tools, and writes N = catalogue size minus the named ones; `sync --check` reports the entry as drifted when N is wrong, so CI (which runs `agents sync --check`) fails on a stale count. The mirror in `.agents/skills` follows from the same run. The entry also now says to use `formpath-skillset` when the task is changing formpath's own code, as the skillset's entry already says the reverse.

### src-tauri/src/main.rs · the shell waits at most 10 seconds for the window key, then takes the engine-did-not-start path
- refers-to: src-tauri/src/main.rs :: setup (the key grace loop, the port match)
- kind: fix
- logged: v0.55.0 · 2026-11-19

Once the address is known the loop polls for the key line until a deadline, which was 3 seconds and is now 10, the family value. The key line is on standard output and the address on standard error, two pipes with no order, so the key can arrive after the address; a slow start must not fail the launch. When the deadline passes with no key, the shell no longer opens the window without one (a window that cannot write is useless and looks broken): it clears the port and takes the existing branch that shows "The formpath engine failed to start. Please relaunch the app." and exits. The first loop, which waits for the address, is unchanged. Not compiled here (no WebKit libraries): the two changes are a literal and a three-line `if` on variables already in scope (`key: Option<String>`, `port: Option<u16>`, both `mut`).

### setup/agents.py · agents/manifest.json says what the app offers agents
- refers-to: setup/agents.py :: ENGINE_FACTS, engine_facts, skill_entries, manifest_text, manifest_drift, sync, DOCK; app/routers/mcp.py :: APPROVAL_GATED; tests/test_agent_manifest.py
- kind: explainer
- logged: v0.55.0 · 2026-11-18

The family reads one small file from each app, `agents/manifest.json` (schema `spec/agent-manifest.schema.json` in formadaptor), instead of hand-typed tool counts. `./formpath agents sync` writes it and `agents sync --check` lists `agents/manifest.json` among the drifted files when the committed one is not what sync would write. Where each field comes from: `app` is `formpath` (the file name of `apps/formpath.json` in formcompiler). `mcp.tools` and `mcp.read_only` come from `mcp.TOOLS`, the list `tools/list` answers with, and the `readOnlyHint` each tool declares. `mcp.approval_gated` comes from `mcp.APPROVAL_GATED`, new, which is every tool name: the consent question in `_call` has no per-tool exception, so a first call from an outside agent waits for the person's Allow in the window whatever the tool, a read like `get_document` included, and one Allow lets the later calls run. The in-app token (Claude Code and Chat tabs the window opened) skips the question and is not an outside agent. `read_only` and `approval_gated` therefore overlap, which the schema allows. `tests/test_agent_manifest.py` calls every tool with the window asking and declining and fails if any tool reaches the window without the consent question first. `mcp.transports` is `stdio` when `setup/mcp_stdio.py` exists and `http` when the engine's OpenAPI document has `POST /mcp`. `extensions` is `null`: formpath loads `.js` plug-ins from its data folder (`routers/plugins.py`), which is not the form.ext host API. `skills` is the folders of `.claude/skills` with a `SKILL.md`, in name order; `sub_skills` the folders of `<skill>/sub-skills` with a `SUB-SKILL.md`. The registry is read by running the engine's own code in a child process with a throwaway `FORMPATH_DATA_DIR`, so sync needs `backend/requirements.txt` installed and says so when it is not; nothing is parsed from source text.

`dock` is the one declared value (`DOCK` in `setup/agents.py`), because the page's code cannot be read by a Python script reliably. Truth today, read from `frontend/src/ui/terminal-dock.ts` and `styles/terminal.css`: the dock is one panel under the canvas, above the status bar (`.ft-dock`, `border-top`, resized by dragging its top edge, `--ft-dock-h`), so positions is `bottom`; its tabs are the Chat tab (`DockKind` `chat`) and terminal tabs of kind `claude` (Claude Code) and `shell`, so tabs is `chat`, `claude`, `shell`. Change `DOCK` when the dock design changes. `frontend/src/ui/dock.ts` is the panel dock for the properties and layers panels, not the agent dock.

Run: sync wrote the file; formadaptor's `scripts/manifest.py check agents/manifest.json --app formpath` accepted it; `--check` exited 0; in a copy of the repo outside the tree, renaming `undo` and then removing `read=True` from `get_object` each made `--check` exit 1 and list `agents/manifest.json`. The engine from source on port 29700 answered `tools/list` with the same 93 names in the same order and the same 7 read-only ones as `mcp.tools` and `mcp.read_only`. Counts: 93 tools, 7 read-only, 93 approval-gated, 2 skills (9 and 8 sub-skills). The documents already say 93 tools; no number needed correcting.

### app/routers/mcp.py · the outside-agent question carries what a dialog needs, can be answered for one call, and is withdrawn
- refers-to: app/routers/mcp.py :: _caller, CONSENT_SECONDS, CONSENT_ANSWERS, _clients, _remember_client, _who, _what, _consent_request, _withdraw, _withdrawals, _ask, _call, mcp, bridge_next, status; setup/mcp_stdio.py :: forward, _client; tests/test_dock_consent.py
- kind: explainer
- logged: v0.55.0 · 2026-11-19

Engine side of the family dock contract (DOCK_SPEC 2, sections A and D), added before the window is ported, so everything here is additive: the present window sends and reads exactly what it did, and was replayed against the changed engine (Don't, Allow, the allowed poll, stop).

The question. The `__consent__` item's `arguments` were `{}` and now hold `tool` (the tool the agent called), `client` (the name the agent announced, or `""`), `what` (a phrase that completes "It asked to ...": `use select`, or `run the command object.group` for `run_command`), `answers` (`deny`, `once`, `always`), `alwaysCovers` (`all`: this engine keeps one yes for every outside agent, it has no per-agent list), `seconds` (180) and `expiresAt` (Unix milliseconds). The item's `id` is the request id. The present window ignores `arguments` on this item.

The agent's name. `/mcp` keeps no session, so `initialize` now answers with an `Mcp-Session-Id` header and remembers `clientInfo.name` under it (256 names, oldest dropped, memory only); a later call that sends the header back is named. An unknown or missing id is never refused, the name is just empty. The stdio relay (`./formpath mcp`, the path Claude Code, Codex and Cursor use after `agents install`) posts each line on its own, so it remembers the name from the `initialize` line it relays and sends it as `X-Formpath-Client`. The 2026-07-28 per-request `_meta` key `io.modelcontextprotocol/clientInfo` is read too. The name is a label for the dialog and nothing else: it decides no permission, and it is cut to 80 printable characters.

Allow once. An answer `{allowed: true, once: true}` lets the waiting call run and leaves `_allowed` as it was, so the next call asks again. `{allowed: false}` and `{allowed: true}` mean what they did. The call that was waiting on the question is now queued with `once: true` whichever yes was given, and `bridge_next` hands an item marked `once` to a window polling with `allowed: false`; without that, a ported window that keeps polling while its dialog is open would hold the approved call until its open poll ended (FormVis saw 20 seconds). The present window polls again only after the answer and ignores the field.

Withdrawal. A window that polls with `withdrawals: true` in the body is sent an item `{id: "w<request id>", name: "__withdrawn__", arguments: {request, reason}}` when a question ends: `answered` when any window answered it, `expired` when the 180 seconds passed. The item needs no result and none is accepted. A window that does not send the flag is never sent the item (and any queued ones are dropped when it polls), which is why the present window is unaffected; at most 64 wait. `GET /api/mcp/status` gained `consent: {answers, alwaysCovers, seconds, withdrawals}` so a window can tell an engine that has all this from one that does not.

Not changed, for the port: there is no Blocked state in the engine (the window holds the choice, `agentsAllowed`); the refusal sentences still name "Allow outside agents (Preferences > Plugins)", which is the control the present window has.

Run on port 33001 with a script standing in for the window and for an agent on the real `/mcp`: the item carried the fields above with `client` `probe-agent`; deny refused and the next call was refused at once; once ran the call (item marked `once`, delivered to an `allowed: false` poll) and the next call asked again, twice; plain allow ran it and the following call ran with no question; `__withdrawn__` arrived after each answer and, on a second engine, after 180.0 s with reason `expired` (the late answer got 403). Through the relay the name was `relay-probe`. Tests were written after.

### app/services/agent_programs.py · agent status in one call, and Codex and Cursor as terminal tab kinds
- refers-to: app/services/agent_programs.py :: PROGRAMS, TOKEN_VAR, find, status, codex_args, cursor_entry, write_cursor_config, open_terminal; app/routers/terminal.py :: agent_status, open_agent, AgentBody; app/services/claude_code.py :: issue_env; tests/test_agent_programs.py
- kind: explainer
- logged: v0.55.0 · 2026-11-19

Engine side of the family dock contract, clauses 10 and 13; launch approach read from FormVis `backend/app/services/agent_programs.py`. Both routes are new, so the present window is untouched.

`GET /api/terminal/agents` (window key required, like the other status reads) answers `{claude, codex, cursor}`, each `{installed, path, version, signedIn, install, title}`. `install` is always a command line a person can paste. `version` is the first word of `<program> --version` that holds a digit. `signedIn` for Claude Code is true when `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` is set, else what `claude auth status` reports as `loggedIn` (a local check, no model call), else `null`; for Codex and Cursor it is `null`, the engine cannot tell. The answer is kept for 60 seconds (`?fresh=1` asks again) and is computed only when the route is called, never at engine start. `GET /api/claude/status` is left exactly as it was (it still runs `claude --version` on every call and has no `signedIn`); the ported window should call the new route instead.

`POST /api/terminal/agent` `{kind: "codex" | "cursor", cols, rows}` starts the found program in a tab of that kind, titled Codex or Cursor, in the agent folder (`claude_code.workdir()`), through the login shell as Claude Code is. 409 with a sentence containing "is not installed" and the install line when the program is missing (the status Claude Code's route uses), 422 for another kind, and the window key guard refuses it without the key as it does every write. The tab gets its own token from `claude_code.issue_env()` in the child's environment as `FORMPATH_INAPP_TOKEN` (the variable `terminal.base_env` removes, so a plain shell tab never has it), held on the session so `terminal.close` revokes it; restart keeps the same token. The token is on no command line and in no file.

How each program is pointed at formpath's MCP server with that token. Codex: one argument, `-c mcp_servers.formpath={url="<engine>/mcp",env_http_headers={"x-formpath-inapp"="FORMPATH_INAPP_TOKEN"}}`, which names the variable and replaces a `formpath` entry `agents install` may have written to the person's config for this run only; the person's `config.toml` is not written. Cursor: `<agent folder>/.cursor/mcp.json` gets `mcpServers.formpath = {url: "${env:FORMPATH_MCP_URL}", headers: {"x-formpath-inapp": "${env:FORMPATH_INAPP_TOKEN}"}}`, placeholders the client expands, mode 0600 when the engine creates the file; other servers in an existing file are kept and a file that is not a JSON object is left alone. Neither program is installed here: that Codex accepts this `-c` value and that Cursor's agent expands `${env:...}` in `url` and `headers` and prefers the project file over the user file is from their documentation and is not verified.

Run on port 33001 with stand-in scripts named `claude`, `codex` and `cursor-agent` first on the engine's PATH: status found all three with versions 9.9.9, 0.99.1 and 2026.11.01-abc123 and Claude Code signed in; a second engine without them reported Codex and Cursor missing with install lines, and found the machine's real Claude Code 2.1.328, whose `auth status` answered `loggedIn` false in an empty home. Each tab kind started; `/proc/<pid>/environ` held a 43 character token, `ps -eo args` did not; a plain shell tab printed an empty variable; a call to `/mcp` carrying a tab's token reached the window with `inapp: true` and no question; after the tab closed the same token was treated as an outside agent's. The config file was 0600, merged into a file with another server, and left a non-JSON file alone. The cached status still said installed after the stand-in was moved away and `fresh=1` said missing. Write routes: 50 before, 51 after (`POST /api/terminal/agent`), all refused without the key except the two on the open list. Tests were written after.

### app/routers/mcp.py · a waiting question survives a window reload, and ends when its caller hangs up
- refers-to: app/routers/mcp.py :: _questions, _ask, _ask_caller, bridge_session, _call, _stop; tests/test_dock_consent.py
- kind: rationale
- logged: v0.55.0 · 2026-11-19

Found while the window was moved onto the shared dock (family dock contract, clause 15).

Reload. A `__consent__` item was taken out of `_pending` when the window read it and its id was tied to that window's bridge secret. A reloaded window opens a new bridge session, so it was never sent the question again and could not have answered it: the agent waited out the 180 seconds. `_ask` now keeps each open question in `_questions`, and `bridge_session` puts every open question that is not already queued back at the front of the queue and forgets which secret held it. The old window's late answer is refused with 403 as before.

Hang-up. `_call` asked the question and waited whatever the caller did. `_ask_caller` waits on the same `_ask` and looks once a second at the caller's connection (`request.is_disconnected`, kept in `_caller` as `gone`); when the caller has gone it cancels the question, which withdraws it (`__withdrawn__`, reason `expired`), and the call ends without the ten-minute pause a refusal starts, because the person refused nothing. Only the question is watched: a tool call that is already running in the window is not cancelled.

Wording. The two refusals that named the old checkbox ("turn on Allow outside agents (Preferences > Plugins)") now say "set Outside agents to Allowed (Preferences > Plugins)", the control the window has after the port.

Blocked stays a window matter (the bridge refuses every item while it is set); the engine has no Blocked state.

Seen on port 33411 with the window in headless Chrome and a script as the agent on the real `/mcp`: with a question open the page was reloaded and the same question came up again, was answered with Always, and the call ran; a caller with a 12 second timeout hung up and its dialog closed unanswered within a few seconds, and the next call was asked about again. Tests were written after.

### app/services/claude_code.py, agent_programs.py · the entry for FormPath's own tabs is named formpath_tab
- refers-to: app/services/claude_code.py :: issue, open_terminal, _chat_argv; app/services/agent_programs.py :: codex_args, write_cursor_config; tests/test_agent_programs.py
- kind: decision
- logged: v0.55.0 · 2026-11-19

The MCP entry the engine writes for a Claude Code tab, for Chat, for a Codex tab and for a Cursor tab was named `formpath`, the same name `./formpath agents install` gives the entry an outside agent uses. It is now `formpath_tab` everywhere the engine writes it (the 0600 token file's `mcpServers` key, `--allowedTools mcp__formpath_tab`, Codex's `-c mcp_servers.formpath_tab=...`, Cursor's `.cursor/mcp.json` key), so the two cannot be mistaken for each other and a person's own `formpath` entry is not shadowed. The entry `./formpath agents install` and `./formpath claude` write is still `formpath`. Tool names in Chat's chips therefore begin `mcp__formpath_tab__`. Two assertions in `tests/test_agent_programs.py` named the old key and were changed to the new one. A Cursor config written by an earlier build keeps its old `formpath` entry beside the new one; it points at variables only FormPath's tabs have.

Seen: the token file of a started Claude Code tab held `formpath_tab`; a call with that token ran while the tab was open and was treated as an outside agent's after the tab closed.

### app/services/agent_lookup.py · the family's finder for the agent programs, copied unchanged and held to its hash
- refers-to: app/services/agent_lookup.py (VERSION 1.0.0); setup/agents.py :: LOOKUP, LOOKUP_HASHES, lookup_problems, lookup, sync, install_claude; setup/claude_launch.py :: lookup, main; tests/test_agent_manifest.py
- kind: decision
- logged: after v0.55.0 · 2026-11-19

`agent_lookup.py` is FormVis's file (commit 146dddd1 there), copied byte for byte: standard library only, nothing imported from the app, 443 lines, SHA-256 `252ea9bb9419d4990f174f91914f09800497bc69e98f849f5643bbf4217cc3f3`. It is never edited here; a change arrives as a whole new VERSION with a new line in `LOOKUP_HASHES`. `./formpath agents sync` (with and without `--check`) reads the file's `VERSION` line, hashes its bytes and exits 1 naming the file when the two do not agree or the file is gone. The hash is of the bytes, so the file must be checked out with LF endings, which `.gitattributes` already asks for. The hash is not in `frontend/src/dock/MANIFEST.json`: that file belongs to the dock module.

`./formpath agents install` and `./formpath claude` load the file by its path (they run without the engine) and no longer ask `shutil.which("claude")`: they use `find` and `check` with the override variable `FORMPATH_CLAUDE_BIN`, start `claude mcp ...` and the launcher through `start_argv` in `child_env` (the program's own folder first on PATH), and print the finder's sentence when the program is missing or does not start. The launcher keeps every `CLAUDE*` variable of the terminal it was started from (`keep`), since it is the person's own terminal session. Neither script reads the `claudeBin` setting, which lives sealed in the engine's data folder.

Removed: the line "the claude command is not installed here; once it is, run: ..." in `install_claude` and "[formpath] Claude Code is not installed: https://claude.com/claude-code" in the launcher; both now print the finder's sentence.

Seen on Linux with stand-in programs, a stand-in login shell, a made-up home and PATH `/usr/bin:/bin:/usr/sbin:/sbin`: `agents sync --check` in step and exit 0; in a scratch copy with one newline added to the file, exit 1 with "does not match the hash recorded for version 1.0.0", with and without `--check`; in a copy without the file, exit 1 with "missing"; `agents install claude` found a `#!/usr/bin/env node` stand-in under `~/.local/bin` and the stand-in recorded `mcp get formpath` and `mcp add --scope user formpath -- [launcher] mcp`, each with its own folder first on PATH; `./formpath claude` started it with the MCP configuration and a kept `CLAUDE_EXTRA`; with nothing installed both printed "Claude Code was not found. Looked in: ...". The three tests were written after. Not run: Windows, macOS, the real Claude Code.

### app/services/claude_code.py, agent_programs.py · every lookup and every start of an agent program goes through the finder
- refers-to: app/services/claude_code.py :: OVERRIDES, SETTINGS, OTHERWISE, child_env, setting, otherwise, located, usable, said, _runnable, cli, info, _wrap, open_tab, _run, chat_send; app/services/agent_programs.py :: PROGRAMS, TABS, find, _claude_signed_in, status, open_terminal; tests/test_agent_programs.py
- kind: decision
- logged: after v0.55.0 · 2026-11-19

A window started from the Dock, the Finder or the Start menu gets the system's short PATH, so `shutil.which` and one `command -v` in a login shell reported programs installed by npm, a version manager or into the home folder as not installed, and a `#!/usr/bin/env node` program that was found could still fail to start because its `node` was not on the child's PATH. The functions keep their names and what they return; their bodies call `agent_lookup`.

- `located(kind, fresh)` is the one lookup: `agent_lookup.find` with the person's setting (`claudeBin` for Claude Code; the other programs have no path setting in FormPath, so `setting()` answers None and the record leaves it out), the override variable (`FORMPATH_CLAUDE_BIN`, and by the family's naming `FORMPATH_CODEX_BIN`, `FORMPATH_CURSOR_BIN`, `FORMPATH_ANTIGRAVITY_BIN`), then `agent_lookup.check`, which runs `--version` the way a tab starts. `usable(kind)` asks once more, fresh, when the first answer is not "runs".
- `child_env(path)` is `agent_lookup.child_env` over `terminal.base_env()`: the program's own folder first on PATH, then the repository folder (not in a frozen engine, as `base_env` has it), the person's shell PATH, the known folders, the engine's PATH; `CLAUDE*` variables other than `KEEP_ENV` left out as before.
- `_wrap(cmd)` is `agent_lookup.start_argv(cmd)`, so a Claude Code tab, Chat, a Codex tab and a Cursor tab start the same way a check does.
- `info()` and `status()` answer the finder's fields beside the old ones: `finding` (runs, broken, missing), `how`, `looked`, `error`, `said`. `installed` is true only when `--version` ran with exit code 0, and `path` is given for a program that was found but does not start.
- `GET /api/terminal/agents` reports a fourth program, `antigravity` (`agy`), found or not and where it looked; `signedIn` stays null. There is no Antigravity tab: `TABS` is codex and cursor, and the route's body still takes only those two kinds.
- The refusals of `POST /api/claude/open`, `POST /api/claude/chat/send` and `POST /api/terminal/agent` (409) carry the finder's sentence. "give its path in Preferences" is offered only for Claude Code, the one program with a path setting here.

Removed: `_from_login_shell`, `CANDIDATES`, `SYSTEM_PATHS` and the fixed sentence `INSTALL` ("Claude Code is not installed. Install it (...), run claude once in a terminal to sign in, then open it here again.") in `claude_code.py`; `_version` and the bare PATH search with its login-shell fallback in `agent_programs.find`; the sentence "[title] is not installed. Install it (...), then open it here again." in `open_terminal`.

Tests changed, and why: the fixture in `tests/test_agent_programs.py` replaced `terminal.login_shell`, which the lookup no longer calls; it now gives the finder a stand-in login shell, a made-up home and no system folders, and clears the install-folder variables (`BUN_INSTALL` and the like), so the machine's own programs stay out. The status test expected exactly claude, codex and cursor and now expects antigravity too. The refusal test expected "is not installed" and now expects the finder's sentence.

The whole suite is held to stand-ins (`tests/conftest.py`): two older tests ask the Claude Code status with nothing replaced (`test_window_key.py :: test_secret_reads_need_the_key`, `test_seal.py :: test_a_hand_edit_of_the_program_is_caught`), so a plain run on a computer with Claude Code on PATH started the real `claude --version`, before this change through `shutil.which` and after it through the finder. On macOS and Linux the session now has PATH set to a sandbox folder of logging stand-ins (`claude`, `codex`, `cursor-agent`, `agy`) and the system's four folders, SHELL set to a stand-in login shell, the install-folder variables cleared, and `agent_lookup.system_folders` replaced in every test; the run's last lines say how often a stand-in was started. Seen: a run with a logging guard `claude` first on the outer PATH left the guard's log empty and reported "agent program stand-ins started 2 time(s): claude --version". On Windows the session is as before.

Seen on Linux with the engine on port 4740, its own data folder, a made-up home, a stand-in login shell and PATH exactly `/usr/bin:/bin:/usr/sbin:/sbin`, with stand-in programs only: the status route found claude and agy under `~/.local/bin` and codex under `~/.nvm/versions/node/v22.3.0/bin` (how "folder"), cursor-agent in a folder named only by the stand-in shell's interactive file (how "shell"), each with version 1.2.3 from a `#!/usr/bin/env node` script with a stand-in `node` beside it; Codex, Claude Code and Cursor tabs opened through the real routes printed "node stand-in: yes" with the program's folder first on PATH; Chat answered through the stand-in; with the programs removed the status answered "missing" with the list of places and the tab route 409 with the same sentence; a script whose interpreter is missing answered "broken" with the error line, and the Claude Code tab and Chat refused with that sentence; a path given in Preferences was used (how "setting"), and a path that cannot run fell back with the existing note. An override variable was seen only in the tests (Claude Code through `FORMPATH_CLAUDE_BIN`). The three new tests were written after. Not run: Windows, macOS, a fish shell, a frozen engine, the real Claude Code, Codex, Cursor or Antigravity; no real install of `agy` has been seen.

### app/services/agent_lookup.py · the finder is version 1.0.1
- refers-to: app/services/agent_lookup.py :: VERSION, _last_line; setup/agents.py :: LOOKUP_HASHES; tests/test_agent_manifest.py
- kind: decision
- logged: v0.56.0 · 2026-11-19

The file was replaced whole by FormVis's copy at its commit ddc893ae (`git show ddc893ae:backend/app/services/agent_lookup.py`), SHA-256 `62667f9b68b7d101e1896ce617240424e33b7e498c560bc79d45f0ab26c77d51`. Against 1.0.0 two lines differ: `VERSION`, and `_last_line`, which no longer takes the hint line "use -[v]S to pass options" that `env` prints as the reason a program does not start. `LOOKUP_HASHES` holds both versions, so a checkout of either passes `./formpath agents sync --check`.

Test changed, and why: `test_the_check_names_the_shared_finder_edited_in_place_or_missing` held "version 1.0.0" in its expected sentence; it now reads the version from the file, so the next version of the finder needs no change to it.

Seen: `tests/test_agent_manifest.py` passes with the new file (the hash test, the edited-in-place test and the imports test among them). Not run: Windows, macOS, any real agent program.

### app/services/agent_programs.py, terminal.py, routers/terminal.py · an Antigravity tab, with its entry in a folder of formpath's own
- refers-to: app/services/agent_programs.py :: TABS, TAB_ENTRY, tab_folder, write_tab_entry, remove_tab_entry, forget_tab, open_terminal; app/services/terminal.py :: close; app/routers/terminal.py :: AgentBody; tests/test_agent_programs.py
- kind: decision
- logged: v0.56.0 · 2026-11-19

`POST /api/terminal/agent` takes kind `antigravity` and starts `agy` the way it starts Codex and Cursor: found by the finder, started through `start_argv` in `child_env`, with the tab's own token in `FORMPATH_INAPP_TOKEN`. Antigravity reads its MCP servers from a file, so before the start the entry `formpath_tab` (`serverUrl` the engine's `/mcp`, `headers` with the tab's token under `x-formpath-inapp`) is written into `.agents/mcp_config.json` of the tab's working folder: every other entry and key is kept, the file is written beside itself and moved into place, mode 0600. `terminal.close` revokes the token as before and then calls `forget_tab`, which takes the entry out only while it still carries that tab's token. A file that is not an MCP servers file is left alone and the tab is refused (500 with the sentence).

Decision, as the family's Antigravity notes ask to be said: formpath's Codex and Cursor tabs share one working folder (the Agent folder, or the one chosen in Preferences), and the Cursor tab's file there holds placeholders, never the token. Antigravity's file has to hold the token itself, so the Antigravity tab does not use that folder: it runs in `[data folder]/agent-tabs/antigravity`, a folder of formpath's own, and a live token is never written into a folder the person chose. Cost: `agy` does not start in the Agent folder. Two Antigravity tabs at once share the folder and the later one's entry replaces the earlier one's; not handled.

Test changed, and why: `test_a_missing_program_or_an_unknown_kind_is_refused` expected 422 for kind `antigravity`; the kind is now taken, so with no `agy` it expects 409 with the finder's sentence. `test_agent_manifest.py` expected the dock's tab list without `antigravity`.

Seen on Linux with the engine on port 4741, its own data folder, a made-up home, a stand-in login shell and a stand-in `agy` first on PATH (`which` printed only that one): the status answered `finding: runs`, version 9.9.9; the tab opened through the route with `cwd` the folder above and its text read "STAND-IN AGY BANNER: cwd [that folder]; token set; mcp file present"; the file, seeded with a server `other` and a key `theme`, held both beside `formpath_tab` at mode 0600; `tools/list` on `/mcp` with the tab's token answered 93 tools; after `DELETE /api/terminal/[id]` the file was byte for byte the seed. With no `agy` (port 4744): status `missing` with the places looked in, the tab route 409 with the same sentence, no file made. The test was written after. Not seen: a call with a closed tab's token being asked about or refused through `/mcp` (no window was open, so a live and a dead token both got "formpath is not open"); the token's end is held by the test through `claude_code.is_inapp`. Not run: a real `agy` (whether it reads `serverUrl` and `headers` from a workspace file, or wants the folder trusted first), a restart of the tab, Windows, macOS.

### setup/agents.py · agents install adds formpath to Antigravity
- refers-to: setup/agents.py :: install_antigravity, _ours, main, DOCK; agents/manifest.json; tests/test_agent_manifest.py
- kind: decision
- logged: v0.56.0 · 2026-11-19

`./formpath agents install` takes `antigravity`, and includes it when no client is named. It writes `mcpServers.formpath = { command: [this folder's launcher], args: ["mcp"] }` into `~/.gemini/config/mcp_config.json`, the file Google documents for the Antigravity IDE and CLI: everything else in the file is kept, the file is backed up, written beside itself and moved into place, and a second run changes nothing. An entry of formpath's own at another path (the launcher's file name with `["mcp"]`) is brought up to date; a server named `formpath` that formpath did not write is left alone and reported, and so is a file that is not an MCP servers file. When only `~/.gemini/antigravity-cli/mcp_config.json` is there, the documented file is written and the result says the older one was seen and left alone. No skill is copied: nothing read says where Antigravity looks for skills. `DOCK["tabs"]` gains `antigravity`, and `agents/manifest.json` was written again by `./formpath agents sync`.

Seen with made-up homes: dry run (nothing written), first run (the file as above), second run ("already in"), a foreign entry (file unchanged, reported), only the older file (documented file written, older one unchanged), a file that is not JSON (unchanged, reported), an unknown client (exit 2 naming the four). The test was written after. Not seen: an own entry at another path being brought up to date. Not run: a real `agy` reading the file.

### formpath_engine.py · the engine starts when it has no output streams
- refers-to: formpath_engine.py (the lines after the imports)
- kind: decision
- logged: v0.56.0 · 2026-11-19

A frozen engine built without a console on Windows starts with `sys.stdout` and `sys.stderr` set to `None`, and the first thing that writes to them (Uvicorn's logging, the window key line) ends the start. Before anything of formpath's is imported, the entry now gives `sys.stdin`, `sys.stdout` and `sys.stderr` the system's null device wherever one is `None`, as FormWeb's entry does. Streams that exist are not touched, so the desktop shell still reads the address and the key line from standard output.

Seen on Linux: `python formpath_engine.py >&- 2>&-` (both streams closed, so Python sets them to `None`) with its own port and data folder answered `GET /api/health` with 200 and kept running; started normally it printed Uvicorn's lines ("Uvicorn running on http://127.0.0.1:4743"). No test was added: the suite has no test that starts the entry script. Not run: Windows, a frozen engine.

### tests/conftest.py · the stand-ins cover Cursor's second name
- refers-to: tests/conftest.py :: AGENT_STAND_INS, only_stand_in_agent_programs
- kind: decision
- logged: v0.56.0 · 2026-11-19

The finder looks for Cursor's agent under two names, `cursor-agent` and `agent`. The session's sandbox folder of logging stand-ins held the first only, so `agent` joins the list; the five names are now the five the finder can start. Nothing else in the guard changed.

Seen: the whole suite run with a folder of logging decoys for all five names first on the outer PATH and a stand-in SHELL: 177 passed, the decoys' log stayed empty (0 lines), and the run's last lines said "agent program stand-ins started 2 time(s): claude --version" (the sandbox's own stand-in, asked by the two older status tests). Not run: Windows, where the session is as before.

### formpath (the launcher), README.md, AGENTS.md, docs/MANUAL.md, .docs/wiki/Agents-and-MCP.md · the list of agent programs names four
- refers-to: formpath :: usage (mcp, agents); README.md; AGENTS.md; docs/MANUAL.md; .docs/wiki/Agents-and-MCP.md
- kind: decision
- logged: v0.56.0 · 2026-11-19

Wherever these say which agent programs formpath is set up for, they now say Claude Code, Codex, Cursor and Antigravity. The wiki line on `./formpath agents install` says what Antigravity gets (the server, in `~/.gemini/config/mcp_config.json`) because no skill is copied for it.

Left as it is: the sentence in Preferences > Plugins ("Lets Claude Code, Codex, Cursor or another MCP client draw in the open document; ...", `src/ui/app-dialogs.ts`) is a translated string, and a changed English string needs new translations in all 25 languages; "another MCP client" already covers Antigravity. `formpath.bat` names no programs. CHANGELOG history is not touched.

### formpath_engine.py, app/core/startup.py, app/core/runtime.py, src-tauri/src/main.rs · the packaged engine takes a lock, keeps a log, leaves with its app and serves nothing on its own
- refers-to: formpath_engine.py :: serve, watch_shell, main; app/core/startup.py (whole file); app/core/runtime.py :: start_logging, claim, release; src-tauri/src/main.rs :: the engine's start in setup; tests/test_startup.py
- kind: decision
- logged: after v0.56.0 · 2026-11-19

The family's pattern for starting and stopping cleanly on Windows, as FormTools has it. Only the packaged entry is touched: `./formpath backend`, `serve` and `boot` run `uvicorn app.main:app` and take no lock and write no log file, as before.

`app/core/startup.py` is FormTools's file (its `origin/main`) with the six names at its top changed and nothing else: `APP`, `NAMES`, `SHELL_ENV` (`FORMPATH_SHELL_PID`), `ALONE_ENV` (`FORMPATH_NO_SHELL`), `ERRORS_NAME`. It imports nothing of formpath's. `app/core/runtime.py` is new and small: the log file and the two calls around the lock.

What the entry does now, in this order, before it serves:

1. The data folder (`config.data_dir()`: `FORMPATH_DATA_DIR`, else `Formpath` in the home folder) and the log, `Logs/formpath-engine.log` in it, rotating at 1 MB with three kept. A folder that cannot be made is one sentence on standard error and exit code 5.
2. `startup.keep_errors`: when the engine was started with no standard error, the stand-in from the top of the file is replaced by `Logs/formpath-engine-errors.log`, so a traceback is kept. A standard error that exists is not touched; the shell still reads its pipe.
3. Started alone (frozen, no `FORMPATH_SHELL_PID`, no `FORMPATH_NO_SHELL=1`): it opens the app found beside it and returns 0, or says "formpath-engine is a part of FormPath and serves nothing on its own. Open FormPath instead." and returns 4. No lock, no port. formpath's engine is a one-file program beside the app in all three installs, so the `.` place is the one that matters; the other places are kept as the family has them.
4. The lock, `engine.lock` in the data folder (formpath had none): `pid`, `started`, `born`, `shell`, `shellBorn`. A live engine whose app is alive refuses the newcomer ("formpath is already running on [folder] (engine process N).", exit code 2); an engine whose app is gone is ended and replaced; a damaged file, a process id nobody has, or a process that is not the recorded engine gives the lock away and the process is left alone.
5. The watch: every two seconds the engine asks whether the process in `FORMPATH_SHELL_PID` is still there, and when it is not it gives up the lock and leaves with code 0. With no such variable (a run from source) nothing is watched, as before.
6. The key line and the server. `uvicorn.run` became `uvicorn.Server(uvicorn.Config(...)).run()` with the same arguments, for two reasons: the second `start_logging` call has to come after Uvicorn has set up its own loggers (that setup removes the file handler from them), and the lock is given up in a `finally`. A SIGTERM handler gives up the lock and exits 0, because Uvicorn hands the signal back to the previous handler after its own shutdown; the default one ended the process before the `finally`.

`--selfcheck` is decided before any of this and makes no folder. An error that ends the engine is written to the log before it is raised.

The file handler sits on `formpath`, `uvicorn` and `uvicorn.access`, not on `uvicorn.error` as well: that logger hands its lines to `uvicorn`, and a handler on both writes every line twice.

The shell: one line. The start in `src-tauri/src/main.rs` sets `FORMPATH_SHELL_PID` to the shell's own process id. Without it a packaged engine takes the started-alone branch and never serves, so the line is in this commit and not a later one. Not compiled here.

A change people will meet: two copies of the app on one data folder. Until now each got its own engine and port. Now the second copy's engine is refused, and the second copy shows its "engine failed to start" message. A lock left by a 0.56.0 engine does not exist (that version wrote none), so an engine of that version left running after a quit is not found by this one; it has to be ended by hand or by the launcher once.

Seen on Linux, engine from source, stand-in shells (`sleep 300`), made-up home, own data folders and ports:

- started with `>&-`, `>&- 2>&-` and `<&- >&- 2>&-`: `/api/health` 200 in all three (the 0.56.0 entry too); descriptors 0, 1 and 2 are the null device; the log has "engine started, pid N, data folder ..." first and Uvicorn's lines after it; the errors file exists only when there was no standard error; after SIGTERM the exit code is 0 and the lock is gone (0.56.0: 143);
- a second engine with another stand-in shell: exit 2 with the sentence, the first still answers, the log has the refusal;
- the first one's stand-in shell ended: the engine left with 0 after 1.4 s, the lock gone, "the app that started this engine is gone" in the log;
- a stopped holder (`kill -STOP`) whose shell is gone: the new engine serves after 5.8 s, the holder's exit is 137, the log has "an engine left running without its app was stopped";
- locks holding `not json at all`, `[1, 2]`, `{"pid": "x"}` and nothing: the engine serves and the lock names it;
- a lock naming an unrelated `sleep`: the engine serves, the `sleep` still runs;
- started alone (the entry through `python -c` with `sys.frozen` set and `sys.executable` a stand-in path): the stand-in app beside it as `formpath` and as `FormPath`, one folder up, and in `../../MacOS`: exit 0, the app's mark appears, no lock, the port does not answer; no app near: exit 4 with the sentence; with `FORMPATH_NO_SHELL=1` it serves;
- a data folder under a file: exit 5 with the sentence.

`tests/test_startup.py` holds these as 14 tests (FormTools's 13 with formpath's names, the port file replaced by the lock and the log line, plus the second engine through the entry). Not run: Windows (`_kernel`, `_open_windows`, `_alive_windows`, `_created_windows`, `_end_windows`, the handle branch of `watch`, and in `open_app` the `SetDllDirectoryW` line and the detached flags have never run), macOS (the `ps` reading of a start time ran against Linux's `ps`), a really frozen engine.

### src-tauri/src/main.rs · a failed start says its sentence before the loading window closes
- refers-to: src-tauri/src/main.rs :: main, the `None` branch after the wait for the address and the key
- kind: decision
- logged: after v0.56.0 · 2026-11-19

When the engine gave no address and key, the shell closed the loading window and then showed its message. On Windows the loading window is the last window at that moment, and closing it first can end the app before the message is seen. The two statements changed places: the message, then `close_splash`, then the engine is stopped and the app exits. The sentence now says what the most likely cause is since the engine takes a lock (a copy of FormPath is already open on the same data folder) and where the engine's log is.

Not compiled and not run on any system: the desktop shell cannot be built here. One string and two statements in another order. Held: the rest of the family's shell side (the Windows job object, the failure text with the engine's last lines and its exit code, a limit on the wait for the address, the same order for a window that fails to build).

### app/core/startup.py · an engine that has ended but was not yet collected counts as gone where there is no /proc
- refers-to: app/core/startup.py :: finished, gone_by; tests/test_startup.py :: test_a_holder_that_has_ended_but_was_not_collected_counts_as_gone_where_there_is_no_proc
- kind: fix
- logged: v0.58.0 · 2026-11-20

FormCut's macOS job found it in the same file: ending a leftover engine waits until it is gone, and `_alive_posix` asks `kill(pid, 0)`, which still answers for a process that has ended and that its parent has not collected. It tells such a process apart only by reading `/proc`, which macOS does not have, so the wait ran out and the start was refused with "could not stop an engine that was left running". `finished(pid)` asks `ps -o stat= -p <pid>` where there is no `/proc` (never on Windows, never on Linux) and answers true for a state that starts with `Z`; `gone_by` stops waiting when the process is not alive or is finished. `alive` is unchanged, so the two second watch on the app starts no program.

Seen on Linux with `PROC` pointed at a folder that does not exist: the new test failed with that sentence before the change (1 failed) and the file passes after it (15 passed). Not run on macOS.

### src-tauri/src/main.rs, src-tauri/src/engine_start.rs, src-tauri/src/win_job.rs · the Windows engine ends with the app, a failed start says why, and the wait for the address has a limit
- refers-to: src-tauri/src/main.rs :: EngineStep, start_limit, engine_failed, kill_backend, main; src-tauri/src/engine_start.rs :: Failure, Wait, Tail, message, log_path; src-tauri/src/win_job.rs :: hold_pid, end; src-tauri/Cargo.toml :: windows-sys
- kind: feature
- logged: v0.58.0 · 2026-11-20

The rest of the shell side held in 0.57.0. FormPath starts its engine through tauri-plugin-shell, so it takes FormVis's way and keeps that start: right after the start the engine's process id is put in a job object that ends the engine when the job closes (`win_job::hold_pid`, `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`), so it goes with the app however the app ends, and `kill_backend` ends the job before the child. The start was not moved to the standard library's process start because the plugin's start can be done this way and the brief says to keep it. `win_job.rs` is FormVis's file less `hold` (the form for a standard library child, which FormPath never uses since it gives the job its engine by process id) and that function's two imports, `std::os::windows::io::AsRawHandle` and `std::process::Child` (removed in f558ffd, the one warning of the Windows type check); `hold_pid` and `end` are FormVis's unchanged.

The shell reads the engine's lines through one channel that also carries the two limits: 90 seconds for the address (the owner's D1; the shell had no limit before) and then 10 seconds for the window key. When the engine stops, is missing, cannot be started, or a limit runs out, and when the window cannot be built, `engine_failed` shows one dialog with the sentence for that case, the engine's last twelve lines (never the window key line), its exit code where it gave one (code 2 says another copy holds the data folder) and the log's path, before the loading window closes; then the engine is ended and the app exits. The log path follows the engine's own rule (`FORMPATH_DATA_DIR`, with `~` read the engine's way, else `Formpath` in the home folder, then `Logs/formpath-engine.log`).

`windows-sys` 0.61.2, the version already in the lock, under the Windows target only. The one hand-added line in the shell's own dependency list in `Cargo.lock` was proved: the old lock and the new `Cargo.toml` in a scratch crate with stub sources, `cargo update --workspace --offline`, and its lock against ours: no difference. `cargo check --target x86_64-pc-windows-msvc` of the two files in the scratch crate passes, and `cargo test` there passes the four tests of `engine_start.rs` (6 passed in the crate). The shell itself was not compiled and `main.rs` was read line by line against FormVis's, not built. `cargo metadata --locked` does not resolve offline here.

### setup/freeze_backend, setup/freeze_backend.bat · a Windows engine is packaged with no console window unless FORMPATH_ENGINE_WINDOWED=0
- refers-to: setup/freeze_backend :: windowed; setup/freeze_backend.bat :: WINDOWED
- kind: decision
- logged: v0.58.0 · 2026-11-20

The owner's decision D3: a Windows engine is packaged as FormWeb's is, with PyInstaller's `--noconsole`, so no console window opens beside the app. The scripts had no switch, so the family's switch is added with the default turned round: on Windows the engine is windowed unless `FORMPATH_ENGINE_WINDOWED=0`; Linux and macOS builds are unchanged. `formpath_engine.py` already puts the null device in place of a missing stream before anything prints, so `--selfcheck` still works with no console: run with `sys.stdout` and `sys.stderr` set to None it exits 0. The build's own check only runs `--selfcheck`, which serves nothing, so it still needs no `FORMPATH_NO_SHELL=1`; a check that starts the frozen engine to serve on its own must set it.

Checked with `bash -n` and the `.bat` by reading; no Windows build has shown it.

### app/core/seal.py, app/services/claude_code.py, app/routers/claude_code.py · a stored place for Codex, Cursor and Antigravity, sealed like Claude Code's
- refers-to: app/core/seal.py :: LATER, SEALED, digest; app/services/claude_code.py :: SETTINGS, save_prefs, places; app/routers/claude_code.py :: PrefsBody, get_prefs
- kind: decision
- logged: v0.59.0 · 2026-11-20

`agent.json` kept a place for Claude Code (`claudeBin`) under the settings seal, written only from the window and given to the finder first. Codex, Cursor and Antigravity now have the same: `codexBin`, `cursorBin` and `antigravityBin`, in `SEALED`, written through the same window-only route, and `SETTINGS` gives each to the finder before the development variables (`FORMPATH_*_BIN`) and the usual places. A hand edit of any of them reads as a broken seal and every sealed place as empty, as before.

The digest leaves out each of the three new places while it is empty, so a file sealed by 0.58.0 gives the same body and reads whole after the update; no migration. Proved before the change with real files: 0.58.0 (ca994d3, a scratch copy) wrote `agent.json` with a Claude Code place, a first message and its seal through a file-backed keyring; the new code read the same file with the same key as `seal: ok`, the place kept and given as the setting, the three new places empty, and the file unchanged. Agent access (Ask, Allowed, Blocked) is not in this file in formpath; it lives in the window's own store and the engine's MCP gate, so the update does not touch it. `test_seal.py` writes a file of 0.58.0's shape with 0.58.0's seal formula and checks the same, then that later writes keep it sealed.

`GET /api/claude/prefs` gives the four places and `sealBroken` to the window (key required, like the status), for the new fields in Preferences. The finder's sentence for a missing Codex, Cursor or Antigravity now starts with "your setting (empty)" and ends "or give its path in Preferences", as Claude Code's did; the two status tests say so.

### app/core/forms.py, app/routers/projects.py · a document over 1024 KB saves
- refers-to: app/core/forms.py :: LargeFormRequest, LargeFormRoute; app/routers/projects.py :: router, save, package, _manifest; app/core/config.py :: MAX_MANIFEST_BYTES
- kind: fix
- logged: v0.59.1 · 2026-11-26

The owner: saving is broken and stops at 1024 KB. The window sends a save as a form with the whole document as one text field (`manifest`) and each image as a file part. The web framework under the engine reads a form's text fields with a ceiling of 1024 KB each, and answers "Part exceeded maximum size of 1024KB." above it. File parts have no such ceiling, which is why images of any size went through and the document itself did not. Nothing in formpath set that number; `_manifest` has always allowed 64 MiB. A drawing with a few thousand objects is past 1024 KB of text.

Reproduced on the engine before the change: a document of 1,200 objects (659 KB of text) saved; one of 4,000 objects (2,199 KB) was refused with that sentence.

`LargeFormRoute` is the route class of the projects router. It hands each request to the route as a `LargeFormRequest`, whose `form()` reads fields up to twice `MAX_MANIFEST_BYTES`. The engine's own check in `_manifest` then decides, with its own sentence and status (413, "The document is too large.") at 64 MiB. The ceiling is twice the limit and not equal to it so that the engine's sentence is the one a person sees just past the limit, not the framework's. Save, both package routes and every other form in this router get the same reading; what the window sends does not change, so an older window and this engine still understand each other.

After the change, same engine, same test: 4,000 objects (2,199 KB) and 30,000 objects (16,652 KB) save, and the file read back holds the same document that was sent; 64 MiB and 10 bytes is refused with the engine's own sentence; the package route takes the 2,199 KB document.

Not changed here: where a project is saved. Save still writes into the library folder by name, and an export still goes to the exports folder. Choosing a place in the system's own file window, and saving again to that place, is the next change.

### app/routers/io.py, app/routers/batch.py, app/main.py, formpath_engine.py, app/services/terminal.py, app/services/spell.py, setup/mcp_stdio.py, setup/cli.py · names and text outside ASCII survive the engine (issue 17)
- refers-to: app/routers/io.py :: SAFE, export; app/routers/batch.py :: SAFE, files_write; app/main.py :: AsciiJSON, app; formpath_engine.py :: the stream setup at the top; app/services/terminal.py :: PtyProcess, base_env; app/services/spell.py :: check; setup/mcp_stdio.py :: main; setup/cli.py :: main
- kind: fix
- logged: v0.60.0 · 2026-11-26

Issue 17 asks for text input and non-English fonts to work across the product. The engine had these faults for anyone whose names and words are not ASCII; each was read in the code, and the ones marked run were run here on Linux.

- An exported file lost its name. `SAFE` in `io.py` (every export of the desktop app goes through `/api/io/export`) and in `batch.py` (`/api/files/write`: actions, batch, data merge, unembed) kept only ASCII letters, digits and a few signs and turned the rest into `_`. A poster named in Chinese was written as `_.pdf`, the next as `_ 2.pdf`; through `files/write`, which overwrites, a batch of Chinese-named files left only the last. Both now remove only what a file name cannot hold on Windows, macOS or Linux (`\ / : * ? " < > |` and control characters), the rule `projects.py` NAME and `package.py` already follow. Run: the issue's own document name comes back unchanged from both. The window's unembed name (`frontend/src/app.ts`) follows the same rule.
- A project holding half of a surrogate pair saved and then never opened again. The window sends such a half as the escape `\ud83d`; `json.loads` accepts it and the file is written with ASCII escapes, but the web framework renders every answer with `ensure_ascii=False` and then encodes it as UTF-8, which raises on a lone half, so opening that project answered 500 every time. `AsciiJSON` is the app's default response class: the same JSON with every character outside ASCII escaped, which a lone half survives and the window reads back as the same string. Answers with Chinese text are larger on the wire (six bytes a character for three); the window and the engine are on one machine. Run: the body for a string with a lone half is valid ASCII JSON; `pytest` 196 pass.
- The frozen engine wrote its messages in the ANSI code page (cp950 on a Traditional Chinese Windows) while the desktop shell reads them as UTF-8, so a start failure that names the data folder under a Chinese user name showed replacement characters, and a character outside Big5 raised on a strict stream. `formpath_engine.py` sets both streams to UTF-8 with `backslashreplace` when they can be reconfigured. Not run on Windows.
- The terminal's reader died on one byte that is not UTF-8 (`cat` of a Big5 file): `PtyProcessUnicode` decodes strictly, the read raised, the thread ended with the chunk, and the tab froze with the session still marked alive. `PtyProcess` is now a subclass that decodes with `replace`. Run: Big5 bytes followed by UTF-8 text arrive as two replacement characters and the text. Windows (`winpty`) is untouched and not examined.
- A shell started from the Dock or a launcher with no locale ran in the C locale, where typed Chinese echoes as escapes and `ls` prints question marks. `base_env` sets `LANG=en_US.UTF-8` when none of `LC_ALL`, `LC_CTYPE` and `LANG` is set, off Windows only.
- Check Spelling marked every Chinese, Japanese, Thai or Cyrillic word as misspelt and offered English two-letter words for it, because a language with no dictionary falls back to English and `isalpha` is true for those letters. `check` passes over a word that has a letter the dictionary's own alphabet does not hold (`word_frequency.letters`). Run: of a Chinese word, a Russian word, a Vietnamese word and "helo", only "helo" is reported.
- The stdio bridge (`./formpath mcp`, the Claude Desktop bundle) read standard input in the ANSI code page on Windows. MCP is UTF-8, so text with Chinese in it ended the bridge with a decode error or reached the engine as other characters. `main` reconfigures both streams to UTF-8 and writes plain newlines. `cli.py` does the same for its output, with `backslashreplace`, so a label with a character the console cannot show no longer raises when the output is piped. The decode failure was reproduced by the audit with the stream forced to cp950; the fix was not run on Windows.

Looked at and left: text files read and written with no encoding (`core/config.py` library.json, `routers/projects.py`, `services/llm.py`) hold ASCII JSON, so the code page does not reach them; the package summary header is cut at 4000 characters and can end mid-escape when many missing links have long Chinese paths; `services/dwg.py` decodes LibreDWG's DXF as UTF-8 with replacement, which loses text in a drawing older than 2007; a chat message with a line break is cut when Claude Code is a `.cmd` shim on Windows; `formpath.bat` splits `key=value` arguments at the `=`.

### app/services/outlines.py, app/routers/outlines.py, app/main.py · the glyph outlines of a font program the window sends (issue 17)
- refers-to: app/services/outlines.py :: Program, _Pen, load, glyphs, MAX_BYTES, MAX_IDS, WHOLE, KEPT; app/routers/outlines.py :: font_outlines; app/main.py :: the router list
- kind: decision
- logged: v0.61.0 · 2026-11-26

The PDF reader in the window meets type whose characters the file does not name (see the frontend log, "type a PDF gives no characters for is kept as shapes"). The file still carries the font program, so the letters can be drawn; reading a font program is fontTools' work, which the engine already ships for subsetting, so the window sends the program here and gets outlines back. Nothing new is installed.

`POST /api/fonts/outlines` takes `ids` (a JSON list), `kind` (`gid`: the ids are glyph indices, for a TrueType program; `cid`: character ids, for a CFF one) and either `file` (the program, at most 64 MiB) or `key` (what an earlier call answered). It answers `{key, upm, whole, glyphs}`: each glyph is a flat list of `"M", x, y`, `"L", x, y`, `"C", x1, y1, x2, y2, x, y` and `"Z"` in font units, y up, quadratic curves already made cubic by the pen. When the program has at most 2500 glyphs every one is sent and `whole` is true, so a subset font costs one request for a whole document; a larger one answers only the ids asked for, at most 4000 a call. An id the program does not hold is left out.

`Program` reads an sfnt (TrueType, OpenType, the first face of a collection) through `TTFont`, or a bare CFF table (what a PDF's `FontFile3` of subtype `CIDFontType0C` or `Type1C` holds) through `CFFFontSet`. A PDF's TrueType subset often has no `post` or `cmap` table; glyph names then come from `maxp` alone. In a CID-keyed CFF the charset names are `cidNNNNN` and a `cid` id is looked up by that number; in a name-keyed one the id is the glyph index. A glyph that fails to draw is left out, never an error for the whole call.

Parsed programs are kept by the first 32 hex digits of their SHA-256, the last six used, behind one lock (fontTools objects are not safe to share between threads, and the route runs in the thread pool). An unknown key answers 409 and the window sends the program again. The route sits behind the same window key and local guard as every other route and reads no file of this computer, only the bytes it is sent.

Run against the programs embedded in nine public PDFs of the pdf.js test corpus (TrueType in Arial Unicode MS, AokinMincho, four Arabic faces, two test faces; CFF CID in Neo Sans Intel and Reitam) and a 141 KB CFF CID subset of Noto Sans CJK TC: every one loads and draws. `pytest` 196 pass. Not read: a Type 1 program (`FontFile`), which a simple font carries; the window does not ask for those.

### app/services/fonts.py, app/routers/fonts.py · a font's names in every language, legacy name encodings, which font has a character, and CJK matches for a CJK font (issue 17)
- refers-to: app/services/fonts.py :: LEGACY, COMMON, _plain, _strict, _fit, _decode, _names, _members, _scan, index, listing, find, _cmap, _upright, cover, _measure, similar; app/routers/fonts.py :: cover
- kind: fix
- logged: v0.61.0 · 2026-11-26

Only one name per name ID was kept, preferring English, so a font could not be found by its Chinese, Japanese or Korean name (`find` of WenQuanYi Zen Hei's Chinese name answered nothing). Every face now also lists its other family, full and PostScript names (IDs 1, 4, 6, 16, every language) as `aliases`; `find` tries the family first and then the aliases; the listing sends them. The scan is cached in memory only, and a missing key is read as empty.

Name records of platform 3 with encoding 2 to 5 (Shift-JIS, PRC, Big5, Wansung) and of the Macintosh platform with a Japanese, Chinese or Korean script were read as UTF-16 or Mac Roman and came out as garbage. `_decode` tries both readings of a platform 3 legacy record (many Windows fonts store UTF-16 there despite the encoding id): the legacy one only when every 16-bit unit's high byte is 0 or at least 0x81, and when both are valid the one with more characters of the codec's common two-byte set wins, a tie going to UTF-16. A record that decodes as neither is skipped.

`cover(cp, prefer)` answers the first upright, Regular-like face that has a code point: the preferred families first, then by family name. Each face's cmap is read once with fontTools and kept as a sorted array of code points, identical maps shared; a collection after each load keeps the peak near 140 MB where it reached 450 MB without it, and the kept maps total about 2 MB here. `GET /api/fonts/cover?cp=&prefer=` answers `{family, style}`, 404 when nothing has the character and 422 outside Unicode.

`similar` drops a candidate that shares none of the reference's CJK code page bits (OS/2 `ulCodePageRange1`, bits 17 to 21), so a Chinese font's matches are Chinese, Japanese or Korean fonts and not Latin ones of the same weight.

Run on the 376 faces of this machine: family, style, full and PostScript names are the same as before for every face; `find` by WenQuanYi's two Chinese names and IPA Gothic's Japanese name answers the font; `cover` answers a Thai face for U+0E01, a Devanagari one for U+0915, Noto Sans CJK TC for U+4E2D when preferred, and 404 for a private-use code point. The legacy decoding was run on made records only (31 real Windows font names in both storings, and the four Macintosh scripts): no font here has such a record. `pytest` 196 pass.

### app/services/dwg.py, app/routers/io.py · a converter's DXF travels as bytes
- refers-to: app/services/dwg.py :: to_dxf; app/routers/io.py :: dwg_to_dxf
- kind: fix
- logged: v0.61.0 · 2026-11-26

`dwg2dxf` writes a DXF in the drawing's own version and code page, and decoding that as UTF-8 with replacement lost every Chinese, Japanese or Korean character of a drawing older than 2007 before the window saw it. The route now answers the bytes as `application/dxf`, with the `X-Converter` header as before, and the window decodes them. No converter is installed here; run with a stand-in that writes Big5 bytes.

### app/routers/projects.py · the package summary header is always valid
- refers-to: app/routers/projects.py :: _summary_header, SUMMARY_HEADER_CHARS, package_full
- kind: fix
- logged: v0.61.0 · 2026-11-26

The summary was `json.dumps(...)[:4000]`. Each Chinese character of a missing link's path is a six-character escape, so about fifteen missing links under a Chinese user folder passed 4000 characters and the header ended inside an escape; the reader's parse then failed. `_summary_header` sends the JSON unchanged when it fits (a small package's header is the same bytes as before), and otherwise keeps whole leading entries and adds `missingMore` with the count of the rest. Run against the route with thirty missing links under such a folder: 3879 ASCII characters that parse, seventeen links kept, thirteen counted.

### app/services/subset.py · a CFF2 font is embedded as CFF
- refers-to: app/services/subset.py :: _instance, build
- kind: fix
- logged: v0.61.0 · 2026-11-26

A font with CFF2 outlines (the variable builds of Source Han and Noto CJK among them) was refused by the subsetter, so its type went into a PDF as outlines. The instancer is now asked to downgrade CFF2, and a static CFF2 font is saved, reloaded and converted with fontTools' `convertCFF2ToCFF`. Run on fontTools' own variable CFF2 test font: the outlines and widths match the instancer's reference at two weights and draw in a PDF. No CFF2 font of Chinese, Japanese or Korean is installed here to try.

### app/services/outlines.py, app/routers/outlines.py · outlines by character code for one-byte fonts, and Type 1 programs
- refers-to: app/services/outlines.py :: _base, _type1, Program (builtin, cmaps, unicode, _simple, code, outline), glyphs (kind code, chars), SYMBOL_PAGES; app/routers/outlines.py :: font_outlines (enc)
- kind: fix
- logged: v0.62.0 · 2026-11-26

`POST /api/fonts/outlines` takes a third kind, `code`, for a PDF's one-byte fonts, with `enc`: the base encoding's name, whether the font is flagged symbolic, and the `Differences` names by code. The answer holds an outline for each of the 256 codes that has one and, in `chars`, the character of each whose glyph name has a Unicode value in the Adobe glyph list (private use and control values are left out; the Latin ligatures are spelt as their letters). Finding the glyph follows the PDF rules: for a Type 1 or name-keyed CFF program the `Differences` name, then the base encoding's name, then the program's own encoding; for a TrueType program the name's Unicode value through the Unicode cmap, the Macintosh cmap, or the glyph's own name, and for a symbolic one the (3,0) cmap at 0xF000 plus the code first, then the (1,0) cmap.

Type 1 programs (`FontFile`) are read with fontTools' `t1Lib` from memory: PFB segment headers are taken off, the encrypted part is found and the font parsed without a file on disk. A TrueType program whose `hmtx` table is cut short, which subsetters produce, no longer fails: its glyphs are drawn straight from `glyf`. Run directly on the embedded programs of 13 public PDFs (Type 1, Type 1C, multiple master, TrueType with and without a cmap) and through the window. A Type 1 font is a small PostScript program; fontTools reads it with its own limited interpreter, every failure is caught and answered as 422, and the 64 MiB limit applies.

### src-tauri/src/opened.rs, src-tauri/src/launch_args.rs, src-tauri/src/main.rs, frontend/src/app.ts · files the system opens with formpath reach the window
- refers-to: src-tauri/src/opened.rs :: Opened, arrive, bring_forward, opened_take, opened_read; src-tauri/src/launch_args.rs :: program_end, paths, own; src-tauri/src/main.rs :: main; src-tauri/build.rs :: APP_COMMANDS; src-tauri/capabilities/default.json; frontend/src/app.ts :: startApp (openedByShell)
- kind: fix
- logged: v0.62.0 · 2026-11-26

The `.fpth` association was declared, but the shell never read the path the system hands over, and a second launch started a second engine that stopped because the first holds the data folder ("FormPath could not start: another copy of its engine holds its data folder."). Both were reproduced with the untouched binary. The shell now queues paths from three places: the launch arguments; a second launch, forwarded by tauri-plugin-single-instance 2.5.5 on Windows and Linux (Apache-2.0 or MIT; 33 new crates, all MIT or Apache-2.0, zbus on Linux; `Cargo.lock` was refreshed by cargo and only gained entries); and `RunEvent::Opened` on macOS, where the system already delivers files to the running app. `arrive` adds to the queue and, when the main window exists, calls `window.formpathOpened()`; `bring_forward` unminimizes and focuses only after the splash is gone. The window pulls the queue after `offerRecovery()` settles, so a restored session is not skipped, and opens each file through the existing `openFiles`; errors are the normal toast. `opened_read(id)` returns raw bytes and reads only paths the system handed over, never a path the page names. `launch_args` drops flags (anything that starts with `-`, `-psn_` included) and joins relative paths to the launch's working folder. `program_end` rebuilds the program path from `current_exe`: the Tauri 2.12.1 NSIS template registers the open command with the program path unquoted, and Rust's parser ends the program name at the first space, so `C:\Program Files\...` would otherwise become extra arguments.

Seen on Linux (debug build, Xvfb, the real engine, the window title read with `xwininfo`): a project, a relative path, a path with spaces and Chinese in its folder and name, a second launch while the window was ready and while it was on the splash (it exits in under a second and the project opens in the first window), a missing path, a text file and a broken project (three toasts), ignored flags, and an SVG argument. `cargo check` and `clippy` are clean on Linux and for `x86_64-pc-windows-gnu` apart from one older warning in `check_for_updates`; `aarch64-apple-darwin` type-checks with its C dependencies stubbed. Not run: the Windows shell (no WebView2 here), the macOS shell and its Opened event. With no D-Bus session the plugin starts normally. After an update restart the app would get its original arguments again and reopen the file; the updater is off today. `fileAssociations` stays `.fpth` only.

### src-tauri/tauri.conf.json, src-tauri/linux/formpath.desktop, src-tauri/linux/formpath-mime.xml · Linux packages pass the file and name the type
- refers-to: src-tauri/tauri.conf.json :: bundle.linux
- kind: fix
- logged: v0.62.0 · 2026-11-26

The pinned CLI 2.12.1 writes `Exec={{exec}}` with no `%F` and installs no MIME definition, so a double click on Linux never passed the file. A desktop template with `%F` and a shared-mime-info file that maps `*.fpth` to `application/x-formpath` are now used by the deb and rpm packages (the AppImage uses the deb template). Checked with a deb built by the pinned CLI, unpacked into a scratch XDG folder: `gio info` reports `application/x-formpath`, and `gio open`, which is what a file manager does, starts formpath with the path and the window title shows the project.

### formpath.bat, setup/bat_args.py · arguments reach the Python commands as typed
- refers-to: formpath.bat :: PYS, the command table; setup/bat_args.py
- kind: fix
- logged: v0.62.0 · 2026-11-26

The `%1` and `shift` loop split arguments at `=`, `,` and `;`, stopped at an empty `""`, and its `set "REST=%REST% %1"` ran the text after `&` in a quoted argument. `call` then expanded `%` a second time and doubled `^` inside quotes. The Python commands (mcp, mcpb, i18n, cli, claude, agents) now chain to `python.bat` without `call` and pass `%*` unchanged; `bat_args.py` changes to the repository root, drops the command word and runs the script with `runpy`. install, desktop, counts and clean get `%2` to `%9`; they only read flag words. Checked under Wine 9.0 with code page 950 and a compiled argument printer standing in for `python.exe`: `key=value`, `a,b;c`, an empty argument, quoted `&`, `|`, `<`, `>`, `!`, `^` and Chinese arrive whole, and `"x&pwn"` no longer runs `pwn.bat`. The `%` cases and exit codes are reasoned only: Wine's `cmd` expands substituted text again and loses batch exit codes, which real `cmd.exe` does not. An argument that ends inside an open quote still gets one trailing space from `python.bat`. Not run on Windows.

### app/services/agent_shim.py, app/services/claude_code.py, setup/claude_launch.py · agent programs start without the command interpreter
- refers-to: app/services/agent_shim.py :: npm_target, unshim, through_cmd, plain; app/services/claude_code.py :: _direct, _wrap, argv, _chat_argv, _feed, _run; setup/claude_launch.py :: lookup, main
- kind: fix
- logged: v0.62.0 · 2026-11-26

On Windows a program installed by npm is a `.cmd` shim that ran through `cmd /c`, which cuts a command line at a line break and acts on `%`, `&` and quotes in it; `list2cmdline` leaves an argument without spaces unquoted, so a message of `x&pwn` ran `pwn`. A shim of the current npm template is now read and started as `node` and its script, or as the `.exe` it points at; only that template is accepted. Where a program would still start through `cmd`, Chat gives the message on standard input as UTF-8, which the program reads as its prompt, and a terminal tab refuses a first message that `cmd` would change, with a sentence that says why. Nothing changes on macOS and Linux. Checked under Wine with shims written from the npm template and compiled stand-ins; on Linux with the tests' stand-in agent program, and with the real program against a local capture server, where the message as an argument and on standard input give the same bytes. Not run: real Windows, real `cmd.exe`, a real npm install on Windows. Left: the shim's PATHEXT change for `node`; typing a message into a running tab followed by Enter, where a line break sends the message early on every system. Shims made by other package managers fall to the standard input and refusal paths.

### app/routers/mcp.py, frontend/src/automation/agent-bridge.ts · export notes reach outside agents
- refers-to: app/routers/mcp.py :: _write; frontend/src/automation/agent-bridge.ts :: __export
- kind: fix
- logged: v0.63.0 · 2026-11-26

`_write` threw away the text the bridge returned with an export, so an agent exporting through the MCP tools was never told that a font was replaced, outlined, or lacked a character. The bridge now returns `notes` beside `data`; `_write` keeps "Wrote ... (n bytes)." as the first line, puts the notes after it, and adds a `notes` field to the result only when there are notes. Nothing is renamed or removed. Seen on the real `/mcp` route in a built window, exporting type in a font that is not installed: before, the one line; after, the same line followed by the stand-in font sentence. SVG, PNG and Save Project are unchanged. The notes reach an agent in English, since translation happens when text is shown in the window.

### setup/i18n.py · extract keeps a sentence that begins with a placeholder
- refers-to: setup/i18n.py :: CODEISH, wanted
- kind: fix
- logged: v0.63.0 · 2026-11-26

The rule that skips code and data beginning with a brace or bracket also skipped "{0} is not installed on this computer", so `prune` would have deleted its translations. `[` is still always skipped; `{` is skipped unless the string is a placeholder followed by at least four lowercase words. A second rule (a keyword next to code punctuation) took a placeholder's braces for code in a sentence that says "export" or "new", and no longer does. Tried on copies of the tree: extract then prune keep the sentence and its rows, and nothing the old rule found is lost; 19 strings newly found are real sentences that have no translations yet. Already wrong before this change and left: extract on the untouched tree adds 186 keys and drops 8 that are in use, so `prune` is not safe to run without reading its list.

### app/services/terminal.py, app/services/claude_code.py · a first message typed into a running tab arrives whole
- refers-to: app/services/terminal.py :: _modes, type_line; app/services/claude_code.py :: open_tab
- kind: fix
- logged: v0.63.0 · 2026-11-26

The item 0.62.0 left: a message with a line break typed into a running tab was sent at the first break. A terminal program that accepts pasted text says so by switching bracketed paste on. `terminal.py` now watches each tab's output for that switch (whole or split across reads, cleared on restart), and `type_line` sends the message between paste brackets, then Enter, when it is on; when it is off, line breaks become spaces and one line is sent. Stand-in programs on a real pseudo-terminal: before, both received "line one" early; after, the one with paste on received one message byte for byte and the one with paste off received one line and no stray brackets. The real agent program against a local capture server, with a message holding CRLF: three turns before, one turn with its line breaks after. Not run: Windows, where whether ConPTY passes the switch through is not known.

### setup/python.bat, formpath.bat · an argument with an open quote reaches the command
- refers-to: setup/python.bat; formpath.bat :: install, desktop, counts, clean
- kind: fix
- logged: v0.63.0 · 2026-11-26

Both launchers expanded `%*` or `%2` to `%9` inside a parenthesised block. `cmd` expands them before it parses the line, so an unbalanced quote hid the closing parenthesis: in `python.bat` the argument gained a trailing space or the rest of the line, and in `formpath.bat` the rest of the file was read as part of a false block, so nothing ran and nothing was said. Python now runs on a line of its own, `where py || goto` became `if errorlevel 1 goto`, and the four `formpath.bat` commands jump to labels at the end of the file where each call stands alone on its line. Under Wine 9.0: `"C:\dir\" tail` and `"abc` arrive exact, the three open-quote cases at the `formpath.bat` level arrive as typed, and the twelve cases that already passed are unchanged. The two `%` cases reach Python under Wine with `%` lost to Wine's second expansion; on real `cmd.exe` they are reasoned to arrive whole. Not run: real Windows; exit codes are lost under Wine before and after.

### app/services/package.py, frontend/src/io/package.ts, frontend/src/app.ts · Package names fonts whose licence restricts embedding
- refers-to: app/services/package.py :: restricted, build; frontend/src/io/package.ts; frontend/src/app.ts :: packageDialog
- kind: decision
- logged: v0.63.0 · 2026-11-26

Package copied every font the document uses and said nothing about licences. It now names the copied fonts whose `fsType` restricts embedding and asks the person to check that the licence also lets them pass the font on before they share the package. No font is ever dropped: a package without its fonts opens wrong on the next computer, and whether a licence allows passing the file on is the person's reading to make, not the app's.

### app/services/agent_lookup.py, claude_code.py, agent_programs.py, setup/claude_launch.py, setup/agents.py · the finder is version 1.1.0, one Windows starter
- refers-to: app/services/agent_lookup.py :: VERSION, plain_name, batch_file, shim_target, cmd_safe, CommandLineRefused, start_argv; app/services/claude_code.py :: via_cmd, _start, argv, _chat_argv, located; app/services/agent_programs.py :: _claude_signed_in, open_terminal; setup/claude_launch.py :: via_cmd, main; setup/agents.py :: LOOKUP_HASHES, _refused, install_claude; tests/test_windows_start.py
- kind: decision
- logged: v0.63.0 · 2026-11-29

The file was replaced whole by FormVis's 1.1.0, SHA-256 `313fcd40541199c920314516026a0b225aeb4915e9a5dc26bf51d1ba05f1da8e`, and `LOOKUP_HASHES` now holds only that version. The finder itself now does what `agent_shim.py` did on top of it: it reads a program name the way Windows opens it (any letter case, trailing dots or spaces, a `::$DATA` stream name), follows npm, pnpm and bun `.cmd` shims to their node or bun script or their `.exe` and starts that with the words as an argv list, and for any other batch file refuses a word cmd.exe would change with `CommandLineRefused`, an `OSError`. It is stricter than the shim was in one way: a program path with a space may not hold `@` or be followed by a word that has a space or is empty.

Removed: `app/services/agent_shim.py` (`npm_target`, `unshim`, `through_cmd`, `plain`, `cmd_safe`, `refusal`) and `claude_code._direct` and `_wrap`. The refusals before a version check in `claude_code.located`, `agent_programs._claude_signed_in`, `setup/claude_launch.py` and `setup/agents.py` are gone because `check` and `run` go through `start_argv`, which refuses before anything starts, and `check` turns the refusal into a broken finding with its sentence.

Kept, formpath's own: `claude_code._start` turns the refusal into `ValueError`, so the tab routes answer as before; a first message cmd would change is refused with the advice to use the Chat tab; Chat passes its message on standard input when the program still starts through cmd (`via_cmd`); the launcher hands such a program its server list as a file; setup says why it does not add the MCP server.

Tests changed, and why: `tests/test_windows_start.py` called `agent_shim`; it now holds the same cases against the finder, plus pnpm and bun shims, a shim whose runner changes between lines, the spaced-path rule, `plain_name`, and a check that never starts a changed batch path. Not run: Windows, a real npm, pnpm or bun install.

### app/core/config.py, app/routers/system.py, setup/notices.py · the full third-party licence texts ship and are checked
- refers-to: app/core/config.py :: NOTICES_NAME, notices_path; app/routers/system.py :: notices, NOTICES_CAP; formpath_engine.py :: selfcheck; setup/notices.py; setup/notices_crates.py; setup/notices_texts/; tests/test_notices.py
- kind: decision
- logged: v0.63.0 · 2026-11-29

NOTICE.md lists the components; it did not carry their licence texts. `THIRD-PARTY-NOTICES.txt` at the repository root now holds them, written by `setup/notices.py` on FormDAM's model: the Python runtime's LICENSE.txt; every distribution the engine can freeze on macOS, Linux or Windows (the requirements, the extras they name, such as `uvicorn[standard]`, and what those require, with each platform's markers), with the licence files from its installed metadata; the production npm packages from `frontend/package-lock.json`; every crate the desktop shell's Cargo.lock reaches, with the licence files from the cargo registry cache, or its SPDX licence and repository with a note when the crate ships none; and five third-party works kept in the tree (the Adobe CMap files, HarfBuzz inside harfbuzz.wasm, and the Lucide, Phosphor and Remix Icon icons), whose texts are in `setup/notices_texts/`. Identical texts are printed once and referred to by number. formpath downloads no binaries, so there is no binary section.

A package that ships on another system and is not installed here is read from a wheel: `--wheels DIR`. `NOTICES_CRATE_SRC` adds unpacked crate folders to the registry cache. `--check` reads only the file, the requirements and the lock files: it fails when a pinned requirement is listed at another version, when an installed distribution of the closure, a production npm package, a locked crate or a kept work has no section, or when a section names something that no longer ships. CI runs it in the test job.

The file is frozen into the engine (`setup/freeze_backend`, `.bat`) and carried by the installers (`bundle.resources`). `GET /api/notices` answers it as plain text, 404 when the build has none, and refuses a file over 16 MB; `--selfcheck` reports `notices_bundled`.

Seen: generated on macOS with the wheels of pywinpty, pywin32-ctypes, colorama, jeepney, secretstorage, cryptography, cffi and pycparser and the one crate missing from the cache unpacked beside it; 40 Python distributions, 10 npm packages, 5 kept works and 515 crates, none without a licence statement; `--check` passes. Not run: the check on Linux or Windows, a frozen engine, a built installer.
### app/routers/mcp.py, app/core/files.py · file writes ask each time, and an existing file needs replace
- refers-to: app/routers/mcp.py :: _REPLACE, EACH_TIME_ANSWERS, _writes_files, _consent_request, _ask_caller, _call, _taken, _keep_existing, _write, _run, mcp; app/core/files.py :: write_exclusive; frontend/src/io/api.ts :: asksEachTime, consentOffers; frontend/src/automation/agent-bridge.ts :: loop; frontend/src/dock-adapter.ts :: outsideAgents.arrive; tests/test_file_write_consent.py
- kind: decision
- logged: v0.63.0 · 2026-11-29

The owner's decision: a standing yes (Always allow, or Outside agents set to Allowed) no longer covers tools that write files on this computer, and saving or exporting never replaces a file the agent did not say it wants replaced. `mcp()` marks a call `writes` when `_writes_files` says so (save_project, export_file, actions with action batch, variables with action export). `_call` then asks even when `_allowed` is set, with `each: true`, answers `["deny", "once"]` and `alwaysCovers: "none"`; any yes runs that one call (the queued item carries `once`) and never sets `_allowed`, and a no refuses only that write, so it sets no ten-minute pause. The window used to answer every question itself while Allowed; it now leaves a question with `each: true` to the person (`asksEachTime`), and `consentOffers` drops `always` from such a question even if the engine listed it. Calls from the in-app Claude Code tab are not asked, as before. `/api/mcp/status` is unchanged, since its shape is shared with the family's consent tests.

save_project and export_file take `replace` (boolean, default false). Without it a path that already exists (a dangling link counts) is refused before the person is asked and before the window renders anything. With it the file is replaced through `write_atomic` as before. Without it the bytes are written with `write_exclusive` (`open(path, "xb")`), so a file that appears while the person decides is kept and the call says to pass replace true; a write that fails part way removes the new file. `replace` is not passed on to the window's `__export`.

### app/routers/batch.py · files_write takes every export format
- refers-to: app/routers/batch.py :: WRITABLE, files_write
- kind: decision
- logged: v0.69.0 · 2026-12-09

Issue #31, Suggestion 5. The window now writes exports to the path the person picks in the system Save dialog through `/api/files/write`, so `WRITABLE` adds `.ai`, `.eps`, `.dxf`, `.dwg`, `.gif`, `.bmp`, `.psd`, `.tif`, `.tiff` and `.ase` beside the earlier list. The origin check, the 512 MiB cap and the atomic write are unchanged.

### app/routers/mcp.py, app/routers/commands.py · menu commands and unembed that write files ask each time
- refers-to: app/routers/mcp.py :: _WRITING_COMMANDS, _command_id, _writing_commands, _writes_files, _what, _call; app/routers/commands.py :: run; tests/test_file_write_consent.py
- kind: decision
- logged: v0.63.0 · 2026-11-29

Follows the file writes decision above. Three menu commands write a file without a dialog the person confirms: `save` (into the library under the current name), `download-project` (into the Exports folder on the desktop) and `link-unembed`; the `links` tool's `unembed` writes the same file. `_writes_files` now covers them through `run_command`, every step of `run_commands` (a step id that is not a string counts as writing, since the window turns it into text) and `links` with action unembed. `_call` checks `_writes_files(name, args)` too, so `POST /api/commands/{cid}`, which reaches `_call` without going through `mcp()`, asks each time as well; that route now sets the caller context so the question names the command. `_command_id` picks the command the way the window does (`id` when it is a non-empty string, else `command`), so the question names the command that will run. Commands that open a dialog (Save As, the Export dialogs, Package, Print) are left alone: the person answers the dialog.

### app/core/window_key.py, app/core/agent_key.py · window key, claim, signed addresses and the agent key
- refers-to: app/core/window_key.py :: OPEN, AGENT_PATHS, AGENT_READS, WindowKeyGuard, claim, code_matches, announce, restore, _save, _record_mac, _private_file, sign, canonical_query, _signed_read, HideSignatures, _clean; app/core/agent_key.py :: issue, valid, withdraw; app/routers/system.py :: claim_window_key, window_signing_key, agent_folders, set_agent_folders; app/main.py :: lifespan; tests/test_mcp_standard.py
- kind: decision
- logged: v0.70.0 · 2026-12-09

The family MCP security standard. Every `/api/` route needs the window key except `/api/health`, `/api/version` and the claim; reads included. A path that `_clean` changes (empty segments, `.`, `..`, a trailing slash) is served only to the window key, so the guard gates on what routing uses. `/mcp` takes the per-launch agent key (`mcp-agent.key`, 0600, digest kept in memory, removed at shutdown only when the file still holds this run's key) or an in-app tab token; the agent key also opens `GET /api/commands` and `GET /api/capabilities` and nothing else. Refusals are 403.

Removed: the first-come claim. The window gets the key over stdout in the desktop shell, or with the launcher's one-time `#claim=` code from the environment (popped at import, compared as a SHA-256 digest, printed only to a terminal or when `FORMPATH_WINDOW_CLAIM_PRINT=1`; 404 when it was never printable, 403 for a wrong code, 409 for a second claim). `window-session.json` keeps only the key digest with an HMAC keyed by the claim code, never a digest of the code; it is read only when the launcher gave a code, and only from a regular 0600 file with one name owned by this user, so a planted record restores nothing.

Element loads (the Chat dock's images) use signed addresses: `fpx` expiry and `fps` HMAC-SHA256 over expiry, path and the sorted query without the two, with a random per-boot key the window fetches with its key, at most 1860 s ahead, compared as bytes; `HideSignatures` keeps them out of the access log. In-app tab token files are deleted on first use.

### app/routers/mcp.py, app/services/agent_paths.py, app/core/files.py · consent per call and per tool, agent paths, tool contract
- refers-to: app/routers/mcp.py :: _tool, HINTS, TOOL_BY_NAME, _bad_args, _type_ok, _plan, _refuse_stored_paths, _holds_path, _consent, _question, _agent_call, _call, ALWAYS_TOOLS, NO_ALWAYS, _declined, MAX_WAITING, CONSENT_SECONDS, ASK_ARGS_MAX, _ask_name, _describe_args, secret_name, masked, fingerprint, carries_secret, _run, _write, _model_parts, _stop; app/services/agent_paths.py :: argument, scheme_like, for_read, for_write, read, sibling, write, granted, set_chosen, shown, shown_path; app/core/files.py :: write_in, _open_folder; app/routers/commands.py :: run
- kind: decision
- logged: v0.70.0 · 2026-12-09

Removed: the global `_allowed` skip, the window's auto-answer, and `_open_window` (a browser tab opened by the engine has no claim code, so it could never hold the key). `_allowed` stays only as the window's reported setting in `/api/mcp/status`. The engine decides before each call: `_bad_args` (unknown keys name what the tool takes, missing required, JSON types with bool kept apart from numbers, top-level enums), `_plan`, then `_consent`. Answers: deny (that tool refused for 120 s, `_declined`), once, always (that tool for any outside agent until restart, `ALWAYS_TOOLS`; never keyed on the client name). Asked every time with deny and once only: file writes (`_writes_files`), replace on an existing file, paths outside `granted()` (the Agent folder, Exports, folders the person grants through `/api/agents/folders`), `NO_ALWAYS` (commands, actions, links, variables, save and export) and calls carrying a secret. The question shows `Outside agent: <name>` (NFKC, escaped, 60 characters) or `Agent tab in formpath`, the tool and every argument escaped (Cc, Cf, Zl, Zp, Co, Cs, Cn; marks too in paths), secrets as a fingerprint; a question too long to show is refused. 90 s, at most four waiting, no window means refused. Turning outside agents off clears `ALWAYS_TOOLS`. The in-app tab is still not asked inside the agent folders, but is asked for outside paths and replaces.

Agent paths are taken exactly as given: no `~`, `..`, scheme or prefix (`pipe:`, `data:`, `file:`; a Windows drive is fine) and no surrounding spaces. `for_read` and `for_write` resolve once and record the identity; `read` opens with O_NOFOLLOW_ANY (O_NOFOLLOW elsewhere), checks identity, one name and the fd's path; `write_in` writes through the parent opened with O_DIRECTORY|O_NOFOLLOW, links a new file in (never overwrites) or replaces only when `replace` is true, and refuses a hard-linked target. Model parts are read from the model's own folder through `sibling` and `read`. Commands and `links` take no paths, `place_image` refuses `link: true`, `variables import` refuses cells that are paths or web addresses (`_cells`, `_cell_is_path`; images come as `asset:<id>`), and `actions batch` and `variables export` are refused for agents (`NO_BATCH`) because the window writes those through `/api/files/write`, which is not confined; so no raw agent path is stored. `Plan.replace` is decided when the question is built, so a file that appears during the wait is never replaced. `_blocked` comes from the window's `bridge/next` body and refuses outside agents before any question. `_asking` reserves a waiting slot before the question is queued, so concurrent calls cannot pass the limit of four. A JSON-RPC body that is not an object, or whose params is not an object, gets -32600. `_tool` takes a real title and all four hints, raises on read-only and destructive together, and sets `additionalProperties: false`. Windows falls back to path writes in `write_in`.

### app/services/agent_lookup.py, setup/agents.py · the shared finder 1.2.0
- refers-to: app/services/agent_lookup.py; setup/agents.py :: LOOKUP_HASHES; tests/test_agent_manifest.py :: test_the_shared_finder_imports_nothing_from_the_app
- kind: decision
- logged: v0.71.0 · 2026-12-11

The file was replaced whole by the family's 1.2.0, SHA-256 `83cce4f6826747d70ade7f0340e69602187ca27b8e386e0f913ac06b5bfd911b`, recorded in `LOOKUP_HASHES` beside 1.1.0. New in it: Grok (`grok`, xAI's Grok Build) as a fifth program with its install lines and folders (`~/.grok/bin`; on Windows `%USERPROFILE%\.grok\bin` and `%LOCALAPPDATA%\Programs\grok`), Cursor's PowerShell line on Windows, `install_argv` (the words that run a program's install line in a terminal tab: PowerShell on Windows, the login shell elsewhere) and `short_name`: on Windows `start_argv` gives a spaced program path by its 8.3 name when another word has a space, is empty or the path holds `@`, so such a start is no longer refused when the short name exists. The import test allows `ctypes`, which `short_name` uses.

### app/services/agent_programs.py, app/services/claude_code.py, app/core/seal.py · Grok is the fifth agent program
- refers-to: app/services/agent_programs.py :: PROGRAMS, TABS, OWN_FOLDER, _tab_file, _tab_entry, write_tab_entry, remove_tab_entry, forget_tab, open_terminal; app/services/claude_code.py :: OVERRIDES, SETTINGS, save_prefs; app/core/seal.py :: LATER; app/routers/terminal.py :: AgentBody; app/routers/claude_code.py :: PrefsBody
- kind: decision
- logged: v0.71.0 · 2026-12-11

Grok (xAI's `grok` program, Grok Build) opens like Codex, Cursor and Antigravity: `POST /api/terminal/agent {kind: "grok"}`, the status in `/api/terminal/agents`, `FORMPATH_GROK_BIN` and the sealed `grokBin` setting. `grokBin` joins `LATER`, so a seal made before it existed still holds while it is empty. Grok Build reads a project's `.mcp.json` in Claude Code's format, so its tab works in `<data>/agent-tabs/grok`, like Antigravity's, and `write_tab_entry` puts `formpath_tab` (`type: http`, the engine's `/mcp`, the tab token in `x-formpath-inapp`) into that folder's `.mcp.json`, 0600 through a part file, other entries kept; `forget_tab` takes it out when the tab closes, only while it still holds this tab's token. Antigravity keeps `.agents/mcp_config.json` with `serverUrl`. `./formpath agents install` stays with the four programs whose user-wide files it knows; Grok gets its entry per tab.

### app/services/claude_code.py, setup/claude_launch.py · Claude Code starts on Windows without cmd.exe changing a word
- refers-to: app/services/claude_code.py :: FILES, BESIDE, PASTE, revoke, _drop, _private_file, note_file, beside, windows_words, spaced, _forget_file, _words, argv, launch, type_when_ready, open_tab, _chat_words, _chat_argv, _run; setup/claude_launch.py :: config_file, main; tests/test_windows_start.py
- kind: decision
- logged: v0.71.0 · 2026-12-11

Follows formpdf. `launch` tries the plain words first. When the command interpreter would refuse them on Windows, the note goes to `--append-system-prompt-file` (a 0600 file in `AgentTokens`), the program, the server list and the note take their short names, and when a space is still left both files are copied 0600 into `.formpath-tab` in the working folder and passed by their relative paths. A first message that is still refused is no longer refused with the Chat advice: the tab starts without it and `type_when_ready` types it as a bracketed paste once the tab's output has been still for 1.5 s (45 s at most). The files belong to the tab's token: `revoke` removes them and the `.formpath-tab` folder when it is empty, and the copies of the server list go with the original on the token's first use. Chat's `claude -p` takes the same note route (`CHAT_NOTE`). Codex, Cursor, Antigravity and Grok start with the program path and Codex's `-c` words only, which cmd.exe passes unchanged; a spaced path takes its short name in `start_argv`.

`./formpath claude` passed its server list as inline JSON unless the program went through cmd.exe; it now always writes it to a 0600 file from `mkstemp` and removes it when Claude Code ends. Removed: `claude_launch.via_cmd` and the shared hash-named file in the temp folder. Tests changed: the first-message test expects the typed route and the note file, and the launcher test checks the file's mode instead of `via_cmd`. Not run: Windows, real short names.

### app/services/terminal.py · the shell tab on Windows
- refers-to: app/services/terminal.py :: login_shell, _spawn, open_session
- kind: decision
- logged: v0.71.0 · 2026-12-11

The shell tab starts the person's shell with no words of formpath's: `COMSPEC` when it names a file that exists, else PowerShell (`powershell.exe`, then `pwsh.exe`), else `cmd.exe`. Before, a `COMSPEC` that pointed nowhere started nothing. The folder goes to the pseudo-terminal as its working folder, never through a command line, so a folder with spaces needs no quoting and cmd.exe parses nothing formpath made. Not run on Windows.

### app/services/claude_code.py · Chat sends the message on standard input, always
- refers-to: app/services/claude_code.py :: _chat_argv, _feed, _run; tests/test_windows_start.py
- kind: decision
- logged: v0.71.0 · 2026-12-11

Chat put the message after `--` on `claude -p`'s command line unless the program started through cmd.exe. It now always writes it to standard input (UTF-8, from a small thread, then closes the pipe), which `claude -p` reads when no prompt word is given, so no message is ever a word on any system. Removed: `via_cmd`, which only chose between the two. Tests changed: the two Chat tests check that the words hold no message.

### app/services/agent_programs.py, app/routers/terminal.py · Install buttons run the maker's installer in a tab
- refers-to: app/services/agent_programs.py :: PROGRAMS, TITLES, install_words, _forget_when_done, install_tab; app/routers/terminal.py :: InstallBody, install_agent
- kind: decision
- logged: v0.71.0 · 2026-12-11

`POST /api/terminal/install {kind, cols, rows}` (window key, loopback origin) opens a shell tab "Install <Program>" in the home folder that runs `agent_lookup.install_argv(kind)`: PowerShell on Windows, the login shell elsewhere. The line is printed first (`> line`, with `Write-Host` or `printf`), so the person sees what runs. An unknown kind is 404, a kind with no line for this system is 409, and a second click while the same install tab runs returns that tab. When the tab ends the finder's memory and both status caches are cleared, so the dock's next `agentStatus()` finds the program and opens it. Claude Code, Codex, Cursor, Antigravity and Grok each have a line. `PROGRAMS` now takes Codex's and Cursor's lines from the finder too, so the status shows Cursor's PowerShell line on Windows instead of a bash line.

### src-tauri/windows/hooks.nsh, src-tauri/tauri.conf.json · the Windows installer stops the engine first
- refers-to: src-tauri/windows/hooks.nsh :: NSIS_HOOK_PREINSTALL, NSIS_HOOK_PREUNINSTALL; src-tauri/tauri.conf.json :: bundle.windows.nsis.installerHooks
- kind: decision
- logged: v0.71.0 · 2026-12-11

An update or uninstall while FormPath runs failed to replace `formpath-engine.exe`, the sidecar `externalBin` installs (Tauri drops the target triple from its name). Both hooks run `"$SYSDIR\taskkill.exe" /F /T /IM formpath-engine.exe` through `nsExec`, discard the exit code (`Pop $0`, nothing to stop is fine) and wait 800 ms for Windows to release the file, as formpdf does. Not run on Windows.

### src-tauri/src/system_wayland.rs, src-tauri/src/main.rs · the Linux AppImage uses the system's Wayland libraries
- refers-to: src-tauri/src/system_wayland.rs :: use_system_wayland; src-tauri/src/main.rs :: main
- kind: decision
- logged: v0.71.0 · 2026-12-11

The family's module from FormVis 2.10.1, with `FORMPATH_BUNDLED_WAYLAND` and `formpath:` in its message. Inside an AppImage the bundled libwayland copies are older than what the system's Mesa EGL driver needs, and WebKitGTK stopped at start with `EGL_BAD_PARAMETER` on Wayland desktops. `use_system_wayland` runs first in `main()` on Linux: when the system has its own copies it starts the program once more with them in `LD_PRELOAD`; `FORMPATH_BUNDLED_WAYLAND=1` keeps the AppImage's own. deb, rpm and Flatpak do not carry the libraries and are not affected. `cargo check` passes; not run on a real Wayland desktop.

### src-tauri/src/desktop_entry.rs, src-tauri/src/main.rs · the AppImage adds itself to the applications menu
- refers-to: src-tauri/src/desktop_entry.rs :: Spec, sync, status, set_enabled; src-tauri/src/main.rs :: DESKTOP, desktop_entry_status, desktop_entry_set, main; src-tauri/build.rs :: APP_COMMANDS; src-tauri/capabilities/default.json; src-tauri/Cargo.toml :: serde
- kind: decision
- logged: v0.71.0 · 2026-12-11

The family's module, copied whole. `DESKTOP` names `ai.nodemode.formpath`, FormPath, the catalogue summary and `Graphics;VectorGraphics;`. `sync` runs first in `setup` on Linux, after the Wayland restart in `main()`: inside an AppImage it writes `~/.local/share/applications/ai.nodemode.formpath.desktop` and the icons, keeps the entry pointing at the AppImage when the file moves, and does nothing when the person turned it off (a file in the config folder) or outside an AppImage. `desktop_entry_status` and `desktop_entry_set(on)` are registered on every system (off Linux they answer `none`, not an AppImage), listed in `build.rs` and allowed in the capability, since the window loads from the engine's loopback origin. The module derives `Serialize`, so `serde` (already in the lock through Tauri) is a direct dependency and has its NOTICE row. `cargo check --locked` passes; not run in a desktop session.

### app/services/terminal.py, app/services/claude_code.py · Restart this tab on a Claude Code tab
- refers-to: app/services/terminal.py :: Session.renew, restart; app/services/claude_code.py :: open_tab, _renew; app/routers/terminal.py :: restart_terminal
- kind: decision
- logged: v0.71.1 · 2026-12-11

A Claude Code tab starts with `--mcp-config` pointing at a one-use file: `is_inapp` deletes it (`_forget_file`) the first time the tab's token reaches `/mcp`. Restart this tab started the same words again, so after the first tool call a restarted tab pointed at a file that was gone and started without formpath's tools, or stopped on the missing file. A `Session` now has an optional `renew` hook that `restart` calls before it stops the old program; `open_tab` sets it to `_renew`, which issues a fresh token and file, builds the words again with `launch` (the same first message, resume id and folder, and on Windows the same short names and note file), revokes the spent token and returns what to type once the program is ready when the message could not be passed as a word. If the new file cannot be written, the running program is left alone and the restart answers 500 with the reason (`ValueError` is now caught there too). Shell tabs and the other agent programs have no hook: their token is an environment value and their tab entry stays until the tab closes, so the same words still work. Checked with a stand-in program that reports whether its `--mcp-config` file exists: on main a restart after the first use reports it missing; now it reports a new file, the old token is refused and the new one accepted. `pytest backend/tests` passes (525).

## 0.72.0 · the Form suite sprint (Android, providers, agents, MCP)

### app/core/form_secrets.py, app/services/llm.py · the family's shared key store
- refers-to: app/core/form_secrets.py (copied unchanged from the sprint's shared folder); app/services/llm.py :: keys, open_keys, _key, _keep_key; app/main.py :: lifespan; app/services/secrets.py (removed)
- kind: decision
- logged: v0.72.0 · 2026-12-15

`services/secrets.py` fell back to the plain `key` field of `llm.json` whenever no keychain answered, so on Linux without a Secret Service the model key sat in a readable JSON file. Every Form app now uses one shared store with one rule: the keychain through `keyring` first; only without one, an AES-GCM sealed `secrets.sealed` (0600) in the data folder whose 32-byte key lives in the user config folder (`~/.config/formpath/secrets.key` on Linux), never beside it; on Android a data key wrapped by the Android Keystore, handed in by the app. A store that cannot be opened raises `SecretsError`, which the window shows as the key's problem and never as "no key", and a failed write changes nothing. `open_keys` runs once at engine start: a plain key in `llm.json` is sealed with `migrate_plain` and leaves the file only after that returned; if sealing fails the plain copy stays and the reason is logged without the value. The keychain service is `formpath`, the same as before, so a key the old code put in the keychain is still found. `cryptography` is a required dependency. Do not edit `form_secrets.py`: fixes go to the shared folder first.

### app/services/providers.py, app/services/llm.py, app/routers/llm.py · the providers (C2)
- refers-to: app/services/providers.py :: PRESETS, normalised, from_address, wire, address, headers; app/services/llm.py :: _migrated, settings, status, save, add_custom, remove, _call, _wire, _to_anthropic, _to_responses, _complete, models; app/routers/llm.py :: settings, add_provider, remove_provider, models
- kind: feat
- logged: v0.72.0 · 2026-12-15

`llm.json` holds `providers` (the active id and the list) and `assistant` (`enabled`), the shape every Form app stores, plus `vision`. Every preset is always in the list with its own address; only the local ones (Ollama, LM Studio) and custom entries keep an address the person gave, because on Android Ollama is anywhere on the network. OpenCode uses `https://opencode.ai/inference/openai/v1`, its model list at `/inference/v1/models` and Anthropic-native models at `/inference/anthropic/v1/messages`; a stored `/zen/v1` keeps working. The endpoint is chosen per model: Anthropic always on Messages; OpenCode's `gpt-` models on Responses and the models its list marks Anthropic-compatible on Messages; everything else on chat completions. The Assistant's conversation stays in chat-completions form everywhere and is translated at the edge (`_to_anthropic` merges consecutive tool results into one user turn; `_to_responses` turns tool calls into `function_call` and `function_call_output` items), so the window and the MCP tool schema did not change. The single address and model of earlier versions become the provider they name, made active, and its key moves from `llm` to `provider:[id]`; the Assistant stays on for them and is off for everyone else. Checked: migration of an Ollama address with a plain key, add and remove of a custom entry, OpenCode's live model list (129 models, the Anthropic-compatible ones found), the three conversions on a tool-call round trip.

### app/services/agent_programs.py, app/services/claude_code.py · OpenCode and Ollama in the dock (C3)
- refers-to: app/services/agent_programs.py :: PROGRAMS, TABS, OWN_FOLDER, status, _ollama_provider, _answers, ollama_args, _tab_file, _tab_entry, _tab_servers, _tab_table, open_terminal; app/services/claude_code.py :: OVERRIDES, SETTINGS, the two agent_lookup.register calls; app/routers/terminal.py :: AgentBody; app/routers/claude_code.py :: PrefsBody
- kind: feat
- logged: v0.72.0 · 2026-12-15

`agent_lookup.py` is the shared finder, hash-locked at 1.2.0, so OpenCode and Ollama are registered at import time from `claude_code.py` and Grok's title is set to Grok Build there; the file itself is unchanged. An OpenCode tab gets its own folder and `formpath_tab` under `mcp.servers` in that folder's `opencode.json` (`type: remote`, `oauth: false`, the tab token as a header), taken out when the tab closes, as Antigravity and Grok do with their files. An Ollama tab runs `ollama run` with the Ollama provider's model, or the first model `ollama list` prints; with none it says how to pull one. When the program is missing but a server answers at the Ollama provider's address (two-second probe), the status carries a note that sends the person to Preferences, Plugins. The three tests pinned to the old program list and the place names expect the new ones.

### app/core/agent_key.py, ../setup/mcp_stdio.py, formpath_engine.py · the installed app's MCP server
- refers-to: app/core/agent_key.py :: ADDRESS_NAME, publish_address, withdraw; app/main.py :: lifespan; ../setup/mcp_stdio.py :: engine_url, forward; formpath_engine.py :: mcp, selfcheck; ../setup/freeze_backend(.bat) :: --add-data mcp_stdio.py
- kind: fix
- logged: v0.72.0 · 2026-12-15

`form-app.json` says formpath has an MCP server, but the frozen engine only served HTTP, and the desktop engine picks a free port, so nothing installed could reach it over stdio. `formpath-engine mcp` now runs the bridge frozen beside the engine in attach mode. The engine writes `mcp-address` (0600, `http://127.0.0.1:[port]/mcp`) beside `mcp-agent.key` at start and removes it at shutdown only if it still holds its own address; the bridge reads it on every request when no `FORMPATH_MCP_URL` is set and answers ping-only while nothing runs. Checked: with the engine on a free port, `formpath_engine.py mcp` in attach mode answered `initialize` (protocol 2025-11-25, server formpath) and `tools/list` (93 tools); both files were gone after the engine stopped.

### formpath_android.py, app/core/config.py, app/services/terminal.py · the engine on Android
- refers-to: formpath_android.py :: start, stop, wait; app/core/config.py :: ANDROID, notices_path; app/services/terminal.py :: ANDROID_NOTE, open_session; requirements_android.txt
- kind: feat
- logged: v0.72.0 · 2026-12-15

Chaquopy imports `formpath_android` and calls `start(home, key)`. It sets the environment before any `app` import (so `config.ANDROID` is read correctly), configures the key store with the Android data key and nothing else, seals any legacy key, and serves uvicorn on a free loopback port in a thread with `h11` and `wsproto` (no compiled extras). A store that cannot be opened stops the start with its message. Terminals, Claude Code tabs, agent programs and installers all pass through `terminal.open_session`, which refuses on Android with one sentence that points to Termux and the Assistant. `ptyprocess` stays in the Android requirements only so `terminal.py` imports. Checked on this computer: `start` served `/api/version`, keys went to `secrets.sealed` with the Android backend named, and a terminal request was refused with the sentence.

## 0.77.0 · the family pass (start on Windows, MCP, keys, the tour)

### engine_start.py, engine_mcp.py, formpath_engine.py, ../setup/freeze_backend(.bat), ../src-tauri/tauri.windows.conf.json · the engine's start and `run mcp`
- refers-to: engine_start.py :: prepare, no_wmi, watch_start; engine_mcp.py :: serve; formpath_engine.py :: main, mcp; ../setup/agents.py :: packaged_launch; ../agents/manifest.json :: mcp.launch
- kind: fix
- logged: v0.77.0 · 2026-12-21

**The pipe from the window (2026-12-21).** `own_stdin()`, called by `prepare()`, moves stdin to a private descriptor and gives 0 the null device before anything loads. On Windows the C runtime locks descriptor 0 while a read waits; NumPy's OpenBLAS (its Fortran runtime looks at stdin as it loads), or a program that inherits the pipe, then waits for ever. This, not WMI, is what stopped FormWav 2.48.5: no report has shown the WMI hang described below, so that part is a precaution. GFORTRAN_STDIN_UNIT=-1 is set with `os.putenv`, so programs given a copy of `os.environ` do not get it. Checked on Linux with a shim that adds Windows' lock; not run on Windows.

Python 3.12's `platform` asks WMI with no time limit, so on a PC whose WMI never answers the engine hung before its first log line. `prepare()` is the entry's first call, before any `app` import, and answers those questions from the registry and the environment. `watch_start` writes the stacks of a slow start into the engine's log.

`formpath-engine run mcp` is the family's one command; `mcp` and `--mcp` stay. The bridge answered only while the window was open. Now the lists come from the MCP route inside the engine when no app runs, and a tool call opens the app beside the engine. `--check` prints one JSON line. The manifest's `mcp.launch` is written by the agents sync from Tauri's `externalBin`.

A `--onefile` engine unpacks into %TEMP% at every start. On Windows only it is now one folder: the exe as the sidecar, `formpath-engine-files` as a resource beside it.

### app/core/key_index.py, app/services/llm.py · key status without the keychain
- refers-to: key_index.py; llm.py :: status, open_keys, _keep_key
- kind: rationale
- logged: v0.77.0 · 2026-12-21

Showing Preferences opened the keychain for every provider, which can raise a system prompt. `keys.json` holds only the names of saved keys and their last four characters (none for a key under eight characters). The key itself stays in `form_secrets` and is read when a request needs it. Keys saved before this file existed are entered in it once per install, at the first status question of a run, by a marker in the file and not by the file's existence: another key's first use can create the file before.

### app/routers/claude_code.py, app/services/claude_code.py · the dock tour's flag
- refers-to: claude_code.py :: tour, set_tour; services/claude_code.py :: tour_seen, keep_tour
- kind: feat
- logged: v0.77.0 · 2026-12-21

`dockTourSeen` sits in the agent preferences file because the engine's port, and so the page's own storage, can change between starts. It is outside the seal: it grants nothing.

### app/services/link.py, app/routers/link.py, setup/formlink.py · the other Form apps
- refers-to: services/link.py :: announce, withdraw, start, _program; routers/link.py :: router; formlink.json; app/main.py :: lifespan
- kind: feat
- logged: after v0.78.0 · 2026-12-26 · no version change

setup/formlink.py is formlink's own installer, copied unchanged. The package goes to backend/vendor/formlink (ignored by git), which link.py puts at the end of sys.path; the frozen engine gets it through `--paths`. Without it, and on Android, the engine runs as before with no /api/link routes, and `--selfcheck` names it missing.

formlink's router is mounted under WindowKeyGuard like every /api route and gets window_key.require as its own guard as well, so an agent's key does not open it. Agents go through the MCP tools, which ask the person; send_to_app is in NO_ALWAYS.

start opens only what FormPortal's installed.json names and formlink found inside FormPortal's folder: an .app on macOS, an executable named like the app on Windows, an AppImage or such an executable on Linux. The engine's own FORMPATH_, PyInstaller and AppImage variables are not passed on, or the other app would take formpath's port and libraries.

### app/services/vectorimport.py, app/routers/io.py · .cdr and .cmx
- refers-to: services/vectorimport.py (vectorimport's client, copied unchanged) :: find, install, read_drawing; services/vectorimport.json; routers/io.py :: vector_import, install_vector_import
- kind: feat
- logged: after v0.78.0 · 2026-12-26 · no version change

The program runs as a child process with a time and memory limit and is looked for in VECTORIMPORT_BIN, then the data folder. It is not shipped. services/vectorimport.json is the release's own record, copied unchanged: 424 means this computer has a build, and the window asks before it calls /vector-import/install, which checks every file against the record; 501 means there is none. An agent's open_file never installs and gets the sentence. The record names Linux x86_64 only so far. TODO: copy the record again when vectorimport publishes the other builds.

## app/services/project_format.py

### app/services/project_format.py · KINDS holds the brush stroke
- refers-to: app/services/project_format.py :: KINDS, _walk; ../frontend/vendor/formvector/engine/types.ts :: VNode
- kind: fix
- logged: v0.78.2 · 2026-12-25

Brush strokes became the node kind `stroke` in formvector 0.3.2, but the list here was not extended, so Save into the library, Package, Import and opening a library project refused every document with one. `KINDS` must hold exactly the kinds of `VNode`: compare the two when the formvector pin moves, because nothing in the window checks them. A stroke has no children, so `_walk` is unchanged.
