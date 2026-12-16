# android HASHOUT_LOG

Living log for the Android shell, _v0.72.0. The Kotlin carries no comments; the reasons live here, anchored by file and symbol.

## Org navi map

```
settings.gradle.kts, build.gradle.kts   one app module; AGP 8.13.2, Kotlin 2.2.21, Chaquopy 17.2.0, Gradle 8.14.3
app/build.gradle.kts                    version from src-tauri/tauri.conf.json or -PformpathVersion, arm64-v8a, minSdk 34, signing, chaquopy block
app/src/main/AndroidManifest.xml        one activity, VIEW and SEND for formpath's file types (content: only), FileProvider, EngineProvider, Termux permission
app/src/main/java/ai/nodemode/formpath/ FormpathApp, Engine, MainActivity, Files; Termux, EngineProvider, SecretKey are the family's shared copies
staged/                                 written by setup/build_android, never committed: python sources, wheels, venv, site
```

## 1. FormPDF's shell with formpath's names · _v0.72.0, logged 2026-12-15 (the whole folder)

kind: feat · logged: v0.72.0 · 2026-12-15 (EST)

The sprint's contract C5 says every Python app copies FormPDF's Kotlin and Chaquopy shell and changes only names, the engine entry and file types. formpath's engine needs no program of its own, so jniLibs stays empty and `useLegacyPackaging` stays off; `extractNativeLibs` is not needed. Printing is left out: formpath's print goes through its own PDF, which Send a Copy hands to any app.

## 2. The data key before Python · _v0.72.0 (Engine.whenReady, MainActivity.onCreate)

`FormSecretKey.load` runs on the engine thread before Python starts and its bytes go to `formpath_android.start`, which calls `form_secrets.configure` with them and nothing else; the Kotlin copy is zeroed in `finally`. A `SecretKeyError` stops the start and its message is shown alone, unwrapped, as SECRETS.md asks. Nothing catches it to make a new key.

## 3. Files in · _v0.72.0 (MainActivity.take, Files.bringIn)

Only `content:` addresses are taken (the manifest's VIEW filter lists no `file` scheme and `bringIn` refuses any other scheme). The size the provider reports is checked first and the copy stops past 512 MB, the engine's own read limit, deleting the part written. The name gets its extension from the display name when it is one of formpath's, or from the MIME type, so the window's opener picks the right reader. Paths reach the window through `__formpathOpen`, queued until the first page has loaded.

## 4. Engine discovery and Termux · _v0.72.0 (EngineProvider, Termux, Engine)

`EngineProvider.publish` runs when the engine answers and `clear()` when it fails to start and when its thread ends, per the shared CHANGES.md; the provider has no permission element. The Termux bridge methods only run while the WebView is on the engine's origin, like the file methods.
