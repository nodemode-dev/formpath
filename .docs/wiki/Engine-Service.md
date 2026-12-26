# Engine Service

`backend/` is a FastAPI service on 127.0.0.1:8230 (a free loopback port in the desktop app).

| Router | Purpose |
| --- | --- |
| `system` | health, version, capabilities |
| `projects` | the `.fpth` library: list, open, save with conflict copies, delete, package, import, the library folder |
| `fonts` | installed fonts: list, find by family and style, serve the file for outlines |
| `io` | writes what the window exports or saves for an agent to the absolute path the agent named |
| `mcp` | the MCP endpoint (`POST /mcp`), the tool catalogue and the bridge to the window |
| `llm` | the assistant's language model (Ollama or an OpenAI-compatible endpoint), keys in the system keyring |
| `plugins` | installed plugin scripts |
| `nodemode` | sending artwork to a NodeMode canvas |
| `link` | the other Form apps: formlink's routes for the window (`/api/link/apps`, `send`, `back`, `inbox`), and `/api/link/start`, which opens an app FormPortal installed. formlink is pinned in `backend/formlink.json` and installed by `setup/formlink.py` into `backend/vendor/formlink` |
| `terminal`, `claude_code` | the terminal dock's processes and the Claude Code and Chat tabs (see [[Terminal]]) |
| `commands`, `batch` | the command catalogue the window posts and the CLI reads, and the action sets (list, save, delete) that Actions and Batch use |
| `color` | ICC profiles for color management |
| `outlines`, `spell` | glyph outlines for Create Outlines, and spelling |

Each router is in `backend/app/routers/`, with its work in `backend/app/services/` and the keys and guards in `backend/app/core/`. On Android the same engine runs inside the app (`backend/formpath_android.py`); see [[Android]].

A .env file in `backend/` (never committed; `backend/.env.example` is the template) sets `FORMPATH_HOST`, `FORMPATH_PORT`, `FORMPATH_DATA_DIR`, `FORMPATH_CORS_ORIGINS` and `FORMPATH_DIST`.
