# Troubleshooting

Real failure modes from `CHANGELOG.md`, the HASHOUT logs, the manual and the code, each with its fix or its state.

## Running from source

| Symptom | Cause and fix |
|---|---|
| The window says the engine is offline | Start it with `./formpath boot` (`formpath.bat boot` on Windows), or run `./formpath doctor` to see what is missing (Node, Python, Rust, installs, ports 5230 and 8230). |
| The page asks for a window key | From source, `./formpath boot` prints the window address with a one-time `#claim=` code. Open that address once. |
| An agent gets 403 from `/mcp` | It needs the agent key, written fresh at each engine start to `mcp-agent.key` in the data folder. `./formpath mcp` and `./formpath cli` send it; a hand-written client config does not hold it. |
| `./formpath counts --check` fails | The README's line counts are behind the code; update them in the same change. |
| `./formpath agents sync --check` fails | The harness skill's tool reference is behind `backend/app/routers/mcp.py`; run `./formpath agents sync`. |
| `npm audit` fails CI | A dependency has a published advisory. The `fix/vite-8.3.8` branch moves Vite to 8.3.8 for GHSA-p4f5-76q4-ffq7 and is not on `main` yet. |

## In the app

| Symptom | Cause and fix |
|---|---|
| A font is missing | formpath draws the type with Inter until the font is available. Install it, then restart formpath. |
| A PDF or `.ai` opens with parts missing | Encrypted PDFs ask for their password; `.ai` files saved without PDF compatibility, mesh shadings, tiling patterns and some scanned image formats do not come in. The message lists what was left out. |
| Images missing from an opened EPS | Images inside an EPS are left out by formpath's PostScript interpreter; the message says so. |
| Something broke | Help, **Copy Error Log** copies the recent errors to paste into a report. |
| The desktop app forgot preferences, the theme and the last session at each start | Fixed in v0.73.0: they are kept in formpath's settings folder. |
| Linux AppImage crashed at start on Wayland | Fixed in v0.71.1: it uses the system's Wayland libraries; `FORMPATH_BUNDLED_WAYLAND=1` keeps the AppImage's own. |
| Windows: Claude Code refused to start, or the installer stopped on a file in use | Fixed in v0.71.1. |
| A restarted Claude Code tab came back without formpath's tools | Fixed in v0.71.1. |

## Known gaps found while writing this wiki

- **Shift+Ctrl+O is bound twice.** File, **Open from Disk...** and Type, **Create Outlines** both carry Shift+Mod+O in `frontend/src/app.ts`. The command registry keeps the last command registered for a key, which is Create Outlines, so the key does not open a file, and does nothing when no type is selected. Not tried by hand; read from the code.
- **Tool names in `docs/MANUAL.md`.** The manual still says Puppet Warp, Shape Builder and Live Paint where the rail shows Pin Warp Tool, Shape Crafter Tool and Fill Regions, and "Allow agents" where Preferences shows Outside agents (MCP). See [[User-Manual]].
- **Android** is an experimental build that no check here runs on a device.
- `docs/PARITY.md` lists the rows that are still partial.

Related: [[Verification]] · [[Development-Workflow]] · [[Getting-Started]]
