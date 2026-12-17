# Manual: desktop, Android and touch

formpath is one window everywhere: in a browser against the local engine, in the desktop app, and in the Android app. This page says what differs. The developer side is on [[Desktop]] and [[Android]].

## macOS, Windows and Linux

| | macOS | Windows | Linux |
|---|---|---|---|
| Menus | In the menu bar at the top of the screen | In formpath's own title bar | In formpath's own title bar, or View, Use the Desktop's Titlebar |
| Install | `.dmg` | MSI or setup `.exe` | AppImage, `.deb` or `.rpm` |

- The desktop app starts its own engine on a free loopback port and stops it on exit.
- `.fpth` files open in formpath when double-clicked.
- Preferences, the theme and the open session are kept between starts of the desktop app (since v0.73.0).
- In a browser, File, Place keeps a link to the file in Chrome or Edge only.

## Android

formpath for Android runs on Android 14 or later, 64-bit Arm (arm64-v8a), on tablets, Samsung DeX and Chromebooks first, and on phones. It is built by formcompiler as an experimental extra and is not tested on a device by this repository's checks.

- **Layout.** At least 1024 dp wide with a mouse or touchpad: the desktop layout. At least 600 dp: touch-sized controls. Below: one column. Every form factor keeps the whole menu row, which scrolls sideways when narrow. Resizing a DeX or ChromeOS window, rotating a tablet or plugging in a keyboard never reloads the window.
- **Opening files.** Open a `.fpth`, SVG, EPS, AI or DXF file from Files, Drive, a mail attachment or any app, or share one to formpath. Only `content:` addresses are taken, copied into the app with a 512 MB cap.
- **Saving.** Every export and File, **Download Project (.fpth)** go through Android's save sheet (ACTION_CREATE_DOCUMENT): you pick the folder and the name. File, **Send a Copy...** hands the document to another app as a `.fpth`.
- **Assistant.** Works with any provider from Preferences, Plugins; keys are sealed with a key the Android Keystore protects.
- **Agents.** The dock's **Termux agents** tab lists Claude Code, Codex, OpenCode and Grok Build installed in Termux and starts them. Without Termux, its Run commands permission, or `allow-external-apps=true` in Termux's properties, it shows the two setup steps instead. Ollama is reached by its address.
- **Not on Android:** terminals and agent programs inside formpath, Install for agent programs, Cursor and Antigravity, and the stdio MCP bridge for outside agents.
- The Android System WebView must be recent enough to run start-of-document scripts; an older one gets a message asking to update it.

## Touch

On a tablet the rail, menus and panel controls are touch-sized. Two fingers pan and zoom the canvas. The Contextual Task Bar (Window) puts the next steps under the selection, which saves trips to the menus.

Related: [[User-Manual]] · [[Android]] · [[Desktop]]
