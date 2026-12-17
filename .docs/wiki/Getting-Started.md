# Getting Started

## Download the app

Most people should install the app. Every build is compiled and released by formcompiler; this repository holds the source.

| Platform | Get it |
|---|---|
| macOS | https://formai.tools/get/formpath/macos |
| Windows | https://formai.tools/get/formpath/windows |
| Linux | https://formai.tools/get/formpath/linux (AppImage, `.deb` or `.rpm`) |
| Android | The formpath-X.Y.Z-android-arm64.apk on the release, when formcompiler's experimental Android extra built one: Android 14 or later, arm64 only. Allow installs from your browser or file manager, then open the APK. Not tested on a device by this repository's checks; see [[Android]]. |

Every release is listed at https://github.com/nodemode-dev/formcompiler/releases?q=formpath-v (look for `formpath-vX.Y.Z`).

## Run it from source

Requirements: Node 20.19 or newer (22 recommended), Python 3.12 or newer, git. The desktop build also needs Rust stable and the Tauri 2 system packages for your OS.

## macOS and Linux

```bash
git clone git@github.com:nodemode-dev/formpath.git
cd formpath
./formpath install
./formpath boot
```

## Windows

```bat
git clone git@github.com:nodemode-dev/formpath.git
cd formpath
formpath.bat install
formpath.bat boot
```

Open http://localhost:5230. The engine listens on http://127.0.0.1:8230; `./formpath serve` serves the built app from the engine alone.

## Commands

`./formpath help` lists them: `boot`, `install`, `install-desktop`, `backend`, `frontend`, `build`, `serve`, `freeze`, `desktop dev|build`, `doctor`, `check`, `counts`, `mcp`, `cli`, `claude`, `agents install|sync`, `clean`.

| Command | What it does |
|---|---|
| `./formpath install` | Installs the engine service and the frontend |
| `./formpath boot` | The engine and the web UI together (UI on 5230, engine on 8230) |
| `./formpath backend`, `./formpath frontend` | One of the two alone |
| `./formpath build`, `./formpath serve` | Builds the frontend; serves it from the engine alone |
| `./formpath install-desktop`, `./formpath desktop dev`, `./formpath desktop build` | The desktop window; `./build_app` builds and installs it |
| `./formpath freeze` | Freezes the engine with PyInstaller for the desktop app |
| `./formpath check` | Type check, build, engine self-check, harness sync and icon rules |
| `./formpath counts --check` | The README's line counts |
| `./formpath mcp`, `./formpath cli`, `./formpath claude` | MCP over stdio, the command catalogue from a terminal, Claude Code with formpath's tools |
| `./formpath agents install`, `./formpath agents sync` | Client entries for your user account; the skill mirror and manifest |
| `./formpath doctor` | Checks Node, Python, Rust, the installs and the ports |
| `./formpath clean` | Removes build output |
| `setup/build_android` | The Android APK (Linux or macOS); see [[Android]] |

On Windows each is `formpath.bat <command>`. Linux needs the Tauri 2 system packages (WebKitGTK 4.1 and its friends) for the desktop window only; the web UI needs none.

The engine reads a .env file in `backend/` when one exists (never committed; `backend/.env.example` is the template): `FORMPATH_HOST`, `FORMPATH_PORT`, `FORMPATH_DATA_DIR`, `FORMPATH_CORS_ORIGINS`, `FORMPATH_DIST` and `FORMPATH_TARGET`.
