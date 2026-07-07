# L os — Personal Operating System Dashboard

A single-page, **installable (PWA + Tauri desktop + Capacitor Android)**, **offline-first** web app that turns the Life Operating System plan into a daily-usable system: fitness, CSE/DSA, a progressive learning curriculum, flute, goals, opportunities, finance, reminders, time-blocking, time-tracking, custom trackers, resources, an idea + "think-about" dashboard, full daily history, and Obsidian/JSON export. Built with plain HTML/CSS/JavaScript — **no bundler for the web app itself** (optional npm for Tauri/Capacitor). Data is stored locally (**IndexedDB** with localStorage fallback). **Sync two browsers on the same PC** via a shared folder (no cloud). Optional: Tauri desktop app, PocketBase cloud sync, or Google Sheets.

> This README is the living document for the project.
> - **[SETUP.md](SETUP.md)** — **how to run and use the app** (start here for daily use)
> - **[SYNC.md](SYNC.md)** — **sync between browsers, desktop, cloud** (shared folder, PocketBase, Sheets)
> - **[DESKTOP.md](DESKTOP.md)** — **Windows `.exe`** (Tauri — no browser tab needed)
> - **[STATUS.md](STATUS.md)** — what's done vs not done, and what to build next
> - **[MASTER_PLAN.md](MASTER_PLAN.md)** — strategy + master TODO (§11 includes storage tracker)
> - **[ARCHITECTURE.md](ARCHITECTURE.md)** — textbook-style deep dive (design, flow, locks, IOUs)
> - **[ROADMAP.md](ROADMAP.md)** — full long-term feature catalog
> - **[ANDROID.md](ANDROID.md)** · **[HOSTING.md](HOSTING.md)** — platform guides

---

## Table of contents

- [How to run](#how-to-run)
- [Sync between browsers & devices](#sync-between-browsers--devices)
- [Features by section](#features-by-section)
- [Key behaviors](#key-behaviors)
- [Data, history & privacy](#data-history--privacy)
- [Obsidian integration](#obsidian-integration)
- [Architecture & file structure](#architecture--file-structure)
- [FAQ: scaling this up](#faq-scaling-this-up)
  - [Backend + database, or keep it local?](#backend--database-or-keep-it-local)
  - [The progressive curriculum engine (zero tokens)](#the-progressive-curriculum-engine-zero-tokens)
  - [Optional: a fully local AI coach (Ollama)](#optional-a-fully-local-ai-coach-ollama)
- [Roadmap & status](#roadmap)
- [Changelog](#changelog)

---

## How to run

Pick the path that matches how you use L:

| Path | Command / action | Best for |
|------|------------------|----------|
| **Quick start (one browser)** | Double-click `index.html` | Solo use on one PC, no install |
| **Two browsers, same PC** | `npx serve .` → open `http://localhost:3000` in both → shared folder sync | Chrome + Edge with matching calendar/data |
| **Desktop app (Windows)** | `npm run dev` or run `src-tauri/target-build/release/l-lifeos.exe` | Native window, tray, reminders, no localhost |
| **Phone / public URL** | Deploy per **[HOSTING.md](HOSTING.md)** | Access anywhere (each device still has its own data unless you sync) |

**Daily use on one machine:** double-click `index.html` is enough — data saves automatically in IndexedDB.

**Syncing two browsers:** you **cannot** use `file://` for folder sync. Serve locally and follow **[Sync between browsers](#sync-between-browsers--devices)** below (or use the Tauri desktop app).

Full walkthrough: **[SETUP.md](SETUP.md)**

---

## Sync between browsers & devices

IndexedDB is **per browser** — Chrome and Edge each keep their own copy unless you connect them.

### Recommended: shared folder (same PC, no cloud)

Both browsers read/write **`l-os-live.json`** in a folder you choose. Calendar, habits, tasks, settings — everything syncs.

1. **Serve locally** (required for folder API):
   ```bash
   cd L
   npx serve .
   ```
2. Open **`http://localhost:3000`** in **both** browsers (Chrome, Edge, etc.).
3. In **each browser**: **Settings → Sync between browsers → Choose shared folder** → pick the **same** folder (e.g. `Documents\L-sync`, or a Google Drive / OneDrive folder).
4. Browser with your data first, then the empty one (it loads the existing file instead of overwriting).
5. On the other browser: open **Today → Sync**, or wait ~15s on **Calendar** (grid updates quietly without reloading the whole page).

| | Shared folder | `file://` | Tauri desktop | PocketBase |
|---|:---:|:---:|:---:|:---:|
| Two browsers at once | ✅ | ❌ | ❌ (one app) | ✅ |
| No server / cloud | ✅ | ✅ | ✅ | ❌ |
| Needs `localhost` | ✅ | — | ❌ | Optional |
| Other devices | Via Drive/Dropbox folder | ❌ | Same backup folder | ✅ |

**Sync button:** **Today** (top) or **Settings → Sync now** — force-pulls from the shared file.

Details: **[SYNC.md](SYNC.md)** · Desktop backup folder: **[DESKTOP.md](DESKTOP.md)**

### Other sync options

- **Tauri desktop** — `npm run build` → install `.exe`. **Settings → Set backup folder** for live JSON on disk. No `npx serve` needed.
- **Export / Import JSON** — **Settings** — manual, works anywhere, not automatic.
- **PocketBase** — self-hosted cloud, E2E encryption. **[SYNC.md](SYNC.md)**
- **Google Sheets** (optional) — habit matrix + full app mirror on Drive. **Settings → Google Sheets sync (optional)**

---

## Features by section

| Section | What it does |
|---|---|
| **Today** | Editable daily non-negotiables, an editable **My Tasks** list (add/edit/delete + categories), top-3 priorities, steps, mood + journal, live scoreboard, **this month's curriculum focus**, and a rotating **"think about"** prompt. |
| **Goals** | Big outcomes with **milestones, deadlines, progress bars, and a 1–10 priority**. Sorted by priority, shown on the **Today dashboard every day**, with a **weekly review notification**. |
| **Focus & Time** | A **Pomodoro timer** (configurable work/break, session tracking, **distraction counter**) **plus a free stopwatch time-tracker**: start/stop to log hours against a label + category; persists across reloads; shows totals per category and recent logs. |
| **Reminders** | One-off, **daily / weekly / monthly** recurring nudges (e.g. "join the CF round every Friday"). Due ones surface on Today and the calendar, and fire a browser notification at their set time (while the app is open). |
| **Trackers** | **Loosely-editable custom sections** — add your own meditation-minutes, music-practice, reading, a cold-shower habit, or a daily thoughts log. Three types: **number** (with trend), **habit** (with streak), **note** (log). Number/habit trackers also appear on Today. |
| **Fitness** | 4-day strength split, vegetarian **protein calculator** + tap-to-log foods, **sleep + calories** logging, strength log, body-metric tracking. |
| **CSE / DSA** | Main-language picker, weekly DSA topic schedule, problem logger with **error journal**, and a contest log. |
| **Curriculum** | **Time-based, zero-token planner**, GATE CSE-aligned. Topics have **subtopics with editable hours**; the schedule spreads topics over real dates from each track's **weekly study hours**. Reorder, add, bulk-paste, edit hours, check off subtopics. |
| **Project** | Pick one project, track 12-week milestones, keep a build log. |
| **Flute** | Curriculum stages, daily 20-min practice log, song tracker (learning → playable → recorded). |
| **Opportunities** | Tracker for hackathons, GSoC/open source, contests, internships, clubs, research — status workflow + deadlines. |
| **Finance** | A full in-app money tracker: **accounts** (cash/bank/card/wallet/savings) with live balances, **transactions** (expense / income / transfer), **monthly budgets** with spend-vs-limit bars, **project BOMs** (bill of materials: components, qty, unit cost, bought, budget), **IOUs** (track money you lent vs. borrowed, with open totals for "they owe you" / "you owe others"), and an **Overview** with net worth, category breakdown, and a monthly spend trend. IOUs can be password-locked separately from the rest of Finance. Currency is configurable in Settings. |
| **Calendar & Time-blocking** | Three modes: **Agenda** (every deadline — goals, opportunities, exam countdowns, curriculum dates), **Week** (a 7-day **time-block planner**; blocks can link to a to-do so plan + tasks stay in sync; supports recurring weekly blocks), and **Month** (a full month grid with colored markers for deadlines/reminders/blocks/events). |
| **Journal** | Daily reflection + **mood tracking**, a **mood trend** chart, and a browsable history of past entries. |
| **Ideas** | An **idea backlog** + a **think-about board** (open questions), someday-hobbies, anti-doomscroll + hard rules. |
| **Resources** | Save **links, images, videos, and notes** and **attach each to a specific task, curriculum topic, goal, or opportunity**. YouTube links embed inline, image URLs/uploads preview, everything is searchable. |
| **Vault** | A **knowledge vault** for notes with `[[wiki-style links]]` rendered as chips; fully searchable. |
| **Analytics** | **Progress rings + charts**: level/XP, habit adherence, curriculum hours, daily-check + focus bars, sleep trend. |
| **History** | Auto-saved every day. 12-week consistency **heatmap**, per-day detail, Markdown/JSON export. |
| **Weekly Review** | Auto-computed weekly scoreboard + the Sunday wins/fails/changes ritual with history. |
| **Settings** | **Light/dark theme**, browser **notifications/reminders**, **streak-recovery freezes**, **privacy & password locks**, **sync between browsers** (shared folder), exports (JSON, Obsidian `.md`, `.canvas`). Optional: PocketBase cloud, Google Sheets. |

**Global:** a top-bar **search** across tasks/notes/goals/topics/journal; a live **XP / level** badge rewarding completed checks, tasks, problems, workouts, focus sessions, subtopics, and milestones.

---

## Key behaviors

- **Everything is editable.** The daily checklist, your task list, and every curriculum track can be added to, edited, reordered, and removed.
- **Auto-checks.** Logging steps (≥8,000), a workout, ≥20 min flute, a DSA problem, or a journal entry automatically ticks the matching daily task.
- **Progressive by design.** Curriculum topics unlock in order — you'll never be told to start graph theory before linear algebra. Reorder any track to fix the sequence.
- **Streak.** Counts consecutive days with at least 5 daily checks completed.
- **Protein target.** `body weight (kg) × g-per-kg` (defaults to 1.8). Logging food fills today's bar and auto-checks the protein task.
- **Backup & restore.** Sidebar **Export**/**Import** download and reload a full JSON snapshot. **Reset** wipes everything (with confirmation).

---

## Data, history & privacy

**Yes — the app keeps a full history of every day, automatically.** Each day you use it, a record is written under that date (`dailyLog[YYYY-MM-DD]`) containing your checks, protein, steps, workout, flute minutes, top-3, and journal. Nothing is overwritten day-to-day; the **History** tab visualizes the last 12 weeks and lets you open any past day. All other logs (strength, body metrics, DSA problems, contests, ideas, reviews) are append-only lists with dates.

Core state lives in **IndexedDB** (`lifeOS.v1`, daily logs, canvas, cold archive, blob vault). It never leaves your device unless you export or enable sync.

| Situation | What happens |
|-----------|--------------|
| One browser, `file://` | Data stays on that browser only |
| Two browsers, no sync setup | Each has its own data |
| Shared folder sync | Both use `l-os-live.json` — newest wins |
| Clear browser data | Gone unless you exported or use a shared folder / desktop backup |
| Tauri desktop + backup folder | `l-os-live.json` on disk survives browser clears |

**Back up regularly:** **Settings → Export JSON** (weekly), or point sync at a folder inside Google Drive / Dropbox.

---

## Obsidian integration

There's no live two-way sync (a static local web page can't write to your vault directly), but the app bridges to Obsidian cleanly:

1. **History → "Download .md for Obsidian"** exports your curriculum, tasks, ideas, think-about board, and recent daily logs as a single Markdown file. Drop it into your vault.
2. Use this **Daily Note template** in Obsidian (Settings → Daily notes / Templates) to mirror the dashboard:

```markdown
---
date: {{date:YYYY-MM-DD}}
tags: [daily, lifeos]
---

## Top 3
- [ ]
- [ ]
- [ ]

## Habits
- [ ] Meditate
- [ ] Train / move
- [ ] Protein goal
- [ ] DSA (1 problem)
- [ ] Flute (20 min)
- [ ] No doomscroll
- [ ] Sleep by cutoff

## Idea of the day
>

## Notes
```

3. With the **Dataview** plugin, this query rolls up every open task across daily notes:

````markdown
```dataview
TASK FROM #daily WHERE !completed SORT file.day DESC
```
````

For a true automatic bridge later, a small backend (below) could write Markdown files straight into your vault folder.

---

## Architecture & file structure

Plain scripts loaded in order (no bundler, no ES modules — so it works from `file://`). Data-driven views render to HTML strings; a single delegated event handler dispatches `data-action` clicks/changes.

**Full design textbook:** [ARCHITECTURE.md](ARCHITECTURE.md) — boot sequence, state shape, locks, IOUs, module walkthrough, testing, and backlog.

```
index.html        # shell, sidebar nav, script tags, export/import/reset controls
styles.css        # dark theme, layout, components
js/utils.js       # date/id/escape/month helpers (loaded first)
js/data.js        # static plan content + seed curriculum tracks
js/store.js       # localStorage state, per-day logs, derived stats, curriculum engine
js/components.js  # reusable HTML render helpers (cards, lists, stats, bars)
js/views.js       # one render function per section (today, fitness, curriculum, history, ...)
js/app.js         # router + event delegation + all actions + export/import
```

State shape (in `store.js`) includes: `meta`, `dailyLog{}`, `strengthLog[]`, `bodyMetrics[]`, `dsaLog[]`, `contestLog[]`, `projectProgress{}`, `projectLog[]`, `fluteLog[]`, `fluteSongs[]`, `opportunities[]`, `ideas[]`, `thinkAbout[]`, `customTasks[]`, `customChecks[]`, `hiddenChecks[]`, `reviews[]`, and `curriculum{ tracks[] }`.

> The two files in `claude-dum/` are earlier single-file prototypes, kept for reference only. The modular app in the root is the real project.

---

## FAQ: scaling this up

### Backend + database, or keep it local?

Both are valid; it depends on what you want:

| | Local-only (current) | With a backend + database |
|---|---|---|
| Setup | None | Real work + hosting |
| Cost | Free forever | Free tier → small cost |
| Privacy | Total (never leaves device) | Data on a server |
| Multi-device / phone | No (export/import only) | Yes, syncs everywhere |
| Auth / accounts | No | Yes |

**Recommendation:** stay local until you actually feel the pain of "I want this on my phone too." When you do, the cleanest upgrade path is:

- **Easiest sync, least code:** keep the current app and back the `localStorage` state with a hosted key-value/JSON store (e.g. **Firebase Firestore** or **Supabase**). You add login, then read/write the same state object to the cloud. Deploy the static site to **GitHub Pages**, **Vercel**, or **Netlify** for free. This is the recommended first step and is also your project's "one meaningful technical challenge."
- **Full backend (most learning):** a small **Node + Express + Postgres/SQLite** (or **Supabase Postgres**) API with REST endpoints per entity (`/tasks`, `/dailyLog`, `/curriculum`, ...) and JWT auth. Host the API on **Render/Railway/Fly.io** and the frontend on Vercel. More work, but it's a portfolio-grade full-stack project and would let you do the live Obsidian bridge.

Either way, the current code is structured so this is additive: all state flows through `Store`, so you'd swap `save()`/`load()` to also sync to the backend.

### The progressive curriculum engine (zero tokens)

It needs **no AI at all**, so it costs **zero tokens** and works offline forever.

How it works (all in `store.js`, `trackStatus`):
- A **track** is an ordered list of **topics**, and each topic has **subtopics with editable hour estimates**. A topic's total time = sum of its subtopic hours, so big topics (e.g. Discrete Math) get the weeks they actually need instead of a rigid one-per-month.
- Each track has a **weekly study hours** setting. The engine walks the topics, converting cumulative hours into real **start/end dates** (`hours ÷ weeklyHours`). So the schedule is time-based, not calendar-rigid.
- The **first unfinished topic** is your **current** focus (shown on Today). A topic counts as done when you tick all its subtopics (or mark the whole topic done). Reorder any track so prerequisites come first.
- Content is **GATE CSE-aligned**: Math (in your chosen order), DSA & Algorithms, GATE CSE Core (Digital Logic, COA, TOC, Compilers, OS, DBMS, CN), and Physics. Use **"Load recommended tracks"** to (re)seed them.

Because it's deterministic, it's instant, predictable, and free. You never burn a token to re-plan; you reorder, edit hours, or check off.

### Optional: a fully local AI coach (Ollama)

If you later want an "ask it anything" coach **without ever paying for tokens**, run a model locally with [Ollama](https://ollama.com) — it's free, private, and offline.

Reality check for **your laptop** (Ryzen 7 5800HS, 16 GB RAM, integrated AMD graphics → effectively **CPU inference** on Windows):
- **Best fit:** small models — `llama3.2:3b` or `qwen2.5:3b` (fast, ~5-15 tokens/sec, ~2-3 GB download).
- **Usable but slower:** 7-8B models like `llama3.1:8b` or `qwen2.5:7b` (~3-5 GB, noticeably slower on CPU).
- Avoid anything 13B+ on this machine.

Setup sketch (do this only if/when you want it):
1. Install Ollama, then in a terminal: `ollama pull llama3.2:3b`
2. Run it: `ollama serve` (exposes a local API at `http://localhost:11434`).
3. In the app, a coach view would `fetch("http://localhost:11434/api/chat", ...)` with your goals as the system prompt. No keys, no internet, no tokens.

This isn't wired in yet (by design — the core planner doesn't need it). It's documented here so you can add it whenever you want. A true **RAG** (feeding the bot your own notes) would add a local embedding step; for a single user this is usually overkill — stuffing your goals/curriculum into the prompt (as above) is simpler and enough.

---

## Install it & access it over the internet (make it a "real app")

L os is a **PWA** (it ships a `manifest.json` + `sw.js` service worker), so it can be installed and used offline like a native app. There are three levels, simplest → most powerful:

1. **Install locally as an app (no internet needed).** Serve the folder over `http://localhost` (service workers don't run from `file://`):
   - With Node: `npx serve` in the project folder, or
   - With Python: `python -m http.server 8000`
   Open the local URL in Chrome/Edge → address-bar **Install** icon → it launches in its own window, works offline, and shows the L os logo. (Data stays in that browser.)
2. **Put it on the internet (free static hosting).** Because it's pure static files, you can deploy the folder as-is and get a URL you can open on **any device, anywhere**:
   - **Netlify / Vercel:** drag-and-drop the folder (or connect a GitHub repo) → instant HTTPS URL. On your phone, open it and **Add to Home Screen** to install the PWA.
   - **GitHub Pages:** push the folder to a repo, enable Pages. Free + versioned.
   - Note: each device still keeps its **own** local data (no automatic cross-device sync yet — that's level 3).
3. **True multi-device sync (one shared dataset everywhere).** Options today:
   - **Shared folder** in Google Drive / Dropbox / OneDrive — browsers + desktop point at the same `l-os-live.json`. See **[SYNC.md](SYNC.md)**.
   - **PocketBase** — self-hosted cloud with optional E2E encryption. See **[SYNC.md](SYNC.md)**.
   - **Google Sheets** (optional) — Drive mirror + habit spreadsheet. See **[SYNC.md](SYNC.md)**.

**Recommended for you now:** `npx serve` + shared folder if you use two browsers on one PC; **Tauri desktop** if you want a native app; deploy to **Netlify/Vercel** when you want a phone URL.

---

## Backups & sync

| Method | Auto? | Cross-browser | Cross-device | Setup |
|--------|:-----:|:-------------:|:------------:|-------|
| **Shared folder** | ✅ ~15s on Calendar | ✅ same PC | ✅ if folder is in Drive/Dropbox | `localhost` + pick folder |
| **Tauri backup folder** | ✅ on save | — | ✅ via cloud folder | `npm run build` |
| **Export / Import JSON** | ❌ manual | ✅ | ✅ | None |
| **PocketBase** | ✅ | ✅ | ✅ | Self-host — **[SYNC.md](SYNC.md)** |
| **Google Sheets** | ✅ optional | ✅ | ✅ | Apps Script — **[SYNC.md](SYNC.md)** |
| **Daily snapshots (7)** | ✅ | ❌ | ❌ | Built-in safety net |

**Recommended for two browsers on one PC:** shared folder sync (see above). **Recommended for backup:** weekly **Export JSON** into Obsidian / Drive. **Recommended for phone + laptop:** PocketBase or a synced backup folder.

Full guide: **[SYNC.md](SYNC.md)**

---

## Obsidian Canvas export

Settings → **Obsidian .canvas** exports a [JSONCanvas](https://jsoncanvas.org/) `.canvas` file. Drop it in your vault and open it to see your whole curriculum as a visual board: one column per track, topic cards (with subtopic checklists + date ranges) linked in order, plus a goals column. It's a one-way snapshot — re-export whenever you want a fresh canvas.

---

## Roadmap

See **[STATUS.md](STATUS.md)** for the current done/not-done list and recommended next steps.

The full long-term vision is in **[ROADMAP.md](ROADMAP.md)**.

---

## Changelog

- **v9** — **Shared-folder browser sync:** `l-os-live.json` via File System Access API; **Today → Sync** button; silent Calendar grid refresh (~15s poll, no full-page reload); pull on tab focus. **Google Sheets** optional (full app + habits, two-way Drive mirror). Pick-folder loads existing file first (won't wipe the other browser). Docs: **SYNC.md**, **SETUP.md**, **DESKTOP.md** updated.
- **v8** — **Phases 0–4:** IndexedDB storage (`js/storage.js`). **Tauri** desktop (Windows installer, tray, Ctrl+Shift+L, folder backups). **Capacitor** Android scaffold. **PocketBase** sync (push/pull, persisted auth, auto-push). New views: Kanban, People, Pipeline, Coach. Fitness routines, Today layout editor, `.ics` import/export. **[STATUS.md](STATUS.md)** added as project status source of truth.
- **v7** — **[ARCHITECTURE.md](ARCHITECTURE.md)** living textbook documentation. **Finance IOUs** tab. **Password locks** on any section (salted SHA-256). Finance IOUs can be locked independently.
- **v6** — Rebranded to **L os** (new logo). Added a **Resources** section (links/images/videos/notes attachable to a task, topic, goal, or opportunity, with YouTube embeds + image previews), **goal priority (1–10)** with goals surfaced on Today daily + a weekly review nudge, and **PWA support** (installable, offline service worker) with a documented path to host it on the internet and (later) sync across devices.
- **v5** — Added a full **Finance** module: accounts with live balances, expense/income/transfer transactions, monthly budgets, project bills-of-materials (BOMs), and an overview with net worth + category breakdown + spend trend. Configurable currency.
- **v4** — Added **Reminders** (one-off/daily/weekly/monthly + notifications), **Calendar time-blocking** (Agenda/Week/Month, blocks linked to to-dos, recurring weekly blocks, events), a **stopwatch time-tracker** with per-category totals (in Focus & Time), **custom Trackers** (number/habit/note sections like meditation/music/thoughts, surfaced on Today), and **daily auto-snapshot backups** + restore + copy-to-clipboard, with a documented backup/sync strategy.
- **v3** — Major expansion: **Goals** (milestones/deadlines/progress), **Focus** Pomodoro (sessions + distraction counter), **Journal** with mood tracking + trend, **Knowledge Vault** (`[[links]]`), **Analytics** (progress rings + charts), **Calendar** with exam countdowns, **XP/leveling**, global **search**, **light/dark theme**, browser **notifications**, **streak-recovery freezes**, **sleep + calories** in Fitness, and **Obsidian `.canvas` export**. Curriculum reworked to **time-based** with **subtopics + editable hours**, rebuilt **GATE CSE-aligned**.
- **v2** — Added editable daily checklist + My Tasks, progressive **Curriculum** engine (zero-token), **Think-about** board, **History** view with heatmap + per-day detail, **Obsidian/Markdown export**, and **JSON import/restore**. Consolidated onto the modular app.
- **v1** — Initial dashboard: Today, Fitness, CSE/DSA, Project, Flute, Opportunities, Ideas, Weekly Review, with per-day logging and JSON export.
