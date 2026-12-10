---
name: agent-harness
description: The formpath agent harness. Use for adding or changing an MCP tool, the TOOLS catalogue, the bridge from the engine service to the window, consent, the AgentBridge dispatch, run_command and list_commands, the assistant and plugins sharing the tools, ./formpath mcp, ./formpath agents install and sync, and the formpath-harness skill's generated tool reference.
---

# agent-harness

## Path of a call

```text
client -> setup/mcp_stdio.py (stdio) -> POST /mcp (backend/app/routers/mcp.py)
       -> queue -> window long-poll POST /api/mcp/bridge/next -> AgentBridge.run(name, args)
       -> engine -> result -> POST /api/mcp/bridge/result -> JSON-RPC response
```

The window bridge is private to the formpath window: it gets a secret from `POST /api/mcp/bridge/session` (issued only to formpath's own Origin) and sends it in `X-Formpath-Bridge` on every bridge call through `io/api.ts`. Never add a bridge endpoint that skips `_bridge_refusal`, and never make one a GET.

`POST /mcp` needs the per-launch agent key (`core/agent_key.py`, file `mcp-agent.key` in the data folder); `WindowKeyGuard` in `core/window_key.py` refuses every other `/api/` route without the window key, except health, version and the claim. Every call goes through `_agent_call`: `_bad_args` (unknown keys, missing required, wrong types), `_plan` (paths through `services/agent_paths.py`, taken exactly as given, resolved once with their identity), then `_consent`, which the server decides per call and per tool: `ALWAYS_TOOLS` in memory, never keyed on the agent's name, 90 s, at most four waiting, refused with no window. Writing or replacing a file, paths outside the agent folders, `NO_ALWAYS` tools and calls carrying a secret (`secret_name`, `masked`, `carries_secret`) get answers `deny`, `once` only. The window never answers by itself; the question shows every argument escaped. File tools (`open_file`, `save_project`, `export_file`, `place_image`) run in the backend, which reads through `agent_paths.read` (O_NOFOLLOW, identity, one name) and writes through `files.write_in` (parent dir fd, no overwrite unless `replace`). Commands and `links` never take paths, and no agent path is stored.

## Adding a tool

1. Add an entry to `TOOLS` in `mcp.py` with `_tool(name, title, description, properties, required, readOnlyHint=..., destructiveHint=..., idempotentHint=..., openWorldHint=...)`; all four hints are required, the title is a short real title, and a read-only tool cannot be destructive. Descriptions say what the tool does and what to call next; property descriptions give units and defaults.
2. Add the `case` in `AgentBridge.run` (`frontend/src/automation/agent-bridge.ts`). Validate arguments, throw `ToolError` with a message that tells the agent what to do, and make the change one engine edit so it is one undo step.
3. Add the name to a group in `setup/agents.py` (`GROUPS`), then run `./formpath agents sync`. CI runs `agents sync --check`.
4. Document it in the `formpath-harness` skill's sub-skill that owns its area.

## Rules

- Never rename a tool or parameter; add new ones.
- Coordinates are document points, origin at the first artboard's top-left, y down; rotation is degrees counter-clockwise for positive values.
- Plugins reach the same tools through `plugins/host.ts`, with file tools blocked; the assistant blocks them too.
