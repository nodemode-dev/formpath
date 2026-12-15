# formpath for Android

formpath on Android tablets, Samsung DeX, Chromebooks and other large-screen Android devices first, and on phones. It is the same window and the same engine as the desktop app, so every tool the window has works the same way.

## How it works

| Part | What it is |
| --- | --- |
| Engine | `backend/` unchanged, run inside the app by Chaquopy (Python 3.13). `backend/formpath_android.py` starts it on `127.0.0.1` at a free port, in a thread of the app's own process. |
| Window | `frontend/dist`, served by the engine and shown in an Android WebView. |
| Window key | The engine hands its key to the app, which gives it only to pages from the engine's own address (a document-start script limited to that origin), as the desktop shell does. |
| Saved keys | Provider keys are sealed in `files/Formpath/secrets.sealed` with a data key that an Android Keystore key wraps (`SecretKey.kt`, the family's shared copy). If that key cannot be unwrapped the engine does not start and the app shows why; nothing is replaced. |
| Shell | `app/src/main/java/ai/nodemode/formpath/`: `MainActivity` (the WebView, opening, saving and sharing files, the Termux bridge), `Engine` (starts Python once per process), `Files`, and the family's shared `Termux.kt`, `EngineProvider.kt` and `SecretKey.kt`. |
| Packages | `backend/requirements_android.txt`. Pillow and cryptography come from Chaquopy's repository, pydantic-core is built by `setup/android_wheels.py`, the rest are pure Python. |

The engine's data lives in the app's private storage (`files/Formpath`), with the same folders as `~/Formpath` on a computer.

## What Android adds

- Open a `.fpth`, SVG, EPS, AI or DXF file from Files, Drive, a mail attachment or any app, or share one to formpath. Only `content:` addresses are taken, copied into the app with a 512 MB cap.
- File, Save a Copy to This Device and Send a Copy hand the open document back as a `.fpth`; exports go through Android's own save sheet.
- Resizing a DeX or ChromeOS window, rotating a tablet or plugging in a keyboard never reloads the window.
- The window knows its form factor: before its first script runs, the app sets `window.__FORM_PLATFORM__ = {os: "android", form}`, where form is `desktop` (at least 1024 dp wide with a mouse or touchpad), `tablet` (at least 600 dp) or `phone`, and fires `form-platform` when it changes. Tablet gets touch-sized controls and phone one column; every form factor keeps the whole menu row, scrolling sideways when narrow.
- Other Form apps signed with the same key find the running engine through `EngineProvider` (authority `ai.nodemode.formpath.engine`).

## Agents through Termux

Claude Code, Codex, OpenCode and Grok Build run on the device inside [Termux](https://termux.dev). The dock's Termux agents tab checks that Termux is installed, asks for its Run commands permission, asks Termux which of `claude`, `codex`, `opencode` and `grok` it has, and lists only those. Without Termux, the permission or `allow-external-apps=true` in `~/.termux/termux.properties`, it shows the two setup steps instead. Ollama is reached by its address as a provider, on another computer or in Termux. Cursor and Antigravity have no Android build and never appear.

## What stays on the desktop

Terminals and agent programs inside formpath, Install for the agent programs, and the stdio MCP bridge for outside agents need programs Android does not run. Their commands are not offered on Android, and the engine answers with one sentence if asked.

## Build

```bash
setup/build_android 0.72.0
```

It needs Java 17, the Android SDK (`ANDROID_SDK_ROOT`), Node 22, Python 3.13 as `python3.13` and Rust with the `aarch64-linux-android` target; it installs NDK 28.2 unless `NDK_HOME` names one. The result is `release-dist/formpath-<version>-android-arm64.apk`, signed with the family's release key when `FORMAI_ANDROID_KEYSTORE` (a path), `FORMAI_ANDROID_KEYSTORE_PASSWORD`, `FORMAI_ANDROID_KEY_ALIAS` and `FORMAI_ANDROID_KEY_PASSWORD` are set, and with Android's debug key otherwise.

## Requirements

- Android 14 (API 34) or newer, 64-bit Arm (`arm64-v8a`).
- Android System WebView recent enough to run start-of-document scripts. An older one gets a message asking to update it.
