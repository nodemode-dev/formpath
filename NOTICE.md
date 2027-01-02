# Third-party notices

formpath is licensed under the Apache License 2.0 (see `LICENSE`). It includes or depends on the following works. This file is the list, with the reason each one is there; `THIRD-PARTY-NOTICES.txt` holds the full licence text of everything the app ships (the Python packages frozen into the engine, the production npm packages built into the window, every Rust crate in the desktop shell and the third-party works kept in this repository). `setup/notices.py` writes it and `python3 setup/notices.py --check` fails in CI when something that ships has no notice there.

## Included in this repository

| Work | License | Where |
| --- | --- | --- |
| formvis (nodemode-ai), the shell, styles, harness, scripts, engine service and desktop shell this project starts from | Apache-2.0, same owner | throughout, renamed and adapted |
| NodeMode stylized design system: tokens, theme profiles, theme boot, dom-stable helpers, icon subset | MIT | `frontend/src/styles/tokens.css`, `frontend/src/ui/themes.ts`, `frontend/src/ui/dom.ts`, `frontend/src/ui/icons.ts`, `frontend/index.html` |
| `paintbrush` and `hand` icons from Remix Icon | Apache-2.0 | `frontend/src/ui/icons.ts` |
| Quick Selection, Paint Bucket, Dodge, Burn and Sponge icons from Phosphor Icons, Copyright (c) 2023 Phosphor Icons | MIT | `frontend/src/ui/icons.ts` |
| `link`, `unlink`, `pilcrow`, `moveSel`, `maximize` and `smartObject` icons from Lucide (its `link`, `pilcrow`, `move`, `maximize-2` and `square-square`; `unlink` is `link` with a slash added), Copyright (c) Lucide Contributors 2022, portions Copyright (c) Cole Bemis 2013-2022 as part of Feather (MIT) | ISC, text below | `frontend/src/ui/icons.ts` |
| Tauri sidecar shell template (tauri-compiler-skill) | MIT | `src-tauri/src/main.rs` |

The vector tool and panel icons in formvector's `ui/icons-vector.ts` (formpath's own, moved into the shared library), the app icon (`assets/formpath_icon.svg`) and the brand mark are drawn for this project, as are the `swatchAdd`, `dice` and `target` icons in `frontend/src/ui/icons.ts`. The three demos (`frontend/src/demos/`) and their Home card pictures (`frontend/src/ui/home-demos.ts`) are own work: every name, place and figure is invented, the artwork is built by formpath's own tools when a demo opens, no picture or other media file ships, and the type is the bundled Inter. The browser demo pages (`demo/`, `demos/icons/`, `demos/pattern/`) are the app bundled with the same builders; their scripts and font files carry only the works listed in this file (Inter and JetBrains Mono, paper.js, opentype.js, xterm.js), and each folder's `CREDITS.md` says so.

## Distributed with the app

| Package | License | Notes |
| --- | --- | --- |
| Inter, JetBrains Mono (via @fontsource) | SIL OFL 1.1 fonts, MIT packaging | bundled font files (latin, latin-ext, Greek, Cyrillic and Vietnamese subsets), also used for Create Outlines and as the fallback for characters a PDF's font lacks |
| paper.js 0.12.18 | MIT | the curve kernel behind Pathfinder, offset and simplify |
| formvector 0.10.0 (nodemode-ai, from formai-binaries) | Apache-2.0, same owner | the vector engine, tools, tool icons, the vector UI kit (rail, option bars, Stage, panels, dialogs) and their strings formpath shares with the other form apps; `setup/formvector.py` fetches the release archive, checks its sha256 against `frontend/formvector.json` and unpacks it into `frontend/vendor/formvector`, which is built into the window. The works it carries are in its own `THIRD-PARTY-NOTICES` |
| formlink 0.1.0 (nodemode-ai, from formai-binaries) | Apache-2.0, same owner | how the Form apps on one computer see each other and hand work over; `setup/formlink.py` fetches the release archive, checks its sha256 against `backend/formlink.json` and unpacks it into `backend/vendor/formlink`, which the engine imports. `backend/app/services/vectorimport.py` is vectorimport's client, from the same repository, copied unchanged; the vectorimport program itself (it reads `.cdr` and `.cmx` with libcdr, MPL-2.0) is not shipped with formpath and is started as a separate program when it is installed |
| opentype.js 2.0.0 | MIT | glyph outlines for type rendering, Create Outlines and PDF type |
| Adobe mapping resources for PDF (pdf2unicode: Adobe-Japan1-UCS2, Adobe-GB1-UCS2, Adobe-CNS1-UCS2, Adobe-Korea1-UCS2, Adobe-KR-UCS2; adobe-type-tools/mapping-resources-pdf at 2dd5e53) | BSD-3-Clause (the notice is at the head of each file) | five unchanged text files in `frontend/src/io/cmaps/` that give the characters of Chinese, Japanese and Korean type in a PDF that names a standard character collection and has no Unicode table of its own; each is loaded only when such a PDF is opened |
| harfbuzzjs 1.6.4 (HarfBuzz compiled to WebAssembly) | MIT (HarfBuzz itself: Old MIT) | shaping of Arabic, Hebrew, Indic, Thai and other scripts that join, reorder or stack; its `harfbuzz.wasm` is bundled and loaded only when a document has such text |
| bidi-js 1.1.0 (Jason Johnston) | MIT | the Unicode Bidirectional Algorithm (Unicode 13 data) for right-to-left and mixed-direction type; loaded with harfbuzzjs. Its declared dependency require-from-string 2.0.2 (MIT) is installed but not bundled |
| @tauri-apps/api | Apache-2.0 or MIT | native menus on macOS |
| tauri, tauri-plugin-shell, tauri-plugin-dialog, tauri-plugin-updater, regex, serde_json, serde | Apache-2.0 or MIT | desktop shell |
| tauri-plugin-single-instance 2.5.5, with zbus 5.19.0 on Linux | Apache-2.0 or MIT (zbus: MIT) | on Windows and Linux, a second launch hands the files it was given to the running window and ends |
| fastapi, uvicorn, python-multipart, httpx | MIT, BSD-3-Clause, Apache-2.0, BSD-3-Clause | engine |
| Pillow 12.3.0, with LittleCMS 2 | MIT-CMU (HPND); LittleCMS is MIT | ICC profile reading and the colour lookup tables for Color Settings and Proof Colors |
| keyring, with jaraco.classes, jaraco.context, jaraco.functools, more-itertools, jeepney and SecretStorage | MIT (SecretStorage: BSD-3-Clause) | API keys in the system's password store |
| cryptography 50.0.2 (42.0.8 from Chaquopy's repository on Android) | Apache-2.0 OR BSD-3-Clause (its wheel bundles OpenSSL 3, Apache-2.0) | AES-GCM sealing of provider keys where no keychain answers |
| Android app: Chaquopy 17.2.0 with its CPython 3.13 build and the OpenSSL, SQLite, bzip2 and xz it links; AndroidX AppCompat, Activity and WebKit; the Kotlin standard library; wsproto and h11 | MIT (Chaquopy); PSF-2.0 (CPython); Apache-2.0 (OpenSSL, AndroidX, Kotlin); blessing (SQLite); bzip2-1.0.6; 0BSD and public domain (xz); MIT (wsproto, h11) | the Android app's engine and shell; the APK's own THIRD-PARTY-NOTICES.txt is written by `setup/notices_android.py` |
| fonttools 4.67.0 | MIT | font subsets for live text in PDF export |
| pyspellchecker 0.9.1 (Tyler Barrus) | MIT (code) | spelling in the engine (`backend/app/services/spell.py`) |
| pyspellchecker's word frequency lists (`spellchecker/resources/*.json.gz`, 12 languages), generated from the OpenSubtitles2018 corpus of OPUS (P. Lison and J. Tiedemann, 2016) | licence to confirm: the package is MIT, but neither it nor OPUS states a licence for the corpus-derived lists | frozen with `--collect-data spellchecker` |
| xterm.js 6.0.0 and @xterm/addon-fit 0.11.0 | MIT | the Terminal pane |
| ptyprocess 0.7.0 (macOS and Linux), pywinpty 3.0.5 (Windows) | ISC, MIT | engine terminal sessions |
| Libraries inside the Pillow wheel | libjpeg, libpng, libtiff, libwebp, libavif, OpenJPEG, Little CMS, HarfBuzz, Brotli, zstd, xz, libxcb: permissive (see the wheel's LICENSE); FreeType 2.14.3 used under the FreeType License | Portions of this software are copyright (c) 2026 The FreeType Project (www.freetype.org). All rights reserved. |
| certifi | MPL-2.0 | engine: its `cacert.pem`, frozen unedited (through httpx) |
| Other Python packages frozen into the engine | MIT: annotated-doc, annotated-types, anyio, h11, httptools, pydantic, pydantic-core, pyyaml, typing-inspection, watchfiles; MIT-0: cffi; BSD-3-Clause: click, httpcore, idna, pycparser, python-dotenv, starlette, websockets; MIT OR Apache-2.0: uvloop; Apache-2.0 OR BSD-3-Clause: cryptography (its wheel bundles OpenSSL 3, Apache-2.0); PSF-2.0: typing-extensions and the CPython runtime | read from the installed metadata of `backend/requirements.txt`, 2026-10-23 |

## Desktop shell: crates under other licences

Tauri links these crates unedited (no `[patch]` and no vendored copy):

| Crate | Licence | Why it is there |
| --- | --- | --- |
| cssparser, selectors, dtoa-short, option-ext | MPL-2.0 | Tauri's HTML handling (tauri-utils); used unmodified, source at crates.io |
| ring | Apache-2.0 AND ISC | TLS for the updater (rustls) |
| webpki-root-certs | CDLA-Permissive-2.0 | root certificates for the updater's TLS |
| r-efi | MIT OR Apache-2.0 OR LGPL-2.1-or-later | used under MIT |

The Linux AppImage also carries the build machine's WebKitGTK, GTK and GLib (LGPL-2.1-or-later) as separate shared libraries. The installers carry this file, `LICENSE` and `THIRD-PARTY-NOTICES.txt` (`bundle.resources`); `THIRD-PARTY-NOTICES.txt` is also frozen into the engine, which shows it under About formpath, Third-party notices.

## Build tools, not distributed

Test tools, development only (run by CI, never installed in or shipped with the app): pytest 9.1.1 with iniconfig, packaging, pluggy and pygments (MIT for pytest, iniconfig and pluggy; Apache-2.0 OR BSD-2-Clause for packaging; BSD-2-Clause for pygments), which run `backend/tests` (`backend/requirements-test.txt`); Playwright for Python 1.63.0 (Apache-2.0), which runs `frontend/tests/window` and is installed only in CI; vitest 5.0.5 (MIT) and linkedom 0.18.14 (ISC), which run `frontend/tests`, with their npm dependencies (MIT, ISC, BSD-2-Clause and Apache-2.0 for expect-type), all in `frontend/package.json` devDependencies.

Vite (MIT), TypeScript (Apache-2.0), @tauri-apps/cli (Apache-2.0 or MIT), PyInstaller (GPL-2.0-or-later with the bootloader exception, which permits distributing the frozen engine under this project's license).

## Lucide license

The Lucide icons listed above are used under this license.

```text
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

## Trademarks

Adobe and Illustrator are either registered trademarks or trademarks of Adobe in the United States and/or other countries. formpath is not affiliated with or endorsed by Adobe. The names are used only to describe file compatibility (`.ai`, `.eps`) and, in `docs/PARITY.md`, the capability measurement; formpath's own commands, tools and panels carry their own names; no Adobe asset, preset, icon or file format specification is included.

QR Code is a registered trademark of DENSO WAVE INCORPORATED in Japan and other countries. The name is used only for the kind of code that Object > Barcode draws; the encoder is formpath's own and includes no outside code.
