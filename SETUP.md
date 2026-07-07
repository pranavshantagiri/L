# L os — Setup & Usage Guide

> **Start here if you want to use the app.** This file is the practical how-to.  
> For what's built vs still TODO, see **[STATUS.md](STATUS.md)**. For the full master checklist (including storage split progress), see **[MASTER_PLAN.md](MASTER_PLAN.md) §11**.

L os is a single static web app (HTML/CSS/JS) with **no build step** for daily web use. Your data stays **on your device** (IndexedDB, with localStorage fallback) unless you turn on optional PocketBase sync.

---

## Fastest path — use it in 30 seconds

1. Open the project folder `L`.
2. **Double-click `index.html`** (or drag it into Chrome / Edge / Firefox).
3. You land on **Today** — start logging habits, tasks, mood, etc.

That's enough for daily use on one computer. Data persists automatically.

**Optional first-time setup (2 minutes):**

- **Settings** → enter your name under profile.
- **Settings** → **Apply 12-week CSE preset** if you want Pranav's default goals/reminders seeded (keeps your logs).
- **Today** → scroll to **Coolest thing today** or customize blocks via **Customize Today layout**.

---

## Which doc to read?

| Goal | Read |
|------|------|
| Run the app (file / localhost / phone / desktop) | **This file (SETUP.md)** |
| Install as app + offline PWA | § Method 2 below |
| Back up or move to another device | § Syncing below |
| Cloud sync between laptop + phone | **[SYNC.md](SYNC.md)** |
| Windows `.exe` installer | **[DESKTOP.md](DESKTOP.md)** |
| **Auto-updater from GitHub** | **[RELEASE.md](RELEASE.md)** |
| Deploy a public URL | **[HOSTING.md](HOSTING.md)** |
| What's done / not done | **[STATUS.md](STATUS.md)** |
| Master TODO + storage tracker | **[MASTER_PLAN.md](MASTER_PLAN.md) §11** |

You do **not** need to read ARCHITECTURE.md or ROADMAP.md just to use the app.

---

## The 3 ways to run it (web)

| # | Method | Effort | Installable (PWA)? | Offline? | Use when… |
|---|--------|--------|--------------------|----------|-----------|
| 1 | **Open the file directly** (`file://`) | None | ❌ No | Partial | Quick start on this PC |
| 2 | **Serve locally** (`localhost`) | 1 command | ✅ Yes | ✅ Full (service worker) | Install to taskbar + reliable offline |
| 3 | **Host on the internet** | ~5 min, free | ✅ Yes | ✅ Full | Same app on phone / anywhere |

All three use the **same code**. Method 2/3 enable PWA install and the service worker.

### Method 1 — Open directly (zero setup)

1. Double-click `index.html`.
2. Use it. All tabs work.

**Limitations of `file://`:** service worker won't register → no PWA install icon. Data still saves in **IndexedDB** (or localStorage fallback).

### Method 2 — Serve locally & install as an app

From inside the `L` folder:

```bash
npx serve
# or: python -m http.server 8000
```

Open `http://localhost:3000` (or `:8000`) in **Chrome or Edge** → **Install L os** from the address bar or browser menu.

### Method 3 — Host on the internet

See **[HOSTING.md](HOSTING.md)** (Netlify, Vercel, Cloudflare Pages, GitHub Pages).  
⚠️ Hosting gives you a **URL**, not automatic **data** sync — each browser keeps its own copy unless you export/import or enable PocketBase sync.

### Method 4 — Desktop app (Windows)

If you already have a built installer: run the `.exe` from `src-tauri/target/release/bundle/`.  
To build yourself: see **[DESKTOP.md](DESKTOP.md)**.

---

## How data is stored (not one giant JSON anymore)

| Piece | Where |
|-------|--------|
| Core app state | IndexedDB `lifeOS.v1` (hot JSON — tasks, finance, settings…) |
| Daily history | IndexedDB `lifeOS.dailyLog` |
| Idea canvas graph | IndexedDB `lifeOS.canvas` |
| Old overflow logs | IndexedDB `lifeOS.cold` |
| Photos / PDFs / recordings | IndexedDB `blobs` store |
| Auto-snapshots (7 days) | IndexedDB `lifeOS.snapshots` |

**Backup format:** Settings → **Export JSON** downloads `l-os-v2` (`hot` + `dailyLog` + `canvas` + `cold`). Sidebar → **Import** restores it.

Settings shows a **storage meter** (Hot · Daily logs · Canvas · Cold · Blobs · Quota).

Full detail: **ARCHITECTURE.md** §6 · tracker in **MASTER_PLAN.md** §11.

---

## How offline works

1. **App code:** when served over `http(s)`, `sw.js` caches the shell. Bump `CACHE = "los-v…"` in `sw.js` when you change code.
2. **Your data:** always local (IndexedDB). No network required to read or write.

---

## Syncing across devices

### A. Manual export / import (works today, private)

- **Settings → Export JSON** → save `l-os-backup-YYYY-MM-DD.json`.
- Other device: sidebar **Import** → pick that file.
- Do this weekly into Obsidian / Dropbox / Drive if you want file history without a server.

### B. PocketBase sync (optional, multi-device)

See **[SYNC.md](SYNC.md)** — self-hosted PocketBase, login in Settings, E2E encryption passphrase, push/pull. Cloud stores one encrypted v2 payload per user.

### C. On-device snapshots (safety net)

L os saves a **daily snapshot** (last 7). **Settings → Restore latest** rolls back a bad day. Not cross-device sync.

---

## Daily usage cheat sheet

| Action | Where |
|--------|--------|
| Morning check-in | **Today** — habits, top 3, day runner |
| Log DSA / fitness / flute | Sidebar sections or Today nudges |
| Coolest thing you saw | **Today** → Coolest thing today · revisit **History → Cool spots** |
| Weekly review | **Reviews** (Sunday nudges on Today) |
| Back up | **Settings → Export JSON** |
| Deep link | `#/today`, `#/fitness`, `#/cse`, etc. |

---

## Updating the app

When you pull new code: hard-refresh (Ctrl+Shift+R) or DevTools → Application → Service Workers → Unregister. If you changed `sw.js`, bump the cache version string.

---

## Quick reference

- **Just use it:** open `index.html`.
- **Install as app / offline:** `npx serve` → open localhost → Install.
- **Phone / anywhere:** deploy per **HOSTING.md** → Add to Home Screen.
- **Back up:** Settings → Export JSON (weekly).
- **Move devices:** Export on one → Import on the other.
- **Auto sync:** **SYNC.md** (PocketBase).
- **What's left to build:** **STATUS.md** + **MASTER_PLAN.md** §11.
