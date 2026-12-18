# Verification

The tests the owner's plan names are in the tree: `backend/tests/` (pytest: the engine guard, consent, MCP, versions, agent programs and the manifest), `frontend/tests/` (vitest: `.fpth`, SVG, PDF, Pathfinder, type outlines, history and more) and `frontend/tests/window/` (pytest with Playwright, the window smoke). New tests are written only when that plan (the family test plan in the planning sidecar) names them.

What every change is checked against before it lands:

- `./formpath check`: type check and production build of the frontend, a compile and self-check of the engine, the harness skill in step with the MCP catalogue, and the sparkle-icon rule.
- CI (`.github/workflows/ci.yml`): `npm audit`, the frontend build, the engine and document engine tests, the third-party notices, the window smoke, the engine boot and MCP probe, `setup/agents.py sync --check`, the Claude Desktop extension manifest, shell syntax, the icon rule, and a scan for em dashes and emoji in tracked text. The jobs are listed on [[Development-Workflow]].
- UI changes: a browser run with the CPU throttled four times or more and a slow network, hard reload, every touched path exercised, watching the moment of change. No layout shift, no rebuilt rows, no console errors.
- Agent changes: an MCP session that draws, paints, sets and outlines type, and exports SVG, PDF and a project, with the window asking once.
