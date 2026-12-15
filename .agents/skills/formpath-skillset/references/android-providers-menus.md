# Android, providers, the agent dock and the titlebar

What 0.72.0 added and where it lives. Read this before changing any of it; the shapes come from the Form family's sprint contracts and are the same in every app.

## Android

| Part | Where |
| --- | --- |
| Shell | `android/` (Kotlin, Chaquopy 17.2.0, AGP 8.13.2, minSdk 34, arm64-v8a); its own `README.md` and `HASHOUT_LOG.md` |
| Engine entry | `backend/formpath_android.py` `start(home, key)`, returns the address and window key on two lines |
| Packages | `backend/requirements_android.txt`; `setup/android_wheels.py` builds pydantic-core |
| Build | `setup/build_android [VERSION]` writes `release-dist/formpath-[version]-android-arm64.apk` |
| Window | `frontend/src/ui/platform.ts` (`onAndroid`), `frontend/src/ui/android.ts` (open, save sheet, Send a Copy, Termux and Ollama dock tabs) |

Rules:

- `window.__FORM_PLATFORM__ = {os: "android", form}` is set before the first script. The boot script in `frontend/index.html` copies `form` to `data-form` on the root before paint; styles for tablet and phone key off `:root[data-form="tablet"]` and `:root[data-form="phone"]`.
- The full menu row shows on every form factor and scrolls sideways when narrow. No collapsed menu button.
- Terminals, Claude Code, Chat with Claude and the Install commands are not registered on Android. `terminal.open_session` refuses with `ANDROID_NOTE` if asked.
- `Termux.kt`, `EngineProvider.kt` and `SecretKey.kt` are the family's shared copies: change only the package line, never their bodies. Fixes go to the shared folder first.
- Files from other apps arrive as `content:` only, copied with a 512 MB cap (`Files.bringIn`).

## Providers (C2)

- `backend/app/services/providers.py`: the presets, normalising, the endpoint per model (`wire`), addresses and headers.
- `backend/app/services/llm.py`: the stored setting in `llm.json` as `providers` and `assistant`, the migration of the single address of earlier versions, the chat, generate and improve calls over chat completions, Anthropic Messages or the Responses API.
- Keys are `provider:[id]` in `backend/app/core/form_secrets.py`, the family's shared key store. Copy it unchanged; never write keys to `llm.json`, logs or child environments.
- The window: Preferences, Plugins, Prompts (`frontend/src/ui/app-dialogs.ts`) and the dock's Assistant tab (`frontend/src/ui/dock-tabs.ts`).

## Agent dock (C3)

- Programs: `backend/app/services/agent_programs.py` (`PROGRAMS`, `TABS`, `OWN_FOLDER`), registered in the shared finder at run time from `claude_code.py` (`agent_lookup.register`). Never edit `agent_lookup.py` or `frontend/src/dock/`: both are hash-locked shared modules.
- Grok shows as Grok Build. OpenCode tabs get `formpath_tab` under `mcp.servers` in their own `opencode.json`. Ollama runs the Ollama provider's model.
- `./formpath agents install` also writes OpenCode's `~/.config/opencode/opencode.json`.

## Titlebar and menus (C4)

- `src-tauri/src/titlebar.rs` decides before the window is built: undecorated on Linux and Windows, decorated on macOS and when Linux's Use the Desktop's Titlebar is on. It passes `window.__FORMPATH_TITLEBAR` to the boot script.
- `frontend/src/ui/caption-buttons.ts` draws minimise, maximise and close and the Linux resize edges.
- macOS: the menus only in the global menu bar (`frontend/src/ui/native-menu.ts`), marked `has-native-menus` before the first paint. Never draw a menu bar inside a window on macOS.
- One command list (`frontend/src/ui/commands.ts`) feeds the menus, the shortcuts, the macOS menu bar, the agents' `run_command` and the Assistant.
