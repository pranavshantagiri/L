# L — Desktop installer & GitHub auto-updater

This is the **full path** from “I have the source” to “users install a `.exe` and get one-click updates from GitHub Releases.”

The app already ships `tauri-plugin-updater` and a **Check for updates** button in Settings. What’s missing is **signing keys**, **updater config**, and a **GitHub Release workflow** — follow the steps below once.

---

## Overview

```mermaid
flowchart LR
  A[Tag v0.1.1] --> B[GitHub Actions]
  B --> C[Build .exe + updater .zip/.sig]
  C --> D[GitHub Release + latest.json]
  D --> E[Installed app checks endpoint]
  E --> F[Download, verify signature, install, restart]
```

| Piece | Where |
|-------|--------|
| Installer | `L_*_x64-setup.exe` on GitHub Releases |
| Update manifest | `latest.json` on the same release |
| Signed bundle | `.nsis.zip` + `.sig` (built when `createUpdaterArtifacts: true`) |
| Public verify key | `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` |
| Private sign key | GitHub repo secret `TAURI_SIGNING_PRIVATE_KEY` (never commit) |

---

## Prerequisites

1. **GitHub repo** for this project (push your `L` folder).
2. **Rust + Node** on your PC (see **DESKTOP.md**).
3. Windows build machine or use **GitHub Actions** (recommended — builds in the cloud).

---

## Step 1 — Generate update signing keys (once)

From the project root:

```bash
npm install
npx tauri signer generate -w src-tauri/.tauri/l-updater.key
```

- You’ll set a **password** — remember it.
- This creates:
  - **Private key:** `src-tauri/.tauri/l-updater.key` → **never commit**
  - **Public key:** printed in the terminal (starts with `dW50cnVzdGVk...` or similar)

Copy the **public key** string for Step 2.

---

## Step 2 — Configure `tauri.conf.json`

Edit `src-tauri/tauri.conf.json`:

1. Set your GitHub repo in the endpoint (replace `YOUR_USER` / `YOUR_REPO`):

```json
"plugins": {
  "updater": {
    "active": true,
    "dialog": true,
    "pubkey": "PASTE_PUBLIC_KEY_FROM_STEP_1",
    "endpoints": [
      "https://github.com/YOUR_USER/YOUR_REPO/releases/latest/download/latest.json"
    ]
  }
},
"bundle": {
  "createUpdaterArtifacts": true
}
```

2. Bump `"version"` when you publish (must match git tag, e.g. `0.1.1` ↔ tag `v0.1.1`).

3. Ensure `src-tauri/.tauri/` is gitignored (already listed in `.gitignore`).

---

## Step 3 — GitHub secrets

In the repo: **Settings → Secrets and variables → Actions → New repository secret**

| Secret | Value |
|--------|--------|
| `TAURI_SIGNING_PRIVATE_KEY` | Entire contents of `l-updater.key` file |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Password from Step 1 |

Optional: use `tauri signer generate` output’s `-` inline key format if you prefer env-only storage.

---

## Step 4 — Publish a release (automated)

The workflow **`.github/workflows/release.yml`** runs when you push a version tag:

```bash
# bump version in package.json + src-tauri/tauri.conf.json + src-tauri/Cargo.toml first
git add .
git commit -m "Release v0.1.1"
git tag v0.1.1
git push origin main
git push origin v0.1.1
```

GitHub Actions will:

1. Run tests
2. Build the Windows installer + updater artifacts
3. Create a **draft** GitHub Release with:
   - `L_*_x64-setup.exe` (installer)
   - `latest.json` (update manifest)
   - `.nsis.zip` + signature files

Review the draft on GitHub → **Publish release**.

---

## Step 5 — Install on your PC

Download **`L_*_x64-setup.exe`** from the release page and install.

Or build locally once:

```bash
npm run build
```

Installer output: `src-tauri/target-build/release/bundle/nsis/`

---

## Step 6 — How updates work for users

1. You ship `v0.1.2` the same way (bump version → tag → push).
2. Installed app: **Settings → Check for updates** (or restart — optional startup check can be added later).
3. App fetches `latest.json`, verifies **minisign** signature, downloads the zip, installs, **restarts**.
4. User data stays in IndexedDB under `%APPDATA%` — updates replace the app binary only.

---

## Local test before tagging

```bash
# Build with updater artifacts
npm run build

# Confirm these exist:
# src-tauri/target-build/release/bundle/nsis/*.exe
# src-tauri/target-build/release/bundle/nsis/*.nsis.zip
# src-tauri/target-build/release/bundle/nsis/*.nsis.zip.sig
```

Point a test install at a **draft** release URL only after `latest.json` is uploaded.

---

## Version checklist (every release)

- [ ] Bump `version` in `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`
- [ ] Bump service worker cache in `sw.js` if web/PWA users matter (`los-v…`)
- [ ] `node tools/copy-www.js` (happens automatically in `npm run build`)
- [ ] Changelog note in release body
- [ ] Tag `vX.Y.Z` and push
- [ ] Publish draft release on GitHub

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| “Updater not configured” | `active: true`, non-empty `pubkey` and `endpoints` |
| “Update check skipped: … signature” | Public key in app doesn’t match private key used to sign release |
| No `latest.json` on release | Ensure `createUpdaterArtifacts: true` and signing secrets set in CI |
| CI build fails on Rust | See DESKTOP.md — MSVC + Rust toolchain |
| User on old install without updater | They must install once from `.exe`; updates work after that |

---

## What this does **not** update

- **PWA / browser users** — refresh or reinstall PWA; SW cache bump in `sw.js`
- **Android** — separate Capacitor release track (**ANDROID.md**)
- **User data** — never overwritten by app updates (local IndexedDB)

---

## Related docs

- **DESKTOP.md** — dev mode, local build, tray, reminders
- **MASTER_PLAN.md** §11 — P0 updater item (mark done after first published release)
