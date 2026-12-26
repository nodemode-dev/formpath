# Agents and MCP

formpath's engine serves an MCP endpoint at `POST /mcp` (stateless JSON-RPC). `./formpath mcp` is a stdio bridge to it for Claude Code, Codex, Cursor, Antigravity, Grok Build, OpenCode and other clients, and starts the engine when it is not running.

The command is the same in every Form app: `./formpath run mcp` here, `formpath-engine run mcp` for the engine inside the installed app (`mcp` and `--mcp` work too). `--check` after it prints one line with the app, its version and how many tools it lists. The installed engine lists its tools with formpath closed, and opens formpath when a tool needs it.

```text
agent -> ./formpath mcp (stdio) -> POST /mcp -> window long-poll POST /api/mcp/bridge/next -> AgentBridge.run() -> engine
```

The tool runs in the open formpath window, against the same engine a person uses, so every change is one undo step and shows on the canvas. `POST /mcp` needs the agent key: each engine start writes a new one to `mcp-agent.key` (mode 0600) in the data folder, and `./formpath mcp` and `./formpath cli` send it. No config file holds it. The key opens `/mcp` and the catalogue reads `GET /api/commands` and `GET /api/capabilities`, nothing else; a refusal is a 403.

The engine decides about every call before it runs: the window shows "Outside agent: <name>", the tool and every argument in full, and the person answers Deny, Allow once, or Always allow this tool (for any outside agent, until formpath restarts). A question waits 90 seconds; at most four wait at once; with no window open the call is refused. Writing or replacing a file, a path outside the folders agents may use (the Agent folder and Exports in the data folder, plus folders the person grants), any menu command, actions, links, variables and calls that carry a secret are asked every time and never offer Always. Agent paths are full paths taken exactly as given; formpath keeps no file path an agent gave, so `place_image` embeds and `links` does not relink for an agent.

Only formpath's own window holds the window key, which every `/api/` route except health and version needs. The desktop app hands it to the window over the engine's standard output. Running from source, `./formpath boot` prints the window address with a one-time `#claim=` code; the page claims the key with it once and removes it from the address bar. Images the window loads as elements use short-lived signed URLs. Plug-ins run in sandboxed frames, ask the page to run their tool calls, and never receive the key.

The window side of the bridge is private to the formpath window. On load the window asks `POST /api/mcp/bridge/session` for a secret, which the engine gives only to a request whose Origin is formpath's own page (the Vite dev and preview origins on 5230 and 5231, or the engine's own loopback origin, which is also the desktop app's main window). Every bridge call (`next`, `result`, `stop`) is a POST carrying the secret in `X-Formpath-Bridge` from that Origin; anything else is refused with 403, a GET of `next` with 405. Only the window holding the newest secret receives queued calls, and a result is accepted only from the window the call was handed to. `POST /mcp` needs the agent key, not the bridge secret.

## Setup

- In this repository, `.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` already point at `./formpath mcp`.
- From anywhere else: `./formpath agents install` adds the server and the `formpath-harness` skill for Claude Code, Codex and Cursor, and the server for Antigravity (in `~/.gemini/config/mcp_config.json`).
- After changing `backend/app/routers/mcp.py`: `./formpath agents sync` regenerates `.claude/skills/formpath-harness/references/tools.md`, mirrors the skills to `.agents/skills` and writes `agents/manifest.json`, the file that lists the tools, the read-only tools, the tools that need the person's Allow, the skills and the transports for other family programs to read. `./formpath agents sync --check` fails when any of them is out of date.

## Tools

95 tools in sixteen groups: looking (`get_document`, `get_image`, `get_svg`, `get_object`), files (with `form_apps` and `send_to_app` for the other Form apps), selecting (with `select_similar`, the Magic Wand), drawing (with `edit_shape` for live shapes), paint and appearance (freeform fills, `color_harmony`, `graphic_style` with linked styles and built-in libraries), objects and layers (with `attributes` for fill rules, path direction and notes), transform and align, path operations, effects and live objects (with the Effect Gallery's effects in `apply_effect`, `three_d` with Map Art and shadows, `live_paint`, `gradient_mesh`, `symbolism`, `edit_pattern` and live tracing in `image_trace`), artboards, type (`set_text`, `text_flow` for threads and wrap, `text_style`, `find_font`, `create_outlines`), colour management (`list_color_profiles`, `convert_to_profile`, `proof_colors`), generative (`generative_shape_fill`, `text_to_vector`), graphs and data (`graph`, `variables`), commands (`list_commands`, `run_command` for any menu command) and history. The harness skill's tool reference, `.claude/skills/formpath-harness/references/tools.md`, lists every parameter.
