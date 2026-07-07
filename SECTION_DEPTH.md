# L — Section depth guide

> **Purpose:** How to take any nav section from “a form + a list” to **Fitness-level depth** — interactive, ritual-aware, connected to Today, and actually working end-to-end.  
> **Gold standard:** `js/views.fitness.js` + `Store.fitRoutines()` + `js/app.js` fitness actions + `styles.css` fit-* blocks.

---

## Table of contents

1. [What “depth” means in L](#1-what-depth-means-in-l)
2. [The Fitness anatomy (copy this shape)](#2-the-fitness-anatomy-copy-this-shape)
3. [The 12-layer depth stack](#3-the-12-layer-depth-stack)
4. [Implementation recipe (step-by-step)](#4-implementation-recipe-step-by-step)
5. [Interactive patterns catalog](#5-interactive-patterns-catalog)
6. [Per-section depth map (all views)](#6-per-section-depth-map-all-views)
7. [Section playbooks (extreme detail)](#7-section-playbooks-extreme-detail)
8. [Today, Coach, Desktop, and rituals](#8-today-coach-desktop-and-rituals)
9. [Testing & verification checklist](#9-testing--verification-checklist)
10. [Leftover backlog (P0/P1)](#10-leftover-backlog-p0p1)
11. [Creative layer (motion · sound · maps)](#11-creative-layer)

> **Full creative catalog:** [SECTION_EXPERIENCE.md](SECTION_EXPERIENCE.md) — per-section graphics, animations, sounds (with off switch), Duolingo maps, Spotify detail sheets, storage expansion.

---

## 1. What “depth” means in L

A **shallow** section:
- One card, one form, one list
- Data saved but never surfaced elsewhere
- No “what should I do **now**?”
- No status badges (due / overdue / done)
- No tabs, no live session, no history

A **deep** section (Fitness bar):
- **Hero** — answers “what now?” in 2 seconds
- **Tabs** — Overview / Configure / Live / History
- **Rituals** — Friday photo, weekly targets, overdue states
- **Derived stats** — streak, this week, progress ring
- **Rich CRUD** — inline toggles, modals, expandable cards
- **Cross-links** — Today nudges, day-runner, reminders, protein
- **Persistence** — structured arrays in `Store`, not one-off flags
- **Desktop** — reminders, notifications, blob storage for media
- **Tests** — view renders + derived helpers

Depth is not more fields. Depth is **closed loops**: capture → status → nudge → action → history → review.

---

## 2. The Fitness anatomy (copy this shape)

### 2.1 File map

| Layer | Fitness files |
|-------|----------------|
| View | `js/views.fitness.js` |
| State | `store.js`: `fitnessRoutines`, `fitnessSessions`, `activeFitnessSession`, `bodyMetrics`, `progressPhotos` |
| Seed | `data.js`: `DATA.workouts`, `DATA.proteinFoods` |
| Helpers | `Store.fitRoutines()`, `routineForToday()`, `fitnessStats()`, `progressPhotoStatus()`, `bodyMetricsStatus()` |
| Actions | `app.js`: `setFitTab`, `startFitSession`, `toggleFitEx`, `completeFitSession`, `openProgressPhotoCapture`, … |
| Bind | `app.js`: `fitnessBind()` — camera, blob thumb hydration, elapsed timer |
| Styles | `styles.css`: `.fit-hero`, `.fit-photo-panel`, `.fit-routine-card`, … |
| Today | `views.js`: `todayNudgesHtml()` Friday photo block |
| Desktop | `reminder-bridge.js`: Friday 18:00 ritual |
| Media | `blob-store.js`: photos → IndexedDB `blobId` |

### 2.2 UI regions (Overview tab)

```
┌─────────────────────────────────────────────────────────┐
│  TABS: Overview | Routines | Workout | History          │
├─────────────────────────────────────────────────────────┤
│  HERO (state machine)                                   │
│  · Session in progress → ring + elapsed + Continue      │
│  · Scheduled today     → Start workout                  │
│  · Rest day            → Browse routines                │
├─────────────────────────────────────────────────────────┤
│  RITUAL PANEL — Weekly progress photo (due/overdue/done)│
├─────────────────────────────────────────────────────────┤
│  STAT GRID — week sessions, streak, protein, total      │
├─────────────────────────────────────────────────────────┤
│  WEEK BAR — click day → start that routine              │
├─────────────────────────────────────────────────────────┤
│  BODY METRICS — weight/waist + history + targets        │
├─────────────────────────────────────────────────────────┤
│  PROTEIN BANNER — unified with Nutrition/Today          │
└─────────────────────────────────────────────────────────┘
```

### 2.3 State machine (live session)

```
idle → startFitSession → activeFitnessSession { routineId, startedAt, exercises[] }
  → toggleFitEx (per exercise done)
  → completeFitSession → fitnessSessions[] + clear active + dayLog.workoutId
```

This is the pattern every “practice” module should copy (Flute, DSA timed sets, Focus blocks).

---

## 3. The 12-layer depth stack

Apply these in order. Skip a layer only if it truly doesn’t apply.

| # | Layer | Question it answers | Fitness example |
|---|--------|---------------------|-----------------|
| 1 | **Domain model** | What objects exist? | `fitnessRoutines`, `fitnessSessions`, `progressPhotos` |
| 2 | **Seed / templates** | How does a new user start fast? | `DATA.workouts`, `importFitTemplates()` |
| 3 | **Derived helpers** | What should UI compute once? | `fitnessStats()`, `progressPhotoStatus()` |
| 4 | **Hero / status** | What do I do right now? | `fit-hero` block |
| 5 | **Tabs or modes** | What are the modes of use? | overview / routines / session / log |
| 6 | **CRUD + inline UX** | Can I edit without leaving flow? | day pills, expand routine, modals |
| 7 | **Rituals & due states** | What repeats on calendar? | Friday photo badges |
| 8 | **Cross-view links** | Does Today know about this? | nudges, day-runner, `#/fitness` |
| 9 | **Charts / viz** | Can I see trend? | week bar, stat grid, `C.fitRing` |
| 10 | **Media / blobs** | Are files out of JSON? | `blob-store.js` + `blobId` |
| 11 | **Desktop / reminders** | Does it work when minimized? | `reminder-bridge.js` |
| 12 | **Tests** | Will a change break renders? | `node tools/test.js` |

---

## 4. Implementation recipe (step-by-step)

### Step 1 — Name the domain (30 min)

Pick **3–5 arrays/objects** in `store.js` `defaultState()`:

```javascript
// Example: Flute depth upgrade
fluteSessions: [],      // { id, date, startedAt, minutes, songId, completed }
activeFluteSession: null,
fluteRecordings: [],    // { id, date, weekFriday, blobId, note }  ← mirror progressPhotos
```

Rules:
- Use `id: uid()` on every row
- Always store `date: todayStr()` for filtering
- Prefer arrays over nested maps unless keyed by date is obvious (`dailyLog`)

### Step 2 — Add helpers in `store.js` (1 hr)

```javascript
function fluteStats() { /* week minutes, streak, songs playable */ }
function fluteRecordingStatus() { /* Saturday due, thisWeekDone, overdue */ }
function songForToday() { /* rotation or user pick */ }
```

Export in the `return { ... }` object at bottom of `Store`.

### Step 3 — Split the view file (2–4 hr)

Mirror `views.fitness.js`:

```javascript
Views.flute = function () {
  const tab = UI.fluteTab || "overview";
  const tabs = [["overview","Overview"],["songs","Songs"],["session","Practice"],["log","History"]]
    .map(...);
  if (tab === "session") return fluteSessionView(tabs);
  ...
};
```

Each sub-view is a function returning HTML string.

### Step 4 — Hero block (1 hr)

One `block-card` at top driven by **one helper**:

```javascript
const st = Store.fluteRecordingStatus();
if (activeSession) { /* in progress UI */ }
else if (dueToday) { /* Start 20 min */ }
else { /* rest / optional */ }
```

### Step 5 — Actions in `app.js` (2–4 hr)

For every `data-action="foo"` in HTML, add:

```javascript
foo(el) {
  Store.update((s) => { /* mutate */ });
  C.toast("Saved");
  render("flute");  // or current view
},
```

**Modal pattern:** `openXModal` → `C.openModal` → `saveXModal` reads `val("fieldId")`.

**Delete pattern:** `del("arrayKey", el.dataset.id)` helper already exists.

### Step 6 — `render()` bind hook (30 min)

In `app.js` `render()`:

```javascript
if (current === "flute") fluteBind();
```

`fluteBind()` only for: timers, file inputs, canvas, drag-drop, blob hydration — things that die on `innerHTML` reset.

### Step 7 — Styles (1–2 hr)

Add a prefix: `.flute-hero`, `.flute-panel`. Reuse:

- `.block-card`, `.pill-row`, `.list-item`
- `.fit-hero` patterns (copy structure, rename)

### Step 8 — Today integration (1 hr)

In `views.js` `todayNudgesHtml()` or `todayDayRunnerHtml()`:

```javascript
if (Store.fluteRecordingStatus().due && !st.thisWeekDone) {
  items.push(`<div class="today-nudge">...<button data-action="gotoView" data-view="flute">Record</button></div>`);
}
```

### Step 9 — Reminder bridge (30 min)

In `js/reminder-bridge.js`, push ritual items when due:

```javascript
if (dow === 6 && !Store.fluteRecordedThisWeek()) {
  items.push({ id: "ritual-flute-record", text: "...", time: "19:00", kind: "ritual" });
}
```

### Step 10 — Search (30 min)

In `store.js` `search()`, index titles/notes so ⌘K finds them.

### Step 11 — Tests (30 min)

Run `node tools/test.js`. Fix any view that throws on empty/seeded state.

Optional: add assertion in `tools/test.js` Phase D for your new helper.

### Step 12 — Preset (optional)

Add defaults to `js/presets.js` under `p-12week-cse` so one import seeds routines/reminders.

---

## 5. Interactive patterns catalog

Use these deliberately — each must **mutate Store** and **re-render**.

| Pattern | HTML / JS | When to use |
|---------|-----------|-------------|
| **Pill tabs** | `UI.xTab` + `data-action="setXTab"` | 3+ modes in one nav item |
| **Hero state machine** | conditional blocks in overview | Any daily practice |
| **Progress ring** | `C.fitRing(pct, label)` | Session with checklist steps |
| **Live elapsed timer** | `.fit-elapsed[data-started-at]` + `paintFitElapsed()` | Timed workouts, focus, flute |
| **Inline checkbox row** | `C.habitTile` / `.check-row` | Habits, grooming, exercise done |
| **Expandable card** | `UI.expandId` + toggle action | Routines, syllabus units |
| **Modal edit** | `C.openModal` + save action | Complex edits without clutter |
| **Quick-add pills** | `data-action="addProtein" data-g="20"` | One-tap logging |
| **Week bar** | `C.fitWeekBar(routines, todayDow)` | Anything scheduled by weekday |
| **Due badge** | `.fit-photo-badge.due-today` | Weekly/monthly rituals |
| **Gallery + blob** | thumbs + `BlobStore` + `hydrateXThumbs()` | Photos, recordings, scans |
| **Drag reorder** | kanban pattern in `app.js` | Pages, pipeline (already exists) |
| **File capture** | hidden `<input type="file">` + `getUserMedia` | Progress photos, documents |
| **Empty state** | `C.empty("message")` | Always — never blank panels |
| **Stat grid** | `C.stat({ label, value, unit, accent })` | KPIs above fold |
| **Charts** | `Charts.bars` / `Charts.line` | Finance, analytics, trends |
| **Deep link** | `#/fitness`, `gotoView` action | From Today, search, Coach |

### Fun without gimmicks

- **Micro-win:** toast + stat accent when target hit (`accent: true` on `C.stat`)
- **Streak surfaces:** show streak on hero and Today stats
- **“Due today”** beats generic reminders — specific copy (“Friday photo”, not “Reminder 1”)
- **Completion sound optional** — skip for now; visual ring fill is enough
- **Color per routine/topic** — `--tile-accent`, routine `color` field

---

## 6. Per-section depth map (all views)

Legend: **●** deep · **◐** partial · **○** shallow · **Target** = next depth milestone

| View | Depth | Has tabs | Hero | Ritual/due | Store helpers | Today nudge | Target |
|------|-------|----------|------|------------|---------------|-------------|--------|
| **today** | ● | layout blocks | focus + day-runner | daily | many | — | recurring task runner |
| **fitness** | ● | ✓ | ✓ | Friday photo | ✓ | ✓ | PR graph, rest timer |
| **cse** | ● | ✓ | ✓ | re-solve + timed block | dsaStats, dsaSessionProgress | ✓ | contest live mode |
| **finance** | ● | ✓ | ✓ | subs due | budgets, netWorth | ✓ | recurring txn rules |
| **nutrition** | ● | ✓ | ✓ | protein/water | nutritionStatus | ✓ | grocery ↔ meal plan |
| **flute** | ● | ✓ | ✓ | Saturday nudge | fluteStats, path | ✓ | recording blob vault |
| **calendar** | ● | ✓ | ✓ | blocks | blocksOn, calendarStatus | ○ | phone window UX |
| **goals** | ● | ✓ | ✓ | deadlines | goalsStatus, goalsPathNodes | ✓ | link tasks ↔ goals |
| **coach** | ● | ✓ | ✓ | ○ | coach metrics | ○ | RAG over notes |
| **canvas** | ● | ✓ | ✓ | ○ | canvasStatus | ○ | promote via context menu |
| **pages** | ● | templates | ○ | ○ | pages | ○ | more templates |
| **reviews** | ● | ✓ | ✓ | Sunday | reviewStatus | ✓ | guided wizard polish |
| **opportunities** | ● | ✓ | ✓ | weekly apply | opportunitiesStatus | ✓ | pipeline stages |
| **project** | ● | ✓ | ✓ | ○ | projectStats | ○ | milestone sessions |
| **curriculum** | ● | ✓ | ✓ | ○ | curriculumFocus, curriculumPathNodes | ✓ | time-based progress |
| **academics** | ● | ✓ | ✓ (exam countdown) | assignments | academicsStatus, studyStatus | ✓ | study hub + syllabus map |
| **arena** | ● | ✓ | ✓ | ○ | arenaStatus | ○ | live contest mode |
| **inbox** | ● | ✓ | ✓ | ○ | inboxStatus | capture | triage → task rules |
| **reminders** | ● | ✓ | ✓ | due today | remindersStatus | ✓ | desktop sync test |
| **trackers** | ● | ✓ | ✓ | habits due | trackersStatus | ✓ | custom charts |
| **journal** | ● | ✓ | ✓ | ○ | journalStatus | ○ | mood trends |
| **ideas** | ● | ✓ | ✓ | ○ | ideasStatus | ○ | promote → task/goal |
| **documents** | ● | ✓ | ✓ | expiry | documentsStatus, blob vault | ○ | preview in-app |
| **vault** | ● | ✓ | ✓ | ○ | vaultStatus | ○ | Argon2 upgrade |
| **identity** | ● | ✓ | ✓ | ○ | identityStatus | ○ | review diffs |
| **analytics** | ● | ✓ | ✓ | ○ | analyticsStatus | ○ | export PNG |
| **settings** | ● | ○ | ○ | ○ | sync | ○ | onboarding wizard |
| **kanban** | ● | ✓ | ✓ | WIP limit | kanbanStatus | ✓ | drag-drop polish |
| **people** | ● | ✓ | ✓ | stale contacts | peopleStatus | ○ | CRM follow-ups |
| **pipeline** | ● | ✓ | ✓ | ○ | pipelineStatus | ○ | stage drag-drop |
| **resources** | ● | ✓ | ✓ | ○ | resourcesStatus | ○ | link to sections |
| **sections** | ● | ✓ | ✓ | ○ | sectionsStatus | ○ | field types++ |
| **matrix/horizon/history/focus** | ● | ✓ | ✓ | varies | status helpers | ✓ | cross-link polish |
| **section** (custom) | ◐ | custom | ○ | ○ | sectionById | ○ | field types++ |

---

## 7. Section playbooks (extreme detail)

### 7.1 Flute → Fitness-level

**Domain additions:**
- `fluteSessions[]`, `activeFluteSession`, `fluteRecordings[]` (blob audio optional later)
- `Store.fluteStats()`, `fluteWeekStatus()`, `fluteRecordingStatus()`

**UI:**
- Tabs: Overview | Songs | Practice | History
- Hero: “20 min today” / session in progress / “Record yourself Saturday”
- Songs tab: status pills `learning | playable | recorded` (data exists — surface better)
- Practice tab: timer + song picker + `completeFluteSession`
- History: minutes chart last 8 weeks (`Charts.line`)

**Actions:** `startFluteSession`, `toggleFluteSessionDone`, `completeFluteSession`, `recordFluteTake` (blob)

**Today:** already nudges Saturday — tie to `fluteRecordingStatus()`

**Ritual:** Saturday 19:00 in `reminder-bridge.js` (partially exists)

---

### 7.2 CSE / DSA → Fitness-level

**Already has:** error journal, re-solve queue, weekly topic grid, contest log

**Add:**
- **Tab: Practice** — timed session like workout (problem queue from re-solve + today topic)
- **Hero:** “Today: Binary Search” + Start 90 min block
- **Live session:** checklist of problems for today; `toggleDsaSessionProb`
- **Stats:** accuracy by topic, alone-rate trend (partially there)
- **Arena link:** open Codeforces from today’s contest row

**Store:** `activeDsaSession: { startedAt, problemIds[], done[] }`

---

### 7.3 Nutrition → unified with Fitness/Today

**Already:** `proteinLogged()`, shared banner, meal log

**Add:**
- Hero: calorie + protein rings side by side
- **Meal planner tab** → auto-sum protein into `nutrition.meals` (already has planner)
- Quick-add from `DATA.proteinFoods` on Overview (Fitness already has chips — mirror on Nutrition)
- Water progress widget on Today stats

---

### 7.4 Project → depth

**Add:**
- Milestones from `projectProgress` as checklist hero
- **Session tab:** `activeProjectSession` with task note + timer
- Link milestones to `timeLogs` category `project`
- Ship checklist: deploy, README, demo video fields

---

### 7.5 Opportunities → depth

**Add:**
- Pipeline stages like job pipeline (Spotted → Applied → Result)
- **Weekly hero:** “Apply 1 this week” with `markWeeklyApply` prominent
- Deadline countdown badges (reuse `live-countdown`)
- Link horizon milestones to opportunity rows

---

### 7.6 Calendar → phone-window depth

**Already:** `weeklyBlocks`, apply phone template from preset

**Add:**
- Visual **now line** on week view
- Color-coded block types (phone / deep work / workout)
- Click block → edit modal (partially exists for one-off blocks)
- Today day-runner already reads `weeklyBlocks` — keep in sync

---

### 7.7 Journal → depth

**Add:**
- Mood series chart (data in `dailyLog.mood`)
- Prompt rotation from `DATA.journalPrompts`
- Search journal text in `Store.search`
- Weekly review auto-pull last 7 journal snippets into Reviews

---

### 7.8 Academics → depth

**Add:**
- Hero: next assignment due + exam countdown
- Attendance ring per subject (`attendancePct` exists)
- Syllabus units as expandable checklist (inline toggle `unit.done`)
- Link assignments to Today top-3

---

### 7.9 Coach → depth

**Already:** Ollama prompt with metrics

**Add:**
- Structured context blocks: fitness stats, DSA topic, overdue rituals
- Quick buttons: “Plan my week”, “Sunday review”, “Am I on track for P preset?”
- Save coach threads locally (`coachThreads[]`) — optional

---

### 7.10 Custom sections → depth

**Path:** User-defined modules via `customSections[]`

**Upgrade:**
- Field types: date, select, checkbox, relation
- Per-section default view: list / log / kanban
- Export section as JSON

---

## 8. Today, Coach, Desktop, and rituals

### 8.1 Today integration checklist

For any section `X`:

- [ ] `Store` helper returns `{ due, overdue, doneThisPeriod }`
- [ ] `todayNudgesHtml()` includes conditional nudge
- [ ] `todayDayRunnerHtml()` includes one row OR deep link
- [ ] `DATA.successMetrics` or `metricCount()` updated if global scoreboard
- [ ] Hash route works: `#/x`

### 8.2 Coach context

In `askCoach` system prompt (`app.js`), append derived stats when present:

```javascript
`Fitness this week: ${Store.fitnessStats().weekSessions} sessions`,
`DSA topic today: ${Store.dsaTopicToday().topic}`,
```

Add one line per deep module.

### 8.3 Desktop reminders

`js/reminder-bridge.js` builds snapshot from:

1. `Store.remindersDueOn(today)`
2. Ritual extras (photo, flute, Sunday review, subscriptions)

Any new ritual **must** get a row here + Settings toggle respect (`settings.notifications`).

### 8.4 Preset pack

`js/presets.js` → `Store.applyPreset()` merges without wiping logs.

When adding depth, add **template data** (blocks, reminders, routines) to preset — not fake logs.

---

## 9. Testing & verification checklist

### Automated

```bash
node tools/test.js
```

Must stay **54+ pass**, all views render empty + seeded.

### Manual per section

- [ ] Open section with **empty state** — no console errors
- [ ] Add one item — persists after reload
- [ ] Edit + delete works
- [ ] Today nudge appears when due
- [ ] `#/section` loads correctly
- [ ] Search finds new item
- [ ] Desktop: reminder fires at test time (optional)
- [ ] Export JSON includes new fields

### Regression traps

- Forgetting `esc()` on user text → XSS in innerHTML
- Action missing in `Actions` → click does nothing
- Tab state in `UI` not reset → wrong sub-tab after nav
- Blob field still in JSON → export huge; use `blobId`
- `render()` without `bind()` → camera/timer/file inputs dead

---

## 10. Leftover backlog (P0/P1)

| Item | Status | Notes |
|------|--------|-------|
| Blob vault migration | ✅ | `migrateProgressPhotosToBlob()` on startup |
| Tauri updater signing | ⬜ | needs key + endpoints |
| OS-level reminders when quit | ⬜ | Task Scheduler / launch agent |
| Preset depth (curriculum seed) | ⬜ | extend `presets.js` |
| Android QA | ⬜ | Capacitor parity |
| Recurring tasks | ⬜ | P1 |
| Canvas → task promote | ⬜ | P1 |
| Section depth (this doc) | ✅ | you execute per §7 |

---

## Quick reference — minimum viable depth sprint

**One section in one day:**

1. Add 1 array + 1 helper in `store.js`
2. Add hero + 1 tab in `views.*.js`
3. Add 3 actions in `app.js`
4. Add 1 Today nudge
5. Run `node tools/test.js`
6. `npm run build` if shipping desktop

Copy Fitness. Ship loops, not layouts.

---

## 11. Creative layer

Structural depth (§1–10) gets you **working loops**. The **experience layer** adds delight without breaking offline-first rules:

| Concern | Doc |
|---------|-----|
| Motion, sound, WebGL + **disable toggles** | [SECTION_EXPERIENCE.md §1](SECTION_EXPERIENCE.md#1-global-experience-engine) |
| Duolingo map, Spotify sheet, card tray | [SECTION_EXPERIENCE.md §2](SECTION_EXPERIENCE.md#2-reusable-ux-metaphors) |
| Store more data (blobs, archive, quotas) | [SECTION_EXPERIENCE.md §3](SECTION_EXPERIENCE.md#3-storage--data-capacity) |
| Flute full spec (your example) | [SECTION_EXPERIENCE.md §4](SECTION_EXPERIENCE.md#4-flute--full-creative-spec) |
| Every nav section ideas | [SECTION_EXPERIENCE.md §5](SECTION_EXPERIENCE.md#5-every-section--creative-catalog) |

Build **Flute first** as the reference — then copy `pathMap` + `detailSheet` to CSE, Curriculum, Academics.

---

*See also: [SECTION_EXPERIENCE.md](SECTION_EXPERIENCE.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [MASTER_PLAN.md](MASTER_PLAN.md) §10–11 · [DESKTOP.md](DESKTOP.md)*
