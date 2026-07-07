# L os — Setup & Usage Guide

> **Start here if you want to use the app.** This file is the practical how-to.  
> For sync between browsers, see **[SYNC.md](SYNC.md)**.  
> For what's built vs still TODO, see **[STATUS.md](STATUS.md)**.

L os is a single static web app (HTML/CSS/JS) with **no build step** for daily web use. Your data stays **on your device** (IndexedDB) unless you enable sync.

---

## Fastest path — use it in 30 seconds

1. Open the project folder `L`.
2. **Double-click `index.html`** (or drag it into Chrome / Edge / Firefox).
3. You land on **Today** — start logging habits, tasks, mood, etc.

That's enough for daily use on **one browser**. Data persists automatically.

**Optional first-time setup (2 minutes):**

- **Settings** → enter your name under profile.
- **Settings** → **Apply 12-week CSE preset** if you want the default goals/reminders seeded (keeps your logs).
- **Today** → **Customize Today layout**.

---

## Which doc to read?

| Goal | Read |
|------|------|
| Run the app (file / localhost / phone / desktop) | **This file (SETUP.md)** |
| **Sync Chrome + Edge on same PC** | **[SYNC.md §1](SYNC.md#1-shared-folder--sync-two-browsers-recommended)** |
| Install as app + offline PWA | § Method 2 below |
| Back up or move to another device | **[SYNC.md](SYNC.md)** |
| Windows `.exe` (no browser tab) | **[DESKTOP.md](DESKTOP.md)** |
| **Auto-updater from GitHub** | **[RELEASE.md](RELEASE.md)** |
| Deploy a public URL | **[HOSTING.md](HOSTING.md)** |
| What's done / not done | **[STATUS.md](STATUS.md)** |

You do **not** need to read ARCHITECTURE.md or ROADMAP.md just to use the app.

---

## The 4 ways to run it

| # | Method | Effort | Installable (PWA)? | Sync two browsers? | Use when… |
|---|--------|--------|--------------------|--------------------|-----------|
| 1 | **Open `index.html`** (`file://`) | None | ❌ | ❌ | Solo use, one browser |
| 2 | **`npx serve` → localhost** | 1 command | ✅ | ✅ shared folder | Chrome + Edge, PWA install |
| 3 | **Tauri desktop `.exe`** | `npm run build` once | N/A | Via backup folder | Native app, tray, reminders |
| 4 | **Host on the internet** | ~5 min | ✅ | ❌ (per device) | Phone URL — see HOSTING.md |

### Method 1 — Open directly (zero setup)

1. Double-click `index.html`.
2. Use it. All tabs work.

**Limitations:** no PWA install; **no shared-folder sync** between browsers (use Method 2 for that).

### Method 2 — Localhost + optional browser sync

```bash
cd L
npx serve .
# or: python -m http.server 8000
```

Open `http://localhost:3000` in Chrome/Edge.

**Install as PWA:** address bar → **Install L os**.

**Sync two browsers:** **[SYNC.md §1](SYNC.md#1-shared-folder--sync-two-browsers-recommended)** — Settings → Choose shared folder (same folder in both) → **Today → Sync**.

### Method 3 — Desktop app (Windows)

**Already built?** Run:
`src-tauri\target-build\release\l-lifeos.exe`

**Build yourself:**
```bash
npm install
npm run build
```
Installer: `src-tauri\target-build\release\bundle\nsis\L_0.1.0_x64-setup.exe`

**Dev mode:** `npm run dev`

See **[DESKTOP.md](DESKTOP.md)** — tray, Ctrl+Shift+L, backup folder, native reminders.

### Method 4 — Host on the internet

See **[HOSTING.md](HOSTING.md)**. Gives you a URL, not automatic data sync across devices.

---

## How data is stored

| Piece | Where |
|-------|--------|
| Core app state | IndexedDB `lifeOS.v1` (hot JSON — tasks, finance, settings…) |
| Daily history | IndexedDB `lifeOS.dailyLog` |
| Idea canvas graph | IndexedDB `lifeOS.canvas` |
| Old overflow logs | IndexedDB `lifeOS.cold` |
| Photos / PDFs / recordings | IndexedDB `blobs` store |
| Auto-snapshots (7 days) | IndexedDB `lifeOS.snapshots` |
| **Shared sync file** | `l-os-live.json` in folder you pick (browser or desktop) |

**Backup format:** Settings → **Export JSON** downloads `l-os-v2` (`hot` + `dailyLog` + `canvas` + `cold`).

Settings shows a **storage meter** (Hot · Daily logs · Canvas · Cold · Blobs · Quota).

---

## Syncing across devices

| Method | Guide |
|--------|--------|
| **Shared folder** (two browsers, same PC) | **[SYNC.md §1](SYNC.md#1-shared-folder--sync-two-browsers-recommended)** |
| **Export / Import JSON** | **[SYNC.md §2](SYNC.md#2-manual-export--import)** |
| **Tauri backup folder** | **[DESKTOP.md](DESKTOP.md)** |
| **PocketBase cloud** | **[SYNC.md §3](SYNC.md#3-pocketbase-cloud-sync)** |
| **Google Sheets** (optional) | **[SYNC.md §4](SYNC.md#4-google-sheets-sync-optional)** |

---

## Daily usage cheat sheet

| Action | Where |
|--------|--------|
| Morning check-in | **Today** — habits, top 3, day runner |
| **Sync other browser** | **Today → Sync** |
| Log DSA / fitness / flute | Sidebar sections or Today nudges |
| Weekly review | **Reviews** (Sunday nudges on Today) |
| Back up | **Settings → Export JSON** |
| Deep link | `#/today`, `#/fitness`, `#/cse`, etc. |

---

## Updating the app

When you pull new code: hard-refresh (Ctrl+Shift+R) or DevTools → Application → Service Workers → Unregister. If you changed `sw.js`, bump the cache version string.

Desktop: **Settings → Check for updates** (after RELEASE.md setup) or rebuild with `npm run build`.

---

## Quick reference

- **Just use it (one browser):** open `index.html`.
- **Two browsers, same data:** `npx serve` → localhost → shared folder — **SYNC.md**.
- **Desktop app:** `npm run dev` or run `.exe` — **DESKTOP.md**.
- **Install as PWA:** `npx serve` → Install from address bar.
- **Phone / anywhere:** **HOSTING.md** → Add to Home Screen.
- **Back up:** Settings → Export JSON (weekly).
