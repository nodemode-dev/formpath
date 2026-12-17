# Terminal

The window has a terminal dock at its foot: shell tabs, Claude Code tabs and a Chat tab, with an ask bar below them, as in formvis and formlit. The engine owns every process; the window draws output and sends keys. Window > Terminal (Alt+Shift+Mod+T), Window > New Terminal, Window > Claude Code (Alt+Shift+Mod+C) and Window > Chat with Claude (Alt+Shift+Mod+H) open it, and so do the Claude Code and Terminal buttons in the title bar, which light while the dock shows that kind of tab and hide it when clicked again.

| Source path | What lives there |
| --- | --- |
| `backend/app/services/terminal.py` | PTY sessions: `ptyprocess` on macOS and Linux, `pywinpty` (ConPTY) on Windows; a 256 KiB scrollback per session; resize, restart and close; every child gets `FORMPATH_TERMINAL=1` and the engine's address (`FORMPATH_ENGINE_URL`, `FORMPATH_MCP_URL`) |
| `backend/app/routers/terminal.py` | `/api/terminal`: list, open, resize, write, read, restart and close, and a WebSocket at `/api/terminal/{id}/stream` (text frames are output, binary frames are control messages). `origin_ok` refuses any Host that is not a loopback name and any Origin that is not a configured CORS origin, a loopback or Tauri one, because WebSockets are not covered by CORS |
| `backend/app/services/claude_code.py`, `backend/app/routers/claude_code.py` | Finds `claude` (`FORMPATH_CLAUDE_BIN`, the path, then the login shell) and reports whether it is installed; a Claude Code tab runs it with formpath's own `/mcp` attached (`--mcp-config`, `--allowedTools mcp__formpath`) and an in-app token that is private to that tab (one per tab and per Chat run, in a mode 0600 file whose path is passed as `--mcp-config`, deleted when the tab closes; a plain Terminal tab has no token), in the Agent folder of the data folder, or the `claudeFolder` preference or `FORMPATH_AGENT_DIR` when set (`workdir()`; the program's own path is set in Preferences > Plugins > Agent Programs); the Chat tab runs it in stream-JSON mode and streams its messages on `/api/claude/chat/stream` |
| `frontend/src/dock/` | The family's shared dock module (contract version 2.3.1 in `frontend/src/dock/CONTRACT.md`, the same in every app): `frontend/src/dock/dock.ts` (tabs, head buttons, the ask bar that sends the document name and selected node ids with the prompt, the grip, bottom or right placement), `frontend/src/dock/terminal.ts` (xterm.js with the fit addon), `frontend/src/dock/agents.ts` (Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity, Ollama), `frontend/src/dock/consent.ts` (the Outside agents question) |
| `frontend/src/dock-adapter.ts` | formpath's adapter: turns the dock's calls into this engine's routes and sockets, with the window key |
| `frontend/src/ui/dock-tabs.ts`, `frontend/src/ui/android.ts` | formpath's own dock tabs (the Assistant), and the Termux agents tab on Android |
| `frontend/src/ui/titlebar-tools.ts` | The Claude Code and Terminal buttons (`syncDock` lights them) |
| `frontend/src/dock/chat.ts`, `frontend/src/ui/dock-chat.ts` | The Chat tab: status, usage, messages, tool chips, Stop, From Claude Code..., Open in Claude Code (the conversation continues in a terminal tab with `--resume`) and New Chat |
| `frontend/src/dock/dock.css`, `frontend/index.html` | Layout, and the boot script that writes `data-ft-dock` and `data-ft-dock-h` on the root element from `formpath.terminal` before first paint, so a dock left open opens in place without moving anything |

## Rules

- Process control belongs to the engine or the Tauri shell, never to page code; the page reaches the engine only through `frontend/src/io/api.ts`.
- A terminal is remote code execution, so every route and socket passes `origin_ok` and also needs the window key (a header on routes, a one-time ticket made with it on the two sockets), and the terminal, Claude Code and chat commands are window-only: `run_command` refuses them to agents (`WINDOW_ONLY` in `frontend/src/automation/catalogue.ts`).
- Claude Code is the person's own install: formpath never bundles it and never reads or stores a credential.
- Terminal output is appended to xterm's own nodes, never rebuilt, and xterm's scrollbar elements are hidden by `frontend/src/dock/dock.css`.
- Every child ends when its tab closes or the engine exits.
