# L — Roadmap: from personal dashboard to a complete LifeOS

> **Build log — shipped (in-app, tested):** IndexedDB storage · Tauri desktop (tray, Ctrl+Shift+L, backups, **Windows installer builds**) ·
> Capacitor Android **scaffold** (APK not yet device-tested) · PocketBase sync (auth persist, auto-push) · Kanban · People CRM ·
> Job pipeline · Coach (Ollama) · Fitness routines · Today layout editor · `.ics` import/export · Inbox + Quick Capture ·
> Horizon · Nutrition · Custom Sections · Identity/Vision · Matrix (Eisenhower/DRIP) · Nested Reviews · Idea Canvas · Widget dock.
> Run `node tools/test.js` (36 views, 47 assertions).
>
> **Authoritative status:** **[STATUS.md](STATUS.md)** — what's done, what's partial, and exactly what to build next.
> **Still open:** Android APK QA, desktop background reminders, auto-update, subscriptions UI, E2E encryption, Google Calendar, native widgets, GitHub stats — see STATUS.md.



This is the long-term plan for turning **L** into a generic, installable LifeOS that works
**fully offline** and layers **online features** on top. It has three parts:

1. The full integrations catalog (everything a person could genuinely need).
2. The plan to ship L as a **real desktop application** (not "just a PWA").
3. Sync & data portability (PocketBase now, swappable later).

Legend: ✅ built · 🟡 partial · ⬜ planned · 🌐 needs internet / external API

---

## 1. Integrations catalog — "anything to organise a life"

Grouped by life domain. Items marked 🌐 only enhance the online experience; everything
else works 100% offline.

### Productivity & tasks
- ✅ Tasks / Today list
- ✅ Reminders (once / daily / weekly / monthly)
- ✅ Time-blocking week grid (drag, resize, right-click)
- ✅ Pomodoro focus timer + session log
- ✅ Goals with priority + milestones
- ✅ Habit & custom trackers (number / habit / note)
- ✅ Quick-capture inbox (one box → triage later, GTD style)
- ⬜ Subtasks + dependencies
- ✅ Kanban board view for projects
- ✅ Eisenhower matrix view (urgent/important) — `Views.matrix`
- ⬜ Recurring tasks (beyond reminders)

### Calendar & scheduling
- ✅ Calendar (agenda / week / month) with all modules feeding in
- ✅ `.ics` import/export (Settings → export; file picker import)
- 🌐 ⬜ Google Calendar 2-way sync
- 🌐 ⬜ CalDAV (Apple/Fastmail) sync
- 🌐 ⬜ Weather strip on the day view

### Knowledge, notes & reading
- ✅ Journal (mood + reflections)
- ✅ Knowledge vault / notes + saved ideas
- ✅ Obsidian markdown + Canvas export
- ⬜ Bidirectional `[[links]]` between notes/tasks/goals
- ⬜ Spaced-repetition flashcards (Anki-style) — pairs with curriculum
- ⬜ Read-later / bookmarks list
- 🌐 ⬜ RSS reader
- 🌐 ⬜ Browser extension web-clipper (save a page → resource/note)

### Learning & career (CSE focus)
- ✅ Deterministic curriculum engine (GATE-aligned, subtopics + hours)
- ✅ Academics (subjects, timetable, syllabus, assignments, exams, marks, attendance)
- ✅ Arena — Codeforces + LeetCode stats & friends leaderboard 🌐
- ✅ Opportunities (hackathons / GSoC / etc.)
- 🌐 ⬜ GitHub stats (contributions, repos, streak)
- ✅ Job / internship application pipeline (applied → OA → interview → offer) — `Views.pipeline`
- ⬜ Interview-prep tracker (topics, mock count, weak areas)
- ⬜ Certifications & courses tracker
- 🌐 ⬜ Kaggle / HackerRank / AtCoder profile cards

### Health & fitness
- ✅ Fitness tracker (workouts) + sleep
- ✅ Meditation / practice via custom trackers
- ✅ Nutrition / calorie & macro log (vegetarian-aware presets) — `Views.nutrition`
- 🟡 Water intake + body metrics + progress photos — water + body metrics yes; photos no
- ✅ Workout planner / routine builder — `Views.fitness` routines tab
- 🌐 ⬜ Wearable sync (Google Fit / Apple Health / Strava / Fitbit)

### Finance
- ✅ Accounts, expenses, project BOMs
- ✅ Budgets — monthly category limits in Finance
- 🟡 Recurring bills / subscriptions tracker — schema in state; **UI not built yet**
- ⬜ Net worth + savings goals
- 🌐 ⬜ Bank/UPI CSV import (and optionally Plaid-style aggregation)
- 🌐 ⬜ Stock / crypto portfolio with live prices

### Relationships & people
- ✅ Lightweight personal CRM (birthdays, "last contacted" nudges, notes) — `Views.people`
- 🟡 Important dates → calendar + reminders — fields exist; auto-reminder wiring partial
- 🟡 Gift / idea list per person — `giftIdeas` on person record

### Hobbies & media (flute, books, etc.)
- ✅ Practice logging via trackers
- ⬜ Reading list / books (📚 Goodreads import 🌐)
- ⬜ Media tracker (movies / shows / games)
- ⬜ Language-learning streak

### Home & life admin
- ⬜ Shopping / grocery lists + meal planner
- ⬜ Documents vault (warranties, IDs — local, encrypted)
- ⬜ Travel / packing planner

### Automation & capture layer (the "OS" glue)
- ⬜ Public local API + CLI for L (script your own life)
- 🌐 ⬜ Telegram / Discord bot for quick capture + reminder pings
- 🌐 ⬜ Email-to-task (forward an email → inbox)
- 🌐 ⬜ Webhooks / IFTTT / Zapier-style triggers
- ⬜ Voice quick-capture
- 🌐 🟡 Local AI assistant (Ollama) — Coach view sends prompts; no RAG over vault/journal yet

### Data, sync & notifications
- ✅ Local-first + export/import + snapshots
- ✅ IndexedDB upgrade (removes the ~5MB ceiling; blob store for images still ⬜)
- 🌐 🟡 PocketBase multi-device sync — push/pull + auto-push; no E2E encryption
- ⬜ End-to-end encryption for synced data
- ✅ In-app + web notifications
- 🟡 Native OS notifications — Tauri API wired; reminders don't run when app fully closed

### Insights
- ✅ Analytics, XP/leveling, streaks
- ⬜ Weekly review ritual + year-in-review
- ⬜ Correlations (e.g. sleep vs focus minutes)

---

## 2. Make L a **real desktop app** (not just a PWA)

Goal: a true installable application — own window, taskbar/dock icon, tray, global
shortcuts, native notifications, auto-update, offline by default — while **reusing the exact
web code** you already have.

### Recommended stack: **Tauri** (over Electron)
| | Tauri | Electron |
|---|---|---|
| Installer size | ~3–10 MB | ~120+ MB |
| RAM | low (OS webview) | high (bundles Chromium) |
| Language | Rust shell + your JS/HTML/CSS | Node + your JS/HTML/CSS |
| Auto-update | built-in | via electron-updater |
| Feel | native | native-ish |

Tauri is the right call for a lean LifeOS: it wraps your current `index.html` + `js/*` with
almost no code changes, and the assets are **bundled in the binary** so it's offline from
first launch (no service worker needed for the desktop build).

### Steps
1. ~~**Install prerequisites**~~ ✅ Rust + Node + MSVC on Windows.
2. ~~**Wire assets**~~ ✅ `www/` via `tools/copy-www.js`, `tauri.conf.json`.
3. ~~**Window config**~~ ✅ Title "L", icons from `assets/logo-square.png`.
4. **Native features:**
   - ✅ System tray + global `Ctrl+Shift+L` quick capture
   - 🟡 Native notifications — API exists; **background reminder scheduler not built**
   - ✅ Filesystem backups to chosen folder
   - ⬜ Auto-update from GitHub Releases
   - ⬜ Launch-on-startup option
5. **Storage:** 🟡 Still IndexedDB/localStorage inside webview; optional future: Tauri FS as primary state file.
6. **Mobile:** 🟡 Capacitor Android scaffolded — **APK build + device test pending**; iOS not started.

### Outcome
One codebase → installable **Windows/macOS/Linux desktop app** (Tauri) + **Android/iOS**
(Capacitor) + **web/PWA** (already done). All offline-first.

---

## 3. Sync & data portability (PocketBase now, swappable later)

### Why PocketBase fits you
Single ~15 MB binary = Postgres-lite (SQLite) + auth + REST/realtime + admin UI. Runs on a
cheap VPS, a Raspberry Pi, or your **old phone** (via Termux) — zero monthly cost, full
control of your data.

### The keystone refactor (do this first, it's invisible to the UI)
Today `Store` reads/writes `localStorage` directly. Introduce a **StorageAdapter** so the
app never knows where data lives:

```
Store  ──▶  StorageAdapter  ──▶  { LocalAdapter (IndexedDB)  +  SyncAdapter (PocketBase) }
```

- `LocalAdapter` = always-on offline source of truth (IndexedDB).
- `SyncAdapter` = optional; pushes/pulls per-user records when online.
- Sync model: per-collection records with `updatedAt` → **last-write-wins** (perfectly fine
  for one person across their own devices). Upgrade to a CRDT (Yjs/Automerge) only if you
  ever need true concurrent multi-user editing.
- Offline edits queue locally and flush on reconnect (Background Sync / on app focus).

### Can you switch backends later? **Yes.**
Because everything goes through `SyncAdapter` and your data is just per-user JSON, moving
**PocketBase → Supabase / Firebase / your own server** later means:
1. Write a new `SyncAdapter` implementation (same interface).
2. Export your data from PocketBase, import into the new backend.
No view code, no Store logic, no UI changes. The abstraction is the insurance policy.

---

## 4. Life OS Dashboard parity — frameworks to bake in

Features inspired by the [Life OS Dashboard](https://lifeosdashboard.com/#pricing) Notion
template. Its real value isn't the tech — it's the **curated productivity frameworks and the
AI prompts**. All of that is free to replicate. Mapped to concrete L modules below.

### Identity & vision (the "reverse-engineer your life" layer) — ⬜ new module
- ⬜ **Higher Self / Identity DB** — "I am…" statements, traits, beliefs, core habits, each
  with status `Aspirational → Developing → Integrated`.
- ⬜ **Vision Board + Anti-Vision** — where you want to go *and* where you refuse to end up
  (contrast → clarity). Image-friendly (reuse Resources image handling).
- ⬜ **Domino / Primary goal** — surface the ONE goal that unlocks the rest (Gary Keller).
- ⬜ **Wheel of Life** — rate satisfaction across domains (career, health, money, relationships,
  hobbies…) → radar chart + which area to invest in next.
- ⬜ Link goals/projects/habits **back to an identity** so progress reinforces who you're becoming.

### Goals & prioritization frameworks
- 🟡 **GPS goals** — extend existing Goals with `Problem → Solution` fields (+ optional AI suggestion).
- ⬜ **ICE scoring for projects** — Impact × Confidence × Ease; high-leverage projects float up.
- ⬜ **DRIP matrix for tasks** — tag each task by Energy (Charging/Draining) × Money (High/Low $);
  a 2×2 view shows what to delegate, kill, or double down on (Dan Martell).
- ⬜ **Eisenhower matrix** view (urgent × important).
- ⬜ **WIP limit** — enforce "max 3 active projects" to stop context-switching.
- ⬜ **KILL list** — things to stop doing / delegate / automate.

### Habits (identity-linked)
- ✅ Streak tracking + "don't break the chain"
- ⬜ **Habit stacking by routine** — Morning / Afternoon / Evening groups; each habit triggers
  the next; per-day scheduling (BJ Fogg).
- ⬜ Minimum Effective Dose flag per habit (smallest version that still counts on bad days).
- ⬜ Link each habit to a Higher-Self identity.

### 5-level nested review system — ⬜ new
- 🟡 Daily journal (have) → extend to **Weekly / Monthly / Quarterly / Yearly** reviews.
- ⬜ Same `Capture → Review → Plan` structure at every level; lower levels **roll up** into higher.
- ⬜ **Auto-rolling metrics**: Execution Score (tasks/habits completion), Emotional Wave (mood
  trend), Habit Progress, Time Accuracy (estimated vs actual from your time tracking).
- ⬜ Weekly-review nudge ritual + **Year-in-Review** narrative.

### AI performance agents (online / local-LLM) — 🌐 ⬜
- ⬜ **Weekly report** — analyzes 7 days → "Kill / Automate / Focus / Unblock / Experiment".
- ⬜ **Monthly / Quarterly / Yearly** cascading reports (each reads the level below).
- ⬜ **Vision discovery** wizard → drafts a vision statement + seeds goals.
- Run via **Ollama (local, offline, private)** or an optional cloud API key. This is where the
  "5 AI agents" of the template live — but yours can be free and local.

### Finance (Profit First) — extend existing module
- ✅ Accounts, expenses, project BOMs
- ⬜ **Profit First buckets** — allocate to savings/investment *first*, live on the rest;
  business / personal / investment views.
- ⬜ **Subscription autopilot** — track recurring bills, auto-compute next payment date, flag
  upcoming renewals.
- ⬜ Receipt/invoice attachments (reuse Resources).

### Second brain & blueprints
- ✅ Knowledge vault / notes
- ⬜ **Unified knowledge library** — books / podcasts / articles in one place (feed to AI for
  context-rich output).
- ⬜ **Actionable Blueprints** — frameworks you learn, tracked `Researching → Integrated`.
- ⬜ **Inner-work profiles** — personality type / strengths so the AI knows how you operate.

### Gamification
- ✅ XP / leveling
- ⬜ **Skill Tree** — visual tree of skills/competencies you're leveling up (great for the CSE
  path: DSA → systems → ML branches).

### Mindset micro-features
- ⬜ Daily **affirmations** + **gratitude** prompts (slot into the journal).
- ⬜ "**Storyworthy moment**" capture (one memorable thing per day).

### Frameworks reference (the "47") 
Most are *mental models*, not separate features — they inform the modules above:
Cognitive Load, Zeigarnik Effect, Identity Habits, Nested Feedback Loops, GPS, 12 Week Year,
Domino Goal, Anti-Vision, ICE, Pareto, Eisenhower, WIP Limits, DRIP, Time Blocking, Time
Accuracy, Flow, Habit Stacking, MED, Don't Break the Chain, Capture→Review (GTD), The ONE
Thing, Kaizen, KILL List, Affirmations, Gratitude, Amor Fati, Storyworthy, Profit First, Wheel
of Life, Second Brain, Gamification, Execution Scoring, Emotional Wave, Velocity, System Entropy.
> L already embodies several (12 Week Year cycle, time blocking, streaks, gamification). The
> list above is a checklist of thinking tools — implement the *behavior*, skip the buzzwords.

---

## Verdict: build L vs. buy a Notion/Obsidian template

| | **Custom app (L)** | **Notion template** | **Obsidian template** |
|---|---|---|---|
| Time to value | slow (you build) | instant | fast |
| Cost | free | $149 + Notion paid plan for AI | free–cheap |
| Offline | ✅ true offline | ❌ cloud-dependent | ✅ local files |
| Own your data/code | ✅ fully | ❌ locked in Notion | ✅ markdown |
| Deep customization | ✅ unlimited | 🟡 Notion's limits | 🟡 plugin hacks |
| Real integrations (CF/LeetCode/GitHub APIs) | ✅ | ❌ awkward | 🟡 plugin-dependent |
| Becomes a real installable app | ✅ (Tauri) | ❌ | ❌ |
| Resume / portfolio value | ✅ huge | none | none |
| Maintenance burden | you | them | you-ish |

**Recommendation for you specifically (2nd-year CSE, optimizing for a strong job):** keep
building L. The template's moat is its *frameworks and prompts* — which are free to copy (done
above). Its weaknesses (Notion lock-in, cloud dependency, no real coding-platform integrations,
not a real app) are exactly L's strengths. And building L *is* the portfolio: local-first
architecture, sync, PWA, Tauri, API design — all directly resume-worthy.

If you wanted results tomorrow with zero engineering, the Notion template wins on speed. Given
your goals, **your original direction is right** — just steal the thinking, not the tech.

---

## 5. Capture-everything + resilience (nothing slips, routine never breaks)

Design goal: **at any moment, in any situation, there is a place for the thought/task/event,
and any disruption to your routine causes zero harm.** Two pillars: (A) total capture so
nothing is ever lost, and (B) a resilience layer so a bad/sick/busy day can't derail you.

### A. Total capture — a home for every kind of thought
- ⬜ **Universal Quick Capture** — one global hotkey / single box (desktop tray, mobile share
  sheet, optional Telegram bot 🌐) that dumps *anything* into an **Inbox** to triage later.
  Works mid-routine without breaking flow (Zeigarnik effect — close the open loop instantly).
- ⬜ **Inbox / triage** — every capture lands here; sort into task / idea / note / reminder /
  follow-up / someday. Inbox-zero ritual.
- ⬜ **Random thoughts / brain-dump log** — freeform stream for "ideas on random things in
  general," timestamped, searchable, taggable. Never have to decide where it goes.
- ⬜ **Someday / Maybe list** — things you might do later without cluttering active lists.

### B. Ideas & projects canvas (flowchart / mind-map) — ⬜ new module
- ⬜ **Native canvas** — infinite board with draggable nodes, connectors/arrows, and grouping
  to sketch **project ideas as flowcharts** or mind-maps (like Obsidian Canvas / Excalidraw,
  but built in).
- ⬜ Node types: idea, task, note, link, image, decision branch. Connect nodes to show flow.
- ⬜ **Promote a node → real task/project/goal** (canvas → execution, not just doodling).
- ⬜ Per-project canvas + a global "idea wall." Export to Obsidian Canvas (you already export).

### C. Reminders, events & follow-ups (the "don't forget" engine)
- ✅ Reminders (once / daily / weekly / monthly)
- ⬜ **Event reminders** — specific dated events & activities, with lead-time pings (e.g.
  "CF round in 1h", "guitar class tomorrow").
- ⬜ **Look-ahead / Horizon milestones** — big things to point yourself at months ahead
  (a **Hackathon**, **GSoC** proposal deadline, GATE, an exam, a trip) with an **escalating,
  multi-stage reminder cadence**: a first heads-up **1–2 months before**, then a nudge **every
  week** leading up, ramping to **daily in the final week**. Each milestone shows a live
  **countdown** ("GSoC proposal — 38 days left"), surfaces on Today as it nears, and links to a
  **prep checklist / sub-tasks** (e.g. "shortlist orgs → draft proposal → get feedback →
  submit"). Created manually or promoted straight from an **Opportunity** or **Academics exam**.
- ⬜ **Horizon view** — a single timeline of all upcoming milestones with countdowns, so you
  always know what's coming and whether you're prepping early enough.
- ⬜ **Live countdown maker** — create a standalone, **live-ticking** countdown to *any* date
  or moment (days · hours · min · sec updating in real time), not just milestones. Give it a
  title + optional color/emoji-free icon, **pin it to Today / dashboard**, open a **full-screen
  focus countdown** ("GATE in 14d 06:22:09"), and optionally a **count-up** since a date
  ("100 days of code — day 37"). Any milestone, exam, or opportunity can spawn one in a click.
- ⬜ **Follow-ups / "Waiting For" list** — track things you're *expecting from others* with a
  due/nudge date: e.g. *"internship offer letter — follow up if not received by Fri,"* "reply
  from professor," "refund pending." Auto-nudges so a ball is never dropped.
- ⬜ **Snooze / defer** any reminder, and **escalating** nudges for high-priority follow-ups.
- ⬜ Context tags (@home, @campus, @online, @errands) so reminders surface when relevant.

### D. Nutrition — ⬜ new dedicated section (vegetarian-aware)
- ⬜ **Meal log** — breakfast/lunch/dinner/snacks; quick add + favorites/repeat meals.
- ⬜ **Notes on nutrition** — freeform notes per day/meal (how you felt, energy, digestion),
  plus a general nutrition knowledge area (rules you follow, target macros, deficiencies to
  watch as a vegetarian — protein, B12, iron, omega-3).
- ⬜ Optional macro/calorie + **water intake** + supplements tracker.
- ⬜ **Recipes** + **grocery list** + simple **meal planner** (ties to reminders & finance).

### E. User-defined sections (make L extensible by you)
- 🟡 Custom **Trackers** today (number / habit / note) — already lets you add sections.
- ⬜ **Custom Sections / Pages** — build your *own* module without code: pick a layout (list,
  table, board, log, gallery), define fields (text, number, date, checkbox, select, link,
  image), and it shows up in the sidebar. Covers "add a section myself" fully — meditation,
  music practice, thoughts log, anything you invent later.
- ⬜ Pin custom sections to Today; include them in search, backups, and reviews automatically.

### F. Resilience layer — "no obstruction does harm"
- 🟡 **Streak recovery / grace days** — a missed day doesn't reset everything; configurable
  grace + "freeze" tokens so one bad day isn't a failure.
- ⬜ **Rollover & reschedule** — unfinished tasks/time-blocks auto-roll to tomorrow (or prompt
  to reschedule) instead of silently vanishing.
- ⬜ **Fallback / "minimum day" routine** — a low-energy version of your day ("if everything
  goes wrong, just do these 3 things") so you still win on hard days (Minimum Effective Dose).
- ⬜ **Modes** — Sick / Travel / Exam-week / Vacation modes that temporarily relax habits,
  pause streaks, and reshape the schedule, then restore it after. Disruption becomes a setting,
  not a derailment.
- ⬜ **Routines library** — reusable Morning / Evening / Workout / Deep-work blocks you can drop
  onto any day; adapt instead of rebuild.
- ⬜ **Weekly review catch-all** — surfaces everything stale: untouched inbox items, overdue
  follow-ups, slipping goals, dropped habits — so nothing rots unnoticed.
- ⬜ **Life-admin / contingency vault** — important dates & renewals (ID, fees, visa, warranties,
  subscriptions), emergency contacts, key documents, and "what to do if X" checklists. The
  stuff you only need occasionally but must never lose.
- ⬜ **Bulletproof data** — offline-first + auto local backups + optional sync, so a lost
  device, dead internet, or crashed app never costs you data (see §3).

### G. Master "is anything unorganized?" checklist (domains to always have a home for)
Tasks · projects & their ideas · goals · habits & routines · calendar/events · reminders ·
follow-ups/waiting-for · random thoughts/ideas · notes & knowledge · journal/reviews ·
academics (classes, exams, syllabus, assignments, marks) · learning/curriculum ·
coding profiles & practice · opportunities (hackathons/internships) · job/internship pipeline ·
fitness & workouts · sleep · nutrition & meals · health/meds/mood · finance (accounts, budgets,
subscriptions, BOMs) · relationships/people & important dates · hobbies (flute, reading, media) ·
home & errands · documents & life-admin · contingency/emergency info · backups.
> Rule of thumb: if a thought doesn't have an obvious home, Quick Capture + Inbox catches it —
> so the system is *complete by construction*.

---

## 6. Widgets & always-on surfaces (timers in your face)

Surface the live, time-sensitive stuff *outside* the app so you see it without opening L —
across desktop, mobile, and web.

### What a widget can show
- ⬜ **Active timers** — any running **Pomodoro / focus** session and **time-tracking** timers
  (which topic/task, elapsed/remaining), so you always know what's "on the clock."
- ⬜ **Live countdowns** — next milestone(s) and any pinned countdowns ticking in real time.
- ⬜ **Today at a glance** — current focus, next event/class, next reminder, top task.
- ⬜ **Habit/goal progress** — rings or a streak, "3/5 habits done."
- ⬜ Multiple **widget styles/sizes** (compact timer chip · small "today" card · medium agenda).

### Where they live (one engine, many surfaces)
- ⬜ **Desktop (Tauri)** — a **tray popover** + an optional **always-on-top mini window**
  (frameless, draggable, translucent) you park in a screen corner showing live timers &
  countdowns. Native to the desktop app, not a browser tab.
- ⬜ **Mobile (Capacitor)** — true **home-screen / lock-screen widgets** (Android App Widgets,
  iOS WidgetKit) + **Live Activity / persistent notification** for a running timer.
- ⬜ **Web/PWA** — a draggable **dashboard widget board** inside L (the customizable widgets
  idea), plus the browser tab title showing the live countdown/timer.
- ⬜ **System integration** — running timers also appear as an OS notification you can pause
  from, so a focus session is controllable without opening the app.

> The widget is just a **read-only view of live state** (timers + countdowns + Today), so it
> works the same offline; one data source feeds tray, home-screen, and in-app boards.

---

## Suggested build order

> **Current position:** Steps 1–4 largely complete. See **[STATUS.md](STATUS.md)** for the exact gap list.

1. ~~**StorageAdapter + IndexedDB**~~ ✅ Done (`js/storage.js`).
2. ~~**Framework quick wins**~~ 🟡 Mostly done (Wheel, DRIP/Eisenhower, GPS, reviews, canvas). ICE scoring, habit-stacking groups still ⬜.
3. ~~**Tauri desktop app**~~ 🟡 Builds and ships; finish auto-update + background reminders.
4. ~~**PocketBase sync + auth**~~ 🟡 Works; add conflict UI + E2E encryption.
5. ~~**Identity & vision + AI coach**~~ 🟡 Modules exist; coach is not full RAG/review agents.
6. **De-personalize + onboarding + template packs** — ⬜ not started.
7. **High-value integrations** — 🟡 pipeline/CRM/Kanban done; GitHub stats, CSV import, subscriptions UI, bots still ⬜.
