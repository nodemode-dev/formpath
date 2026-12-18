# Android

formpath for Android (since v0.72.0) is the desktop's window and engine in a Kotlin shell. Chaquopy runs `backend/` unchanged inside the app on a free 127.0.0.1 port, and an Android WebView shows `frontend/dist` from it. It installs on Android 14 (API 34) or later, arm64-v8a only, and targets tablets, Samsung DeX and Chromebooks first, then phones. formcompiler builds the APK as an **experimental** extra: a failed Android build does not block a release, and no check in this repository runs the APK on a device or an emulator. The v0.72.0 changelog records that the Android engine was started on a computer; the app itself has not been driven on hardware here.

## Layout

| Path | What lives there |
|---|---|
| `setup/build_android` | Builds the APK into `release-dist` as formpath-VERSION-android-arm64.apk |
| `setup/android_wheels.py` | Builds pydantic-core for Android with Rust and the NDK |
| `setup/notices_android.py` | Notices for what the APK carries |
| `backend/formpath_android.py` | The engine's start inside the app |
| `backend/requirements_android.txt` | The engine's packages for Android (Pillow and cryptography from Chaquopy's repository) |
| `android/app/build.gradle.kts` | minSdk 34, targetSdk and compileSdk 35, arm64-v8a, Chaquopy with Python 3.13 |
| `android/app/src/main/java/ai/nodemode/formpath/MainActivity.kt` | The WebView, the form factor, opening, saving and sharing files, the Termux bridge |
| `android/app/src/main/java/ai/nodemode/formpath/Engine.kt` | Starts Python once per process |
| `android/app/src/main/java/ai/nodemode/formpath/Files.kt` | Files in from `content:` addresses (512 MB cap) and out through the outbox |
| `android/app/src/main/java/ai/nodemode/formpath/SecretKey.kt`, `Termux.kt`, `EngineProvider.kt` | The family's shared key, Termux and engine-provider files |
| `frontend/src/ui/android.ts` | The window's Android side: the bridge calls (save, share, Termux) and the Termux agents dock tab |
| `android/README.md`, `android/HASHOUT_LOG.md` | The shell's notes and decisions |

## Building

```shell
setup/build_android [VERSION]
```

VERSION defaults to the one in `src-tauri/tauri.conf.json`. It needs Java 17, the Android SDK (`ANDROID_SDK_ROOT` or `ANDROID_HOME`), Node 22, Python 3.13 as `python3.13` and Rust with the `aarch64-linux-android` target, and installs NDK 28.2 unless `NDK_HOME` names one. Five steps: the window, the Android wheels, staging the engine and window for Chaquopy, the notices, and Gradle's release build. It signs with the family's release key when `FORMAI_ANDROID_KEYSTORE`, `FORMAI_ANDROID_KEYSTORE_PASSWORD`, `FORMAI_ANDROID_KEY_ALIAS` and `FORMAI_ANDROID_KEY_PASSWORD` are set (the older `FORMPDF_ANDROID_*` names still work), and with Android's debug key otherwise. It is a heavy build: run it under `flock` on a shared machine.

In a release, formcompiler runs `setup/build_android "$FORMCOMPILER_VERSION"` as its experimental `android` extra.

## How it works

1. The engine hands its window key to the app, which gives it only to pages from the engine's own address through a document-start script limited to that origin, as the desktop shell does.
2. Before the first script runs, the app sets `window.__FORM_PLATFORM__ = {os: "android", form}`, where form is desktop (1024 dp and a mouse), tablet (600 dp) or phone, and fires `form-platform` when it changes.
3. **Saving.** `frontend/src/ui/android.ts` writes the file to the engine's outbox, then calls the bridge's `save`, which opens Android's save sheet with ACTION_CREATE_DOCUMENT; every export and Download Project goes this way. `share` opens Send instead (File, Send a Copy...).
4. **Keys.** Provider keys are sealed in the app's private storage with a data key that an Android Keystore key wraps. A key that cannot be unwrapped stops the engine's start with a message; nothing is replaced.
5. Other Form apps signed with the same key find the running engine through `EngineProvider` (authority `ai.nodemode.formpath.engine`).

## What works and what does not

| Area | On Android |
|---|---|
| Every tool, panel and export the window has | The same code as the desktop; not driven on a device |
| Opening `.fpth`, SVG, EPS, AI, DXF from other apps | Yes, `content:` addresses only |
| Saving and exporting | Android's save sheet (ACTION_CREATE_DOCUMENT), or Send |
| Assistant and providers | Yes |
| Agents | Termux agents: Claude Code, Codex, OpenCode and Grok Build installed in Termux; Ollama by its address |
| Terminals, Install for agent programs, Cursor, Antigravity, the stdio MCP bridge | No; the commands are not offered, and the engine answers with one sentence if asked |

## Gotchas

- Chaquopy's build Python must match the app's (3.13).
- An old Android System WebView that cannot run start-of-document scripts gets a message asking to update it.
- A debug-signed build cannot share an engine with release-signed Form apps.

Related: [[Architecture]] · [[Desktop]] · [[Releasing]] · [[Manual-Desktop-and-Android]]
