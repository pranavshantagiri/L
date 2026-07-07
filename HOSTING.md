# L os — Hosting & Sync Playbook (do-it-later)

Two recommendations, written as step-by-step checklists you can follow whenever you're ready.

1. **[Recommendation 1 — Host it free, now](#recommendation-1--host-it-free-now)** → put L os on the internet (Cloudflare Pages) + a weekly backup habit. ~10 min, $0, zero maintenance.
2. **[Recommendation 2 — Add real cross-device sync, later](#recommendation-2--add-real-cross-device-sync-later)** → when per-device data stops being enough. Two routes: **Supabase** (zero-ops) or **PocketBase on an old phone** (self-hosted).

> Reminder: L os is static files + local IndexedDB. Hosting gives you **access anywhere**; sync gives you **one shared dataset**. For **two browsers on one PC**, use **shared folder sync** — no hosting or cloud required. See **[SYNC.md](SYNC.md)**.

---

## Recommendation 1 — Host it free, now

**Goal:** an HTTPS URL you can open on any device, installable as a PWA on your phone, always-on, free forever.

### Option A — Cloudflare Pages via GitHub (best; auto-redeploys on every change)

**Prerequisites:** a free [GitHub](https://github.com) account and a free [Cloudflare](https://dash.cloudflare.com/sign-up) account.

1. **Put the project in a Git repo.** In the `L` folder:
   ```bash
   git init
   git add .
   git commit -m "L os"
   ```
2. **Create a repo on GitHub** (e.g. `l-os`), then push:
   ```bash
   git remote add origin https://github.com/<you>/l-os.git
   git branch -M main
   git push -u origin main
   ```
3. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, pick the repo.
4. **Build settings:** Framework preset = **None**. Build command = *(leave empty)*. Build output directory = **`/`** (root). Save & Deploy.
5. You get a URL like `https://l-os.pages.dev`. Done.
6. **Updating later:** just `git push` — Cloudflare redeploys automatically. (Bump `CACHE` in `sw.js`, e.g. `los-v5` → `los-v6`, so installed devices fetch the new files.)

### Option B — Drag-and-drop (no Git)

- **Cloudflare Pages:** Create → Pages → **Upload assets** → drag the `L` folder → Deploy.
- **Netlify:** [app.netlify.com/drop](https://app.netlify.com/drop) → drag the folder → instant URL.
- Quick and easy, but you must re-upload manually on every change. Option A is better long-term.

### Install it on your phone

1. Open the URL in **Chrome (Android)** or **Safari (iPhone)**.
2. Browser menu → **Add to Home Screen** (iPhone) / **Install app** (Android).
3. It launches full-screen with the L os logo and works offline.

### Backup habit (pair with hosting)

Hosting is **not** a backup (each device still has its own `localStorage`). So:
- **Weekly:** Sidebar → **Export** → save the `l-os-backup-*.json` into your **Obsidian vault** (or any Drive/Dropbox/iCloud folder you already sync). Versioned, off-device, private.
- **Restore/move device:** Sidebar → **Import** that file.
- L os also keeps **7 daily auto-snapshots** locally (Settings → Restore latest) — a safety net, not a real backup.

**✅ After Recommendation 1 you have:** the app on the internet, installable on your phone, working offline, with a real backup routine. For many people this is enough.

---

## Recommendation 2 — Add real cross-device sync, later

**Do this when:** you're tired of export/import and want to edit on your laptop and instantly see it on your phone (one shared dataset).

You need a backend (database + auth). Pick **one** route. Both are free.

> Heads-up: this step needs a small **`sync.js`** added to L os (login + push-on-save + pull-on-load). Ask the assistant to build it for whichever backend you choose — see "What to ask for" at the end.

### Route A — Supabase (zero-ops, no hardware) ⭐ easiest

**Best if** you want it to "just work" with nothing to maintain.

1. Create a free project at [supabase.com](https://supabase.com).
2. **Auth:** enable Email (magic link) sign-in.
3. **Database:** create a table `user_data` with columns: `user_id` (uuid, references auth user), `data` (jsonb), `updated_at` (timestamptz). Add a Row-Level-Security policy: a user can read/write only their own row.
4. Grab the project **URL** and **anon public key** (Settings → API).
5. Add `sync.js` to L os that: on login → **pull** the row's `data` into the Store; on every save → **push** (debounced) the whole Store JSON to that row.
6. Add a **Sign in / Sync** toggle in Settings.

**Pros:** nothing to keep running, generous free tier, HTTPS handled. **Cons:** your data sits on their servers (still private to your account).

### Route B — PocketBase on an old phone (self-hosted, own your stack) 🛠️

**Best if** you want to own the whole thing and reuse that old Android phone. [PocketBase](https://pocketbase.io) is a single small binary: database + auth + REST API + admin UI.

**On the old phone (Android):**
1. Install **Termux** (from F-Droid, not the outdated Play Store version).
2. Update + tools:
   ```bash
   pkg update && pkg upgrade
   pkg install wget unzip
   termux-wake-lock        # stop Android sleeping the process
   ```
3. Download the **PocketBase Linux ARM64** build from the [releases page](https://github.com/pocketbase/pocketbase/releases), unzip, and run:
   ```bash
   ./pocketbase serve --http 0.0.0.0:8090
   ```
4. Open `http://<phone-ip>:8090/_/` from a laptop on the same wifi → create the admin account → create a `user_data` collection (a `data` JSON field + auth rules so each user sees only their record).

**Expose it beyond your wifi — pick one:**
- **Cloudflare Tunnel (public HTTPS, recommended):**
  ```bash
  pkg install cloudflared
  cloudflared tunnel --url http://localhost:8090
  ```
  You get a public `https://...trycloudflare.com` URL (or a stable custom domain if you log in). No port-forwarding, automatic HTTPS, works behind CGNAT.
- **Tailscale (private, simplest for personal use):** install the Tailscale app on the phone and your other devices; they form a private network and can reach the phone directly. Not public — most secure for a solo setup.

**Then:** add `sync.js` to L os pointing at your PocketBase URL (pull on login, push on save).

**Keep it alive:** keep the phone plugged in; `termux-wake-lock` + disabling battery optimization for Termux helps; consider restarting PocketBase on boot with Termux:Boot.

**Pros:** fully self-hosted, private, $0, great learning project. **Cons:** you maintain uptime (phone must stay on); slightly more setup.

### Route A vs B — quick pick

| | Supabase (A) | PocketBase on phone (B) |
|---|---|---|
| Setup effort | Low | Medium |
| Maintenance | None | You (keep phone on) |
| Data location | Supabase cloud | Your phone |
| Cost | $0 (free tier) | $0 |
| Best for | "Just works" | "Own my stack" + reuse old phone |

---

## What to ask the assistant for (when you start Recommendation 2)

> "Add a `sync.js` to L os: [Supabase | PocketBase] backend. On login, pull my saved JSON into the Store; on every save, debounce-push the whole Store to my row. Add a Sign in / Sync status toggle in Settings, and handle the offline case gracefully."

That's the only code change needed — the rest of L os already works against `localStorage` and will keep doing so when offline.

---

## One-glance checklist

- [ ] **Now:** push `L` to GitHub → connect Cloudflare Pages → get `*.pages.dev` URL.
- [ ] Open URL on phone → Add to Home Screen.
- [ ] Set a weekly reminder: Export JSON → drop into Obsidian vault.
- [ ] **Later (sync):** choose Supabase or PocketBase → set up backend → ask for `sync.js`.
