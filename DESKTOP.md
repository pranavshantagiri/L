# L — Desktop app (Tauri)

Native **Windows** installer built from the same HTML/JS/CSS — no React rewrite.

## Prerequisites

1. **Node.js** 18+
2. **Rust** — `winget install Rustlang.Rustup` or https://rustup.rs/
3. **Visual Studio Build Tools** — C++ workload (MSVC linker). Usually installed with Rust on Windows.

If `npm run build` says **cargo not found** but Rust is installed, either:
- **Reopen the terminal** after installing Rust, or
- Add `%USERPROFILE%\.cargo\bin` to your system PATH (Settings → Environment variables)

The npm scripts use `tools/tauri-run.js` which auto-adds `~/.cargo/bin` on Windows.

## Setup (once)

```bash
cd L
npm install
```

## Run in dev

```bash
npm run dev
```

Opens the Tauri window with hot reload (static server on port 1420).

## Build installer

```bash
npm run build
```

Outputs (build dir: `src-tauri/target-build/`):

- `src-tauri/target-build/release/bundle/nsis/L_0.1.0_x64-setup.exe` — NSIS installer
- `src-tauri/target-build/release/bundle/msi/L_0.1.0_x64_en-US.msi` — MSI installer
- `src-tauri/target-build/release/l-lifeos.exe` — portable binary

### Installer + GitHub auto-updater

**Full guide:** **[RELEASE.md](RELEASE.md)** — signing keys, `tauri.conf.json`, GitHub Actions, tagging `v0.1.1`, publishing releases.

Summary: generate signer key → paste public key + repo URL in `tauri.conf.json` → add GitHub secrets → push tag → users install `.exe` → **Settings → Check for updates** installs from Releases.

If an old build left a **zombie** process locking `target/release/l-lifeos.exe`, ignore it — new builds use `target-build/`. Reboot once to clear the stale lock.

If Cargo fails with SSL revocation errors on Windows:

```powershell
$env:CARGO_HTTP_CHECK_REVOKE = "false"
npm run build
```

## Shipped desktop features

- **System tray** — always visible while L runs. **Right-click** for menu: Show L · Quick capture · Live widget · **Quit L**. Left-click opens the main window.
- **Close (X) quits completely** — no invisible background process; reminder thread and shortcuts stop on exit.
- **Live widget** — closing the mini window hides it only; use tray **Quit L** to exit the app.
- Global shortcut **Ctrl+Shift+L** → quick capture event
- Native notifications via `show_native_notification`
- **Background reminders** — Rust scheduler thread reads `reminder_snapshot.json` (synced from JS on every save); fires at scheduled times while the app process runs
- **Launch at login** — Settings → Start with Windows (`tauri-plugin-autostart`)
- **Check for updates** — Settings → downloads signed update from GitHub Releases and restarts (configure per **RELEASE.md**)
- Filesystem backup — pick a folder in Settings; writes **`l-os-live.json`** on each save (same file as browser shared-folder sync) + monthly `backups/l-os-backup-YYYY-MM.json`
- Web assets copied to `www/` before build (`tools/copy-www.js`)

## Shared folder sync (desktop)

The desktop app uses the same **`l-os-live.json`** live file as browser sync:

1. **Settings → Set backup folder** (or **Choose shared folder**)
2. Pick a folder — e.g. `Documents\L-sync` or a Google Drive synced folder
3. If you also use **two browsers** on localhost, point them at the **same folder** — all three stay in sync

No `npx serve` needed in the desktop app. Background pull runs on tab focus; use **Today → Sync** to force-pull.

See **[SYNC.md](SYNC.md)** for full sync options.

## Run without building

If you already have a build:

```
src-tauri\target-build\release\l-lifeos.exe
```

Double-click to launch — no browser, no `npx serve`.

## Rust modules

| File | Role |
|------|------|
| `src-tauri/src/lib.rs` | Commands: backup, tray, widget, autostart, updater, `sync_reminder_snapshot` |
| `src-tauri/src/reminder_scheduler.rs` | 30s tick loop, native notifications, dedupe by date+id+time |

## JS bridge

| File | Role |
|------|------|
| `js/desktop.js` | Tauri invoke wrapper (no-op in browser) |
| `js/reminder-bridge.js` | Builds snapshot from reminders + Today rituals |
| `js/blob-store.js` | IndexedDB blob vault for progress photos |

## Android (Capacitor)

Same web assets, wrapped for APK. See **ANDROID.md**.
