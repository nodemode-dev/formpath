# Development workflow

How changes are made in formpath and what CI checks. The branch model is in `.docs/BRANCHING.md`; releases are on [[Releasing]]; the checklist before a change lands is on [[Verification]].

## Conventions

- **HASHOUT logs.** Source files carry no comments that explain decisions. The reasons, removed code and open questions live in `frontend/HASHOUT_LOG.md`, `backend/HASHOUT_LOG.md` and `android/HASHOUT_LOG.md`. Read the log before editing a layer and add an entry with the change. Planning documents (DEV_PLAN, BUILD_NOTES, TEST_PLAN, the root log) ship in the planning sidecar, not in this tree.
- **Surgical edits.** An existing file is changed one region at a time by hand: no patches, `sed`, codemods or scripted rewrites. New files are written whole.
- **No DOM flash.** Lists update with `patchList` and every write goes through a guarded setter in `frontend/src/ui/dom.ts`; every `z-index` is a token in `frontend/src/styles/tokens.css`.
- **Skills first.** Code work routes through `.claude/skills/formpath-skillset/SKILL.md`, which maps the subsystems and loads the right references.
- **Names.** Other vendors' product and feature names appear only to name a file format or compatibility, and in `docs/PARITY.md`; never as a formpath command, tool, panel or MCP tool description. The three-star sparkle icon is banned app-wide (`setup/icon_rules.py` checks it).
- **Versions** are written with dots, `v0.73.0`, everywhere; dates and times in the CHANGELOG and logs are US Eastern.
- **Commits** follow Conventional Commits with the version in the summary, with no attribution trailers and no "Generated with" line. nodemode-ai's own work is committed as `nodemode-ai <mackin@nodemode.ai>`. A contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email; nobody re-authors, re-signs, squashes or rebases another person's commits.
- **Text.** No emoji and no em dash in tracked text.
- **Tests** live in `backend/tests/` (pytest), `frontend/tests/` (vitest, pure logic) and `frontend/tests/window/` (pytest with Playwright). New tests are written only when the owner's test plan names them.

## Local checks

```shell
./formpath check            # frontend type check and build, engine compile and self-check, harness sync, sparkle-icon rule
./formpath counts --check   # the line counts in the README
./formpath agents sync --check
cd frontend && npm test
cd backend && python -m pytest tests -q
```

`./formpath doctor` checks Node, Python, Rust, the installs and the ports first. Heavy builds on a shared machine go under `flock`.

## What CI runs

`.github/workflows/ci.yml` on every pull request and on pushes to `main` and `compile_v*` (runs on those two are never cancelled, because formcompiler releases a commit only when this workflow passed on it):

| Job | What it checks |
|---|---|
| `frontend` | `npm ci`, `npm audit --audit-level=low`, `npm run build` |
| `test` | The engine tests (`python -m pytest tests`), `setup/notices.py --check` (the third-party notices cover what ships), and the document engine tests (`npm test`) |
| `window` | Builds the window, installs Playwright's Chromium and runs the window smoke tests in `frontend/tests/window` |
| `backend` | Installs `backend/requirements.txt`, compiles the engine, runs `python formpath_engine.py --selfcheck`, boots the engine and probes it |
| `harness` | `setup/agents.py sync --check` (the harness skill's tool reference matches the engine) and `setup/mcpb.py check` (the Claude Desktop extension manifest) |
| `scripts` | Shell syntax of the setup scripts, `setup/icon_rules.py` (no sparkle icon), and no em dash in tracked markdown and no emoji in tracked text |

`.github/workflows/wiki.yml` publishes `.docs/wiki` to the GitHub wiki after a push to `main` that touches it.

## Pull requests

Open a pull request into `main` from a `feat/`, `fix/`, `docs/` or `chore/` branch. The owner's `fpush` (or `formpr`) signs, pushes and merges it with a merge commit when CI passes; never squash. Say in the body what was checked and what was not.

Related: [[Verification]] · [[Releasing]] · [[Troubleshooting]]
