# L — Project status

> **Short answer:** The **planned execution phases (0–4)** from the recent build push are **mostly done**. The **full LifeOS vision** in `ROADMAP.md` is **not** done — L is a strong offline-first app with desktop/Android scaffolding and optional sync, but many integrations and polish items remain.

Last verified: July 2026 · `node tools/test.js` → **149/149 pass**, **39 views**

---

## Phase summary (honest)

| Track | Status |
|-------|--------|
| **Build phases 0–4** (storage, Tauri, sync, views) | ✅ Mostly done |
| **SECTION_DEPTH** (all nav sections) | ✅ Structural depth complete |
| **SECTION_EXPERIENCE** Phases A–D | ✅ Foundation + Flute reference + rollout to all sections |
| **MASTER_PLAN Phase C** (onboarding, a11y, presets) | ⬜ Not started |
| **P0** (Tauri updater, reminders when quit, Android QA) | 🟡 Partial |
| **Storage split** (`l-os-v2` export, dailyLog/canvas/cold keys, blob vault, sync on v2) | ✅ Shipped |

| Phase | Goal | Status | Notes |
|-------|------|--------|-------|
| **0** | IndexedDB storage + migration | ✅ **Done** | `js/storage.js`, `Store.ready`, snapshots, `los-v18` SW |
| **1** | Tauri desktop (Windows) | 🟡 **Mostly done** | Installer builds; tray, `Ctrl+Shift+L`, backups wired. Missing: auto-update, launch-at-startup, background reminders |
| **1b** | Capacitor Android | 🟡 **Scaffold only** | `android/` exists; no signed APK or device QA yet |
| **2** | PocketBase sync | 🟡 **Mostly done** | Login, push/pull, persisted auth, auto-push, **E2E encryption (LENC1)**, conflict dialog, audit log. Missing: pull-on-start |
| **3** | UX / themes / fitness / Today | 🟡 **Mostly done** | Themes, Today layout editor, fitness routines. Missing: copy pass, subscriptions UI |
| **4** | New views (Kanban, CRM, etc.) | ✅ **Done** | Kanban, People, Pipeline, Coach, `.ics` import/export |

---

## What is done (use today)

### Core app (web / PWA)
- 39 views render without errors (test harness)
- IndexedDB primary storage with localStorage fallback + auto-migration from `lifeOS.v1`
- **Split persistence:** hot JSON (`lifeOS.v1`), daily logs (`lifeOS.dailyLog`), canvas (`lifeOS.canvas`), cold log archive (`lifeOS.cold`), blob vault (IDB `blobs`)
- Export/import/sync **`l-os-v2`** format (hot + dailyLog + canvas + cold); v1 flat backups still import
- Daily snapshots (7 kept), JSON import/export with schema validation
- Inbox + quick capture, follow-ups, horizon milestones, nutrition, identity/vision, matrix (Eisenhower/DRIP), nested reviews, idea canvas, widget dock
- Kanban, People CRM, job pipeline, Coach (Ollama prompt to `localhost:11434`)
- Fitness routines + active session flow; Today block layout editor
- Finance: accounts, txns, budgets, BOMs, IOUs, password locks
- Calendar + time-blocking; `.ics` export and import (Settings)

### Desktop (Tauri)
- **Built installers:** `src-tauri/target/release/bundle/nsis/*.exe`, `msi/*.msi`
- System tray (Show / Quick capture / Quit)
- Global shortcut **Ctrl+Shift+L**
- Native notification command (used when desktop bridge calls it)
- Filesystem backup folder + debounced JSON writes on save
- See **DESKTOP.md**

### Android (Capacitor)
- Project scaffolded: `npm run cap:sync` → `npm run cap:open`
- See **ANDROID.md**

### Sync
- **Shared-folder browser sync** — `l-os-live.json` via File System Access API; Today **Sync** button; silent Calendar grid refresh (~15s); pull on tab focus. See **SYNC.md**
- PocketBase push/pull, offline queue, session token in `lifeOS.syncAuth`
- Auto-push ~4s after saves when PocketBase sync enabled
- **E2E encryption** (AES-256-GCM, passphrase session-only) — see `SYNC.md`
- **Google Sheets** optional — full app Drive mirror + habit matrix (`js/sheets-sync.js`)
- Conflict check on PocketBase pull; local audit log in Settings

---

## What is NOT done (and how to finish it)

### High priority — finish what we started

| Item | Why it matters | What to do |
|------|----------------|------------|
| **Android APK on device** | Phase 1b incomplete until tested | Install Android Studio + SDK → `npm run cap:sync` → `cap:open` → Build APK → test on phone |
| **Desktop reminders when closed** | Reminders only fire while app/webview is open | Rust background task or system scheduler in `src-tauri` that reads exported state / polls reminders and calls `show_native_notification` |
| **Tauri auto-update** | Users can't get fixes without reinstalling | Follow **RELEASE.md** — keys + tag + GitHub Actions (workflow added) |
| **Launch at startup** | Common desktop expectation | Tauri autostart plugin or Windows registry entry |
| **Finance subscriptions UI** | Data model exists (`finance.subscriptions`) but no UI | Add tab/section in `views.finance.js` + CRUD actions in `app.js`; surface upcoming renewals on Today |
| **Sync conflict UI** | Last-write-wins is silent; pull can overwrite | ✅ Compare `stateUpdatedAt` before pull; confirm dialog |
| **Obsidian vault auto-export** | Manual export only | Tauri: on save, write `.md`/`.canvas` to backup folder path already chosen for JSON |

### Medium priority — roadmap quick wins

| Item | What to do |
|------|------------|
| **Recurring tasks** | Extend `customTasks` or new `recurringTasks[]` with RRULE-like fields; spawn instances on Today |
| **Subtasks + dependencies** | Add `parentId` / `blockedBy[]` on tasks; tree UI in Today/Kanban |
| **GitHub stats** | New settings fields + fetch `api.github.com/users/{user}`; card on Arena or Today |
| **Bank/UPI CSV import** | Parse CSV in Finance → map columns → bulk `txns` insert |
| **Bidirectional `[[links]]`** | Parse vault notes on save; backlink index in `Store`; click navigates |
| **Corny copy cleanup** | Pass over `views*.js` + `data.js` strings; shorter, neutral tone |
| **Accessibility pass** | ARIA labels, focus traps in modals, keyboard nav audit |
| **E2E sync encryption** | Client-side encrypt `data` field before PocketBase | ✅ LENC1 shipped — Settings → Sync encryption |

### Lower priority — long tail (see ROADMAP.md)

- Google Calendar / CalDAV 2-way sync
- Native home-screen widgets (Android App Widget, iOS WidgetKit, Tauri mini-window)
- Telegram/Discord capture bot, email-to-task, webhooks
- Wearable sync, stock/crypto prices, RSS, browser clipper
- Document vault (encrypted blobs in IndexedDB)
- Meal planner + grocery lists tied to nutrition
- Public local API + CLI
- Full AI review agents (weekly/monthly reports with RAG over notes/journal)
- De-personalize + onboarding + template packs for other users
- iOS Capacitor target

---

## Suggested next build order

> **Deprioritized:** Android APK (last) · RAG coach (second-to-last)

1. **Desktop background reminders** — Rust scheduler when app is closed
2. **Subscriptions UI** — Finance tab using existing schema
3. **Sync conflict dialog** — safe multi-device pull
4. **Tauri auto-update** — sustainable desktop distribution
5. **Recurring tasks + subtasks** — daily-use gap
6. **GitHub stats + CSV import** — CSE integrations
7. **Obsidian vault auto-export** — Tauri FS on save
8. **RAG coach** — local context over notes/journal (before Android)
9. **Android APK** — Capacitor device QA (last)

## Recently shipped (this session)

- **Sync E2E encryption** — LENC1 (AES-256-GCM); passphrase session-only; Settings UI
- **Audit trail** — local log for sync, import/export, reset, locks
- **Sync conflict dialog** — warns when local `stateUpdatedAt` is newer than cloud
- **MASTER_PLAN.md** — full strategy doc + P preset + master TODO
- **Fitness block UI** — routines, live workout, week schedule bar
- **Pages hub** — template kanban/CRM/pipeline/notes
- **Canvas** — pan/zoom, bezier edges
- **Oni theme** + matte default
- **Coach** + Tauri mini widget

---

## Document map — what to read when

| You want to… | Read |
|--------------|------|
| **Start using the app today** | **[SETUP.md](SETUP.md)** — run methods, backup, sync (this is your how-to) |
| **See what's done / what's left** | **STATUS.md** (this file) |
| **Full strategy + master TODO list** | **MASTER_PLAN.md** §11 (includes storage split tracker) |
| **How the code works** | **ARCHITECTURE.md** |
| **Desktop .exe / Tauri** | **DESKTOP.md** |
| **Installer + GitHub updater** | **RELEASE.md** |
| **Phone APK / Capacitor** | **ANDROID.md** |
| **Cloud sync (PocketBase)** | **SYNC.md** |
| **Host on Netlify/Vercel** | **HOSTING.md** |
| **Long-term feature wishlist** | **ROADMAP.md** |

When code ships, update **this file first**, then sync the matching bullets in `ROADMAP.md`, `MASTER_PLAN.md` §11, and `ARCHITECTURE.md` §6.
