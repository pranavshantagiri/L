# L — Architecture & Implementation Guide

> **Living document.** This file is the textbook-style reference for how **L** is designed, built, and run. Whenever code changes, the matching section here must change too. If this document and the source disagree, the source wins until this file is updated.

---

## Table of contents

1. [What L is and why it exists](#1-what-l-is-and-why-it-exists)
2. [How to run it](#2-how-to-run-it)
3. [The big picture](#3-the-big-picture)
4. [Boot sequence: what happens when you open the app](#4-boot-sequence-what-happens-when-you-open-the-app)
5. [File layout and load order](#5-file-layout-and-load-order)
6. [State: the single source of truth](#6-state-the-single-source-of-truth)
7. [Static content vs. user data](#7-static-content-vs-user-data)
8. [Rendering: how the UI is built](#8-rendering-how-the-ui-is-built)
9. [Events: how clicks become actions](#9-events-how-clicks-become-actions)
10. [Routing and navigation](#10-routing-and-navigation)
11. [Password locks (privacy on shared devices)](#11-password-locks-privacy-on-shared-devices)
12. [Finance module (including IOUs)](#12-finance-module-including-ious)
13. [Major modules walkthrough](#13-major-modules-walkthrough)
14. [Derived data and “smart” calculations](#14-derived-data-and-smart-calculations)
15. [Persistence, backups, and durability](#15-persistence-backups-and-durability)
16. [PWA, service worker, and offline behavior](#16-pwa-service-worker-and-offline-behavior)
17. [Testing](#17-testing)
18. [Security and privacy notes](#18-security-and-privacy-notes)
19. [What is left to build](#19-what-is-left-to-build) — see also **[STATUS.md](STATUS.md)**
20. [How to keep this document in sync](#20-how-to-keep-this-document-in-sync)

---

## 1. What L is and why it exists

**L** (Life OS) is a personal operating system: one place to plan your day, track habits, learn on a curriculum, manage money, capture ideas, and reflect on progress. It is deliberately **not** a generic SaaS product with accounts and servers. It is a **local-first, offline-capable single-page application** that runs entirely in your browser.

Think of it like a paper planner that grew into a software dashboard — except the “paper” is a JSON object in **IndexedDB** (with localStorage fallback), and every page (Today, Finance, Journal, …) is a view function that turns that JSON into HTML.

### Design principles

| Principle | What it means in practice |
|-----------|---------------------------|
| **No build step** | Plain HTML, CSS, and JavaScript files. Open `index.html` or serve the folder. No npm, no bundler, no compile. |
| **No backend required** | All data stays on your device unless you export or enable optional PocketBase sync. |
| **One state object** | Everything flows through `Store`. Views read state; actions mutate state via `Store.update()`. |
| **HTML strings, not a framework** | Views return template strings. The app sets `innerHTML` and uses event delegation — no React/Vue virtual DOM. |
| **Progressive enhancement** | Works from `file://` for basic use; serving over HTTP unlocks PWA install and the service worker. |
| **Privacy by default** | No analytics, no telemetry, no API keys. Optional password locks add a casual privacy layer on shared machines. |

### Why vanilla JavaScript?

A framework would add tooling complexity for a solo, offline app. The chosen architecture optimizes for **readability, zero dependencies, and the ability to open the project in any editor and understand it top-to-bottom**. The trade-off is manual DOM updates and string templating — acceptable for this scale.

---

## 2. How to run it

### Quick start (zero setup)

1. Open `index.html` in Chrome, Edge, or Firefox (double-click or drag into the browser).
2. Use the app. Data saves automatically to **IndexedDB** (or localStorage on older paths).

**Limitation:** On `file://`, the service worker does not register, so you cannot “Install” the PWA. Data still persists.

**Desktop:** `npm run build` → run the `.exe` installer (see `DESKTOP.md`).

**Android:** `npm run cap:sync` → `npm run cap:open` (see `ANDROID.md`).

### Recommended: local server + install as app

From the project folder:

```bash
npx serve
# or: python -m http.server 8000
```

Open `http://localhost:3000` (or `:8000`). In Chrome/Edge, use the address-bar **Install** icon to add L as a standalone app.

### Host on the internet (phone access)

Deploy the static folder to **Netlify**, **Vercel**, or **GitHub Pages**. Each device keeps its own data until you add sync (see [§19](#19-what-is-left-to-build)).

### Run tests

```bash
node tools/test.js
```

This headless harness renders every view on empty and seeded data and runs correctness assertions (finance math, IOUs, streaks, search, etc.).

### Related docs

| File | Purpose |
|------|---------|
| `SETUP.md` | Detailed run modes, PWA install, sync strategies |
| `HOSTING.md` | Free hosting walkthrough |
| `SECTION_DEPTH.md` | How to add Fitness-level depth to any section |
| `SECTION_EXPERIENCE.md` | Motion, sound, GL, maps, storage — creative catalog per section |
| `README.md` | Feature overview and changelog |
| `ROADMAP.md` | Long-term plan and backlog |

---

## 3. The big picture

```
┌─────────────────────────────────────────────────────────────┐
│  index.html — shell (sidebar, topbar, #content)             │
└───────────────────────────┬─────────────────────────────────┘
                            │ loads scripts in order
                            ▼
┌──────────────┐   ┌──────────────┐   ┌──────────────────────┐
│  utils.js    │   │  data.js     │   │  store.js            │
│  helpers     │   │  static seed │   │  state + persistence │
└──────────────┘   └──────────────┘   └──────────┬───────────┘
                            │                      │
                            ▼                      ▼
┌──────────────┐   ┌──────────────┐   ┌──────────────────────┐
│ components.js│   │  charts.js   │   │  views*.js           │
│  C.* HTML    │   │  SVG charts  │   │  Views.* render fns  │
└──────────────┘   └──────────────┘   └──────────┬───────────┘
                                                  │
                                                  ▼
                                        ┌──────────────────────┐
                                        │  app.js              │
                                        │  App, Lock, Actions  │
                                        │  render + events     │
                                        └──────────────────────┘
```

**Data flow:**

1. User clicks sidebar → `App.render("finance")`.
2. `render()` checks password lock → if locked, show `C.lockScreen()` instead of the view.
3. Otherwise `Views.finance()` reads `Store.get()` and returns an HTML string.
4. `#content.innerHTML = html`.
5. User clicks `[data-action="addIou"]` → delegated handler calls `Actions.addIou()` → `Store.update()` → `save()` → `render()` again.

There is no separate “model layer” beyond `Store` and no router library — the current view name is a string variable (`current`) in `app.js`.

---

## 4. Boot sequence: what happens when you open the app

### Step 0 — Theme before paint

An inline `<script>` in `index.html` reads `lifeOS.v1` from `localStorage` and sets `document.body[data-theme]` **before** CSS paints. This prevents a flash of the wrong theme.

### Step 1 — Script loading

Scripts run in global scope (not ES modules), sharing one lexical environment — like classic `<script>` tags in order:

```
utils.js → data.js → store.js → components.js → charts.js →
views.js → views.more.js → views.academics.js → views.finance.js →
views.resources.js → views.life.js → app.js
```

Each file attaches to globals: `Store`, `Views`, `C`, `DATA`, `App`, `Lock`, `UI`.

### Step 2 — Store initialization

When `store.js` loads, it:

1. Defines `defaultState()` — the full shape of a fresh install.
2. Calls `load()` — reads `localStorage["lifeOS.v1"]`, parses JSON, shallow-merges with defaults via `Object.assign(defaultState(), parsed)`.
3. Exposes `get`, `update`, `save`, `reset`, and dozens of query helpers.

### Step 3 — DOMContentLoaded → App.init()

```javascript
document.addEventListener("DOMContentLoaded", App.init);
```

`App.init()` runs:

| Step | Function | Purpose |
|------|----------|---------|
| 1 | `applyTheme()` | Sync body theme from settings |
| 2 | `injectIcons()` | Inject SVG paths into nav `.ico` slots |
| 3 | `applyNavCollapsed()` | Restore sidebar collapse from `los.navCollapsed` |
| 4 | `autoSnapshot()` | Daily JSON snapshot if not already done today |
| 5 | `bind()` | Wire clicks, search, export/import, keyboard shortcuts |
| 6 | `render("today")` | Paint the Today view |
| 7 | `applyWidget()` | Show/hide live widget dock |
| 8 | `startStopwatchTick()` | Update running timer every second |
| 9 | `startCountdownTick()` | Update milestone countdowns |
| 10 | `startReminderScheduler()` | Fire browser notifications for due reminders |
| 11 | `weeklyGoalsNudge()` | Optional weekly notification about goals |
| 12 | `registerSW()` | Register `sw.js` when on `http(s)://` |

After init, the app is idle except for timers, intervals, and user input.

---

## 5. File layout and load order

```
L/
├── index.html          App shell, nav, script tags
├── styles.css          Design system, layout, components
├── manifest.json       PWA manifest (name, icons, theme)
├── sw.js               Service worker (cache name: los-v16)
├── assets/logo.png     App icon
├── js/
│   ├── utils.js        Dates, ids, esc(), money, password hash, safeUrl
│   ├── data.js         Static checklist, curriculum seeds, lockableAreas
│   ├── store.js        State, persistence, derived calculations
│   ├── components.js   C.* reusable HTML fragments
│   ├── charts.js       SVG chart builders (bars, rings, radar)
│   ├── views.js        Core views: today, calendar, goals, history, …
│   ├── views.more.js   Inbox, horizon, identity, settings, reviews, …
│   ├── views.academics.js  Academics + Arena
│   ├── views.finance.js    Finance tabs including IOUs
│   ├── views.resources.js  Resources + Vault
│   ├── views.life.js       Fitness, nutrition, flute, trackers, matrix, …
│   └── app.js          App controller, Lock, Actions, export/import
├── tools/test.js       Headless test harness
├── ARCHITECTURE.md     This document
├── README.md           User-facing feature list
├── SETUP.md            Run & sync guide
├── HOSTING.md          Deploy guide
└── ROADMAP.md          Future work
```

**Why split views across files?** Each file stays under ~800 lines. All attach functions to the shared `Views` object: `Views.today = function () { … }`.

---

## 6. State: the single source of truth

### Storage keys (split persistence — July 2026)

All persisted data flows through **`Storage`** (`js/storage.js`). Hot state is no longer one bloated JSON blob:

| Key | Holds |
|-----|--------|
| `lifeOS.v1` | **Hot state** — tasks, finance, settings, logs (trimmed), metadata. No canvas graph, no `dailyLog`, no inline blob bytes when `blobId` exists. |
| `lifeOS.dailyLog` | **Daily logs** — per-day checks, mood, journal, steps (grows over months/years). |
| `lifeOS.canvas` | **Idea canvas** — nodes, edges, view (can grow large independently). |
| `lifeOS.cold` | **Cold archive** — overflow from `dsaLog`, `fluteLog`, `focusSessions`, etc. when hot arrays exceed limits. |
| `blobs` (IDB store) | **Blob vault** — progress photos, documents, recordings, cool-spot photos (`blobId` refs in hot JSON). |
| `lifeOS.snapshots` | Daily auto-backups (7 kept) — stored as `l-os-v2` split payloads. |

**Export / sync format `l-os-v2`:** `{ format, hot, canvas, cold, dailyLog, exportedAt }` — import accepts v1 (flat) or v2. Cloud sync (PocketBase) pushes the same split payload, not raw in-memory state.

| Backend | When |
|---------|------|
| **IndexedDB** | Default in modern browsers (much larger quota than localStorage) |
| **localStorage** | Fallback if IndexedDB fails; also used in Node tests |

On first load, existing `localStorage["lifeOS.v1"]` data is **migrated automatically** into IndexedDB. Theme-only key `lifeOS.theme` stays in localStorage for instant paint before async load.

**In memory:** `Store.get()` still returns the full merged object (including `ideaCanvas`) so views and sync code unchanged. Only persistence is split.

Snapshots (`lifeOS.snapshots`) live in the same IndexedDB database.

Phase 2 will add **`SyncAdapter`** (`js/sync.js`) for PocketBase/Supabase without changing views.

### The update pattern

```javascript
Store.update((s) => {
  // mutate s in place — arrays, nested objects
  s.finance.ious.push({ id: uid(), person: "Alex", … });
});
// update() calls save() automatically
```

Never mutate state outside `Store.update()` except in tests via direct helpers.

### Top-level state shape (conceptual)

| Key | Type | Role |
|-----|------|------|
| `meta` | object | Profile, start date, language, project name |
| `dailyLog` | `{ [date]: DayLog }` | Per-day checks, mood, steps, journal snippet |
| `customTasks` | array | User tasks with Eisenhower/DRIP tags |
| `goals` | array | Goals with milestones, priority, deadlines |
| `curriculum` | object | Tracks → topics → subtopics with hours |
| `finance` | object | accounts, txns, budgets, boms, **ious** |
| `settings` | object | theme, notifications, widget order, **locks** |
| `reminders`, `events`, `timeBlocks` | arrays | Scheduling |
| `inbox`, `followUps`, `milestones` | arrays | Capture & horizon |
| `nutrition`, `academics`, `coding` | objects | Domain modules |
| `self` | object | Identity, vision, wheel of life |
| `customSections` | array | User-defined sidebar sections |
| `ideaCanvas` | object | Nodes + edges for idea board |
| … | | See `defaultState()` in `store.js` for the full list |

### Non-persisted UI state

The global `UI` object holds **session-only** navigation context:

```javascript
let UI = {
  calMode: "week",
  calMonth: null,
  calWeek: null,
  finTab: "overview",   // finance sub-tab
  reviewLevel: "weekly",
  sectionId: null,      // which custom section is open
};
```

`Lock.unlocked` (a `Set` of lock IDs) is also session-only — closing the tab re-locks everything.

---

## 7. Static content vs. user data

### `data.js` — read-only plan content

Contains things that ship with the app:

- `DATA.dailyChecklist` — default habit items
- `DATA.cycleWeeks` — 12-week cycle length
- `DATA.lockableAreas` — IDs and labels for password-protectable sections
- `seedCurriculum()` — GATE-aligned track templates
- Life domains for Wheel of Life, DRIP labels, etc.

This file is **not** user-editable at runtime; users customize via `customChecks`, `hiddenChecks`, and curriculum edits stored in state.

### `store.js` — mutable user state

Everything the user creates (tasks, transactions, journal entries) lives here and persists.

---

## 8. Rendering: how the UI is built

### View functions

Each screen is a function on `Views`:

```javascript
Views.today = function () {
  const s = Store.get();
  return C.viewHead("Today", "…") + `<div class="card">…</div>`;
};
```

Views **never** attach event listeners directly. They emit HTML with `data-action` attributes.

### Components (`components.js`)

`C.*` helpers reduce duplication:

| Helper | Purpose |
|--------|---------|
| `C.viewHead(title, sub)` | Page title block |
| `C.card(html)` | Card wrapper |
| `C.stat({ label, value })` | KPI tile |
| `C.list(items, render, delAction)` | Standard list rows |
| `C.lockScreen(lockId, label)` | Password gate UI |
| `C.empty(msg)` | Empty state |
| `esc(str)` | XSS-safe text (from utils) |

### Charts (`charts.js`)

Pure functions return SVG strings — no Chart.js. Used in Analytics, Identity (radar), Finance trends.

### Re-render model

Every mutation calls `render()` (or `render(current)`). The entire `#content` is replaced. This is simple and correct for an app of this size. Side effects after render:

- `focusPaint()` when on Focus view
- `calGridBind()` for calendar drag interactions
- `canvasBind()` for idea canvas

---

## 9. Events: how clicks become actions

### Delegation on `#content`

One listener on `#content` handles all clicks:

```javascript
content.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const fn = Actions[el.dataset.action];
  if (fn) fn(el);
});
```

Example button: `<button data-action="addIou">Add</button>` → `Actions.addIou()`.

### Change events

Inputs with `data-action` (e.g. theme pills) fire on `change`.

### Enter key

Text inputs in a `.row` submit via the row’s button. The unlock password field submits via Enter on `#unlockPw`.

### Global shortcut

`Ctrl/Cmd + Shift + L` opens Quick Capture from anywhere.

---

## 10. Routing and navigation

There is no URL router (no hash or History API). Navigation is:

1. Sidebar buttons have `data-view="finance"`.
2. Click handler sets `current` and calls `render(view)`.
3. `Views[current]()` produces HTML.

**Custom sections:** Nav dynamically adds items; opening one sets `UI.sectionId` and renders `Views.section()`.

**Search results:** Clicking a hit calls `render(result.view)` and may set `UI` context (e.g. finance tab).

---

## 11. Password locks (privacy on shared devices)

### Purpose

Let you hide sensitive sections (Finance, Journal, IOUs, a custom section, etc.) behind a password when sharing a computer. This is **casual privacy**, not cryptographic vault security.

### What gets stored

In `settings.locks`:

```javascript
{
  "finance": { hash: "<sha256 hex>", salt: "<random id>" },
  "finance:ious": { hash: "…", salt: "…" },
  "section:cs1": { hash: "…", salt: "…" }
}
```

Passwords are **never** stored in plaintext. `hashPassword()` in `utils.js` uses Web Crypto SHA-256 over `salt + "\0" + password`, with a simple fallback hash if SubtleCrypto is unavailable.

### Session unlock

`Lock` (in `app.js`) keeps `unlocked: Set<string>`. After correct password, the lock ID is added until:

- Tab/window closes, or
- User clicks **Lock all now** in Settings.

### Two lock levels

| Level | When checked | Example |
|-------|--------------|---------|
| **View lock** | Start of `App.render()` | Locking `finance` blocks the entire Finance section |
| **Tab lock** | Inside `Views.finance()` when `UI.finTab === "ious"` | Lock `finance:ious` only — other finance tabs still work |

Custom sections use lock ID `section:<sectionId>` via `Lock.viewLockId("section")`.

### Settings UI

**Settings → Privacy & password locks:**

1. Pick a section from the dropdown (all nav views + Finance IOUs + each custom section).
2. Enter and confirm password (minimum 4 characters).
3. **Set password** writes the hash to `settings.locks`.
4. **Active locks** lists current locks with **Remove** (no password required to remove — intentional for recovery on your own device).
5. **Lock all now** clears the session unlock set.

### Lockable areas list

Defined in `DATA.lockableAreas` in `data.js`. When adding a new major view, add an entry there so it appears in Settings.

---

## 12. Finance module (including IOUs)

Finance lives in `state.finance` and is accessed via `Store.fin()` (ensures arrays exist).

### Sub-tabs (`UI.finTab`)

| Tab | Function | Content |
|-----|----------|---------|
| `overview` | `finOverview()` | Net worth, spend trend, category breakdown |
| `txns` | `finTxns()` | Expense / income / transfer log |
| `accounts` | `finAccounts()` | Cash, bank, card accounts with balances |
| `budgets` | `finBudgets()` | Monthly category limits |
| `boms` | `finBoms()` | Project bill-of-materials |
| **`ious`** | **`finIous()`** | **Money lent & borrowed** |

### IOU data model

```javascript
{
  id: string,
  person: string,       // who you're tracking with
  amount: number,
  kind: "lent" | "borrowed",
  // lent     = they owe YOU
  // borrowed = YOU owe them
  note: string,
  date: "YYYY-MM-DD",
  settled: boolean      // excluded from open totals when true
}
```

### IOU totals

`Store.iouTotals()` returns:

```javascript
{ theyOwe: number, iOwe: number, count: number }
```

Only **open** (unsettled) IOUs count. The IOUs tab shows three stat cards: **They owe you**, **You owe others**, **Open IOUs**.

### IOU actions

| Action | Handler |
|--------|---------|
| Add IOU | `Actions.addIou()` |
| Toggle settled | `Actions.toggleIouSettled()` |
| Delete | `Actions.delIou()` |

### Account balance math

`Store.accountBalance(id)` starts at `opening`, adds income, subtracts expenses, handles transfers. `Store.netWorth()` sums non-archived accounts.

---

## 13. Major modules walkthrough

### Today

Central dashboard: daily checklist (`Store.checklist()` merges defaults + custom − hidden), custom tasks, top-3, steps, mood, curriculum focus (`Store.trackStatus()`), widgets, inbox/follow-up snippets.

### Calendar

Three modes in `UI.calMode`: agenda, week (time blocks), month. Pulls from goals, exams, reminders, events, blocks.

### Curriculum engine

Deterministic, zero-AI scheduler in `Store.trackStatus()`:

- Topics have subtopics with hour estimates.
- Track has `weeklyHours`.
- Walk topics in order, assign real calendar date ranges.
- First incomplete topic = current focus on Today.

### Inbox, Horizon, Follow-ups

- **Inbox** — quick captures to triage.
- **Horizon** — milestones with countdowns and prep checklists.
- **Follow-ups** — “waiting for” items with due dates.

### Identity & Reviews

- **Identity** — vision, anti-vision, “I am…” statements, Wheel of Life radar chart.
- **Reviews** — nested daily/weekly/monthly/quarterly/yearly with auto **Execution Score** from `Store.reviewMetrics()`.

### Academics & Arena

- Subjects, timetable, assignments, marks, attendance.
- **Arena** fetches Codeforces/LeetCode public stats (needs network).

### Life domains (`views.life.js`)

Fitness, nutrition, flute, trackers, matrix (Eisenhower + DRIP), canvas (idea board).

### Resources & Vault

Saved links/media with `safeUrl()` scheme filtering. Vault notes support `[[wiki links]]`.

---

## 14. Derived data and “smart” calculations

Most “intelligence” is **pure functions** on state — no ML:

| Helper | Logic |
|--------|-------|
| `Store.streak()` | Consecutive days with ≥5 checklist items done |
| `Store.xp()` / `levelProgress()` | Gamification from activities |
| `Store.search(q)` | Scan tasks, notes, goals, journal, sections, … |
| `Store.reviewMetrics(level)` | Rolling execution, focus minutes, mood |
| `Store.remindersDueOn()` | Which reminders fire today |
| `Store.iouTotals()` | Open lend/borrow sums |

Views should call these rather than duplicating math.

---

## 15. Persistence, backups, and durability

### save()

`Store.save()` delegates to `Storage.saveState()`. On quota errors, snapshots are trimmed and a toast warns the user.

Import uses **`validateImport()`** in `utils.js` before `Store.replaceValidated()` runs.

### Snapshots

`lifeOS.snapshots` holds up to 7 daily auto-backups (separate key). **Settings → Restore latest** rolls back.

### Export / import

- Sidebar **Export** / **Import** — full JSON download/upload.
- Settings exports: JSON, Obsidian `.md`, Obsidian `.canvas`.

Import replaces entire state via `Store.replace()`.

---

## 16. PWA, service worker, and offline behavior

### manifest.json

Declares name, icons, theme color for install prompts.

### sw.js

- Cache bucket: **`los-v16`** (bump when shipping file changes).
- Pre-caches app shell assets on install.
- Fetch handler: cache-first for same-origin GET.

### Registration

Only when `location.protocol` is `http:` or `https:` — not on `file://`.

---

## 17. Testing

`node tools/test.js`:

1. Concatenates JS modules into a VM (no `app.js` — views only).
2. **Phase A:** render all views on empty state.
3. **Phase B:** seed realistic data.
4. **Phase C:** render again.
5. **Phase D:** assert finance, IOUs, nutrition, milestones, wheel, coding leaderboard, search, etc.

When adding a view or breaking calculation, extend this file.

---

## 18. Security and privacy notes

| Topic | Behavior |
|-------|----------|
| XSS | User text passed through `esc()` before HTML insertion |
| Links | `safeUrl()` blocks `javascript:` and dangerous schemes |
| Password locks | Local SHA-256 + salt; deters casual access, not targeted attack |
| Import | JSON import is trusted-user operation — malicious backup could inject HTML if escaping were missed |
| Network | Only Arena/stats fetch external URLs; everything else offline |

---

## 19. What is left to build

**Authoritative checklist:** **[STATUS.md](STATUS.md)** — phase table, done list, not-done list with concrete next steps.

L is feature-rich but not a “complete LifeOS.” The full catalog lives in **`ROADMAP.md`**.

### Execution phases (recent build push)

| Phase | Status |
|-------|--------|
| 0 — IndexedDB | ✅ Done |
| 1 — Tauri desktop | 🟡 Installer builds; missing auto-update, startup, background reminders |
| 1b — Android | 🟡 Scaffold only; APK not device-tested |
| 2 — PocketBase sync | 🟡 Push/pull + auto-sync; missing E2E encryption, conflict UI |
| 3 — UX / fitness / Today | 🟡 Themes, layout editor, routines; subscriptions UI + copy pass remain |
| 4 — Kanban, CRM, pipeline, coach | ✅ Done |

### Highest-impact next work

1. Build and test Android APK (`ANDROID.md`)
2. Subscriptions UI in Finance (schema already in `Store`)
3. Desktop background reminders (Rust scheduler in Tauri)
4. Sync conflict dialog before pull
5. Tauri auto-update for desktop distribution
6. Recurring tasks, subtasks, GitHub stats, CSV import

See `ROADMAP.md` for the long tail (Google Calendar, widgets, bots, wearables, etc.).

---

*Last updated: Phases 0–4 push complete; see STATUS.md.*

---

## 20. How to keep this document in sync

**Rule:** Any PR or commit that changes behavior must update the matching section here in the same change.

| If you change… | Update section… |
|----------------|-----------------|
| New view or nav item | §5, §10, §13, `DATA.lockableAreas` |
| State shape in `defaultState()` | §6 |
| Lock or IOU behavior | §11, §12 |
| Service worker cache | §16 |
| Test harness | §17 |
| New run/deploy steps | §2 |

When in doubt, add a short paragraph explaining **what**, **why**, and **how it connects** — the way a textbook would.

---

*Last updated: Phases 0–4 (IndexedDB, Tauri, Capacitor scaffold, PocketBase sync). See STATUS.md.*
