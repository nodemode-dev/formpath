# formpath

formpath is the vector illustration editor of the NodeMode form family. It draws on artboards with live shapes, the Pen and Curvature tools, Pathfinder, gradients, an appearance stack with live effects, type that outlines to paths, symbols, blends, repeats and image trace, and it reads and writes SVG, PDF, PNG, JPEG, WebP and its own `.fpth` projects.

It runs in a browser against a small Python engine service, as a desktop app on macOS, Windows and Linux, and as an Android app, and agents draw in it through an MCP server with 95 tools.

**Current version:** v0.79.0 · **Stack:** vanilla TypeScript and Vite, Python 3.12 and FastAPI, Tauri 2 (Rust), Kotlin and Chaquopy on Android · **Platforms:** macOS, Windows, Linux, Android (experimental), web (development and the offline demos)

## Status at a glance

| Area | State |
|---|---|
| Desktop app on macOS, Windows and Linux | Stable, released through formcompiler |
| Drawing, Pathfinder, type, effects, symbols, live objects, SVG, PDF, `.fpth` | Stable, covered by the vitest suites in `frontend/tests/` |
| EPS, DXF, DWG, PSD, TIFF, `.ai` import | Working; some files come in partly, with a message naming what was left out |
| Default color profiles and preferences kept in the desktop app (v0.73.0) | Working |
| Brushes of your own (v0.78.0); Barcode, Contour, Block Shadow and Send To (v0.79.0) | Working; v0.79.0 is not verified on macOS, Windows or Android |
| MCP server, terminal dock, Assistant, providers | Working on the desktop; covered by the engine's pytest suites |
| Android APK (v0.72.0) | **Experimental**: built by formcompiler's extra, not run on a device by any check here · see [[Android]] |
| Parity with the leading vector editor | Check by check on https://formai.tools/benchmarks/formpath/; this project's own older audit is on [[Parity]] |
| Known bug | Shift+Ctrl+O is bound to both Open from Disk... and Create Outlines · see [[Troubleshooting]] |

## Where to go

- **Using the app:** [[User-Manual]], then [[Manual-Workspace]] · [[Manual-Drawing-and-Editing]] · [[Manual-Paths-Color-and-Effects]] · [[Manual-Type]] · [[Manual-Layers-and-Live-Objects]] · [[Manual-Files-and-Export]] · [[Manual-Menus]] · [[Keyboard-Shortcuts]] · [[Manual-Preferences]] · [[Manual-Assistant-and-Agents]] · [[Manual-Desktop-and-Android]]. The full manual is `docs/MANUAL.md`, also Help, formpath Help (F1).
- **Getting it running:** [[Getting-Started]]
- **How it is built:** [[Architecture]], then [[Engine]], [[Tools]], [[UI-Shell]], [[Engine-Service]], [[Project-Format]], [[Agents-and-MCP]], [[Terminal]], [[Desktop]] and [[Android]]
- **Changing it:** [[Development-Workflow]], [[Verification]], [[Releasing]], `.docs/BRANCHING.md`
- **How close to the leading vector editor it is:** [[Parity]]
- **Something broke:** [[Troubleshooting]]

## Editing this wiki

The source of truth is `.docs/wiki/` in this repository. Edit the pages there on a `docs/*` branch (or with the code they describe) and merge through a pull request. The `wiki` workflow (`.github/workflows/wiki.yml`) publishes the folder to the GitHub wiki on every push to `main` that touches it, and can be run by hand. Direct edits in the GitHub wiki UI are overwritten by the next publish. The GitHub wiki must have one page created by hand once before the first publish; until then the workflow stops and says so.

Formatting rules for every page: no emoji, and no em dash (use the interpunct `·`, a comma, a colon or parentheses). Versions are written `v0.73.0`, times in US Eastern.
