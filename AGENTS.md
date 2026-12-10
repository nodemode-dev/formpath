# formpath

A vector illustration editor for the web and the desktop, the vector member of the form family: vanilla TypeScript and Vite frontend, Python and FastAPI engine service, Tauri 2 shell. Two kinds of work happen here; pick the one the person asked for.

## Drawing (natural language)

When the person wants artwork made or changed (a poster, a logo, an icon, a diagram, type set and outlined, colours changed, shapes combined, files opened, saved or exported), use the `formpath` MCP server's tools, guided by the `formpath-harness` skill in `.agents/skills/formpath-harness` (its `references/tools.md` lists every tool). Start with `get_document` and `get_image`, and check each change with `get_image`.

The MCP server is configured for this repository in `.codex/config.toml` (Codex) and `.cursor/mcp.json` (Cursor); both run `./formpath mcp`, which starts the formpath engine when it is not running. From any other folder, `./formpath agents install` sets Claude Code, Codex, Cursor and Antigravity (Google's `agy` program) up for the user account. The bridge sends the per-launch agent key from `mcp-agent.key` in formpath's data folder; no config file holds it. The formpath window asks the person about each tool call (deny, once, or always for that tool until formpath restarts); every tool error says what to do next.

## Declined for patent risk (2026-10-23)

Never add back: a Shaper or Shape Crafter operation inferred from where or how a stroke lands (it always comes from the user's mode or held key, or the `operation` argument; a mismatch does nothing and says so); a Trace Image mode that traces between two clicked points. Leave the live re-tracing Trace Image object as it is.

## Changing formpath's code

Read `CLAUDE.md` and `.claude/skills/formpath-skillset/SKILL.md` first: they map the subsystems, the laws that apply everywhere, and the specialist sub-skills. After changing the MCP tools in `backend/app/routers/mcp.py`, run `./formpath agents sync` so the harness skill's tool reference and its mirror follow; CI fails until you do.
