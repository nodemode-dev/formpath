# Releasing

formpath's own repository builds no release; its GitHub Actions only run the checks. Desktop releases are built by formcompiler (nodemode-dev/formcompiler), the release pipeline for every form app: macOS (Apple silicon and Intel), Linux (AppImage, deb, rpm) and Windows (MSI, NSIS), plus the experimental Android APK. formcompiler collects the bundles into a draft release named `formpath-vX.Y.Z` on its own release page. Publishing the draft there makes it the one the updater feed (latest.json under formpath-updates on formcompiler) points at, once the updater key is set (below). formcompiler also holds the Android release key (`FORMAI_ANDROID_*`).

## One-time setup: signing secrets in formcompiler

These secrets are set in formcompiler's repository, never in formpath's. Builds work without them (unsigned, no updater artifacts); each group switches on its feature when present.

| Secret | What it is |
| --- | --- |
| `APPLE_CERTIFICATE` | Developer ID Application certificate exported as `.p12`, base64-encoded |
| `APPLE_CERTIFICATE_PASSWORD` | The password chosen when exporting the `.p12` |
| `APPLE_SIGNING_IDENTITY` | For example `Developer ID Application: Your Name (TEAMID)` |
| `APPLE_ID` | The Apple ID email used for notarization |
| `APPLE_PASSWORD` | An app-specific password for that Apple ID |
| `APPLE_TEAM_ID` | The ten-character team ID |
| `TAURI_SIGNING_PRIVATE_KEY` | The updater private key |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Its password, if set |

## The updater key pair

Generate it on your own machine and keep the private key out of the repository:

```bash
cd frontend && npx tauri signer generate -w ~/.tauri/formpath.key
```

Put the private key in formcompiler's `TAURI_SIGNING_PRIVATE_KEY` secret and the printed public key in `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`. Until the public key is there, the app skips update checks.

## Cutting a release

1. **The work.** Work branches land on `main` through pull requests merged with a merge commit, never squashed. The build bundles the formvector that `frontend/formvector.json` pins; `python3 setup/formvector_update.py` prints whether formai-binaries has a newer one, and [[Formvector]] says how to move the pin.
2. **The release commit.** The last commit of a series is `chore(release): X.Y.Z`. The v0.73.0 release commit (`git show --stat aa58917`) changed these, and every release changes the same set:

   | File | What changes |
   | --- | --- |
   | `src-tauri/tauri.conf.json` | `version` (formcompiler and `setup/build_android` read it here) |
   | `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` | The shell crate's version |
   | `frontend/package.json`, `frontend/package-lock.json` | `version` |
   | `frontend/src/version.ts` | `VERSION` |
   | `backend/app/__init__.py` | The engine's version |
   | `README.md` | The version badge and the `Status: Live - vX.Y.Z` badge |
   | `CHANGELOG.md` | The release's section, `## X.Y.Z · YYYY-MM-DD` (US Eastern), with Added, Improved, Changed, Fixed and Security as needed, written for the person using the app |

3. **The pull request.** The owner's `fpush` (or `formpr`) signs the commits, pushes, opens the pull request and merges it when CI passes.
4. **The build.** The owner runs `formai-build`. It offers formpath when the version on `main` is new and, once confirmed, creates or moves `compile_vX.Y.Z` to main's head and starts formcompiler. Nobody pushes a `compile_v*` branch by hand. CI runs on `compile_v*` pushes and is never cancelled there.
5. **The gate.** formcompiler checks the branch name against the version in `src-tauri/tauri.conf.json` and waits for `ci.yml` to pass on that exact commit.
6. **The builds.** macOS arm64 and x64, Linux x64 and Windows x64, plus the experimental `android` extra, `setup/build_android "$FORMCOMPILER_VERSION"` (see [[Android]]). A failed experimental extra does not block the release.
7. **Publish.** Check the draft release `formpath-vX.Y.Z` on formcompiler's release page, then publish it there; formcompiler tags the built commit `vX.Y.Z`.
