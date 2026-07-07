# L — Section experience & creative depth

> **Companion to [SECTION_DEPTH.md](SECTION_DEPTH.md).**  
> That doc covers *working loops* (Store, Today, rituals). **This doc** covers *feel*: graphics, motion, optional WebGL, sounds, scrollable maps, Spotify-style detail sheets, tray animations — plus **how to turn it all off**, and **how to store more data**.

---

## Table of contents

1. [Global experience engine (motion · sound · GL)](#1-global-experience-engine)
2. [Reusable UX metaphors (copy-paste patterns)](#2-reusable-ux-metaphors)
3. [Storage & data capacity](#3-storage--data-capacity)
4. [Flute — full creative spec (your example)](#4-flute--full-creative-spec)
5. [Every section — creative catalog](#5-every-section--creative-catalog)
6. [Implementation priority & file map](#6-implementation-priority--file-map)

---

## 1. Global experience engine

Every section can opt into rich visuals. **One Settings panel turns it off globally** or per section.

### 1.1 Settings shape

Add to `store.js` → `settings.experience`:

```javascript
experience: {
  motion: true,           // CSS transitions, card trays, map scroll
  sound: true,            // UI feedback sounds
  ambient: false,         // optional loop per section (off by default)
  webgl: false,           // GPU backgrounds / particles (off by default)
  reducedMotion: false,   // user override; also honor prefers-reduced-motion
  haptics: true,          // navigator.vibrate on mobile where supported
  sectionOverrides: {     // e.g. { flute: { webgl: true, sound: true } }
    flute: { motion: true, sound: true },
    fitness: { motion: true, sound: false },
  },
}
```

**Settings UI** (`views.more.js` → Settings card):

| Toggle | Label | Effect when off |
|--------|-------|-----------------|
| Motion | Animations & transitions | Instant state changes; no tray slide, no map parallax |
| Sound | UI sounds | Silent toasts; no completion chimes |
| Ambient | Section ambient loops | No background audio |
| WebGL | GPU effects | Fallback to static CSS gradients only |
| Reduce motion | Force minimal | Same as `prefers-reduced-motion: reduce` |

Respect system preference automatically:

```javascript
function experienceOn(key, section) {
  const ex = Store.get().settings?.experience || {};
  if (ex.reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const sec = ex.sectionOverrides?.[section];
  if (sec && sec[key] === false) return false;
  if (sec && sec[key] === true) return true;
  return ex[key] !== false;
}
```

Expose as `Store.experienceOn("motion", "flute")` in `store.js`.

### 1.2 Motion system (CSS-first, no framework)

**File:** `js/experience.js` + `styles-experience.css`

| Token | Use |
|-------|-----|
| `--motion-duration: 280ms` | Default transition |
| `--motion-ease: cubic-bezier(0.22, 1, 0.36, 1)` | Snappy ease-out |
| `.motion-off` on `#app` | Zero duration when user disables |

Patterns:

- **Card tray enter:** `transform: translateY(24px) scale(0.96)` → `none` + stagger `animation-delay: calc(var(--i) * 40ms)`
- **Map node unlock:** scale pulse + gold ring (Duolingo-style)
- **Sheet slide-up:** Spotify detail panel from bottom (`transform: translateY(100%)` → `0`)
- **Hero morph:** cross-fade between hero states (idle → session active)
- **Progress ring:** SVG `stroke-dashoffset` animate (already in Fitness)

Never block interaction on animation end — use `transitionend` only for polish, not gating saves.

### 1.3 Sound system (tiny, optional, local)

**File:** `js/sounds.js` — Web Audio API procedural tones (no MP3 bundle bloat).

```javascript
const Sounds = {
  enabled() { return Store.experienceOn("sound"); },
  tap() { /* 80ms sine 440Hz */ },
  success() { /* ascending triad */ },
  complete() { /* Fitness/Flute session done */ },
  unlock() { /* roadmap node mastered */ },
  nudge() { /* Today ritual due */ },
  error() { /* soft thud */ },
};
```

Rules:

- Max **6** sound primitives app-wide; sections pick from the palette
- Volume cap ~0.15; respect `document.hidden` (no sound when tab backgrounded unless ritual notification)
- **Mute** duplicates the Motion toggle row in Settings
- Desktop: optional link to system notification sound instead of Web Audio for reminders

### 1.4 WebGL / canvas layer (optional per section)

**File:** `js/gl-backdrop.js` — single shared `<canvas id="gl-backdrop">` behind main content, `pointer-events: none`.

| Section | GL idea | Fallback |
|---------|---------|----------|
| Flute | Soft particle “breath” lines rising | CSS gradient `.flute-bg` |
| Fitness | Heart-rate pulse grid | Static ring SVG |
| CSE | Matrix rain (subtle, low opacity) | Dark grid CSS |
| Finance | Coin scatter on net-worth up | Green accent flash |
| Canvas | Already has 2D — keep separate | — |

Implementation sketch:

- Use **regl** or raw WebGL2 — lazy-load only when `experienceOn("webgl")`
- Pause `requestAnimationFrame` when section hidden or tab inactive
- **One** GL context for the app; swap shaders by `currentView`

### 1.5 Accessibility contract

- All motion/sound/GL **off** when Reduce motion enabled
- Map and tray remain **keyboard navigable** (arrow keys, Enter to open detail sheet)
- Sounds never required to complete a task
- High contrast mode unaffected — animations don't replace color meaning

---

## 2. Reusable UX metaphors

Build these once in `js/components/` (or `js/experience.js` helpers), reuse everywhere.

### 2.1 Duolingo-style path map (`C.pathMap`)

Scrollable horizontal/vertical SVG or div grid:

```
    ○───○───★───○───🏆
         \     /
          ○───○
```

**Data model (generic):**

```javascript
pathNodes: [
  { id, title, icon, x, y, status: "locked"|"available"|"current"|"mastered",
    schedule: { daysOfWeek: [1,3,5], minutes: 20 },  // which days to practice
    resources: [{ type: "link"|"file"|"note", title, url?, blobId?, text? }],
    personalNotes: "",
    parentId?, order }
]
```

**Interactions:**

- Pan/zoom: CSS scroll-snap + drag (touch) or click-drag on desktop
- Tap node → **detail sheet** (Spotify pattern below)
- Long-press node → quick “Mark done today”
- `current` node pulses; `mastered` shows check + optional confetti (if motion on)
- Import path from preset or `DATA.fluteStages` → auto-layout algorithm (simple grid + bezier connectors)

**Internet refs:** Duolingo skill tree, Khan Academy mastery map, Brilliant course path, Codecademy streak path.

### 2.2 Spotify-style detail sheet (`C.detailSheet`)

Bottom sheet (mobile) or right drawer (desktop) when tapping a topic/album/song/node:

```
┌─────────────────────────────────────┐
│  [cover / icon]   Breath Control    │
│  Phase 1 · 20 min · Mon Wed Fri     │
├─────────────────────────────────────┤
│  Resources                          │
│  + Add link  + Add file  + Note     │
│  · YouTube: Long tones exercise     │
│  · PDF: fingering chart (blob)        │
├─────────────────────────────────────┤
│  Personal notes                     │
│  [textarea — autosave on blur]      │
├─────────────────────────────────────┤
│  Schedule on calendar               │
│  [S][M][T][W][T][F][S] pill toggles │
│  Default session: [20] min          │
├─────────────────────────────────────┤
│  [ Start practice ]  [ Mark mastered ]│
└─────────────────────────────────────┘
```

**Actions:** `openDetailSheet(type, id)`, `saveDetailNotes`, `addDetailResource`, `setNodeSchedule`.

Autosave notes to `pathNodes[].personalNotes` — no Save button required.

### 2.3 Card tray carousel (`C.cardTray`)

Horizontal scroll of tilted cards (Apple Wallet / Tinder-deck lite):

- Used for: course list, song library, opportunity cards, flashcard decks
- Enter animation: cards fly in from bottom with stagger
- `data-action="pickTrayCard"` sets active item and opens detail sheet
- Snap to center card on scroll

### 2.4 Timeline river

Vertical flowing timeline for History tabs — sessions as nodes on a river (Git graph meets habit calendar).

### 2.5 Live session overlay

Full-width focus mode (Fitness workout, Flute practice, DSA timer):

- Dim sidebar; big timer; checklist; optional GL breath effect
- Exit restores previous tab

### 2.6 Ritual countdown badge

Reusable component — Friday photo, Saturday flute recording, subscription due — with live countdown (`live-countdown` class already used elsewhere).

---

## 3. Storage & data capacity

Users hit limits when JSON state holds base64 photos, long logs, and canvas graphs. **Separate hot JSON from cold blobs.**

### 3.1 Three-tier storage

| Tier | Engine | Holds | Limit strategy |
|------|--------|-------|----------------|
| **Hot state** | IndexedDB `lifeOS.v1` | Text, ids, metadata, `blobId` refs, trimmed logs | Canvas excluded; blobs stripped on save |
| **Canvas** | IndexedDB `lifeOS.canvas` | Idea canvas nodes/edges/view | Separate key — large graphs don't bloat hot JSON |
| **Cold archive** | IndexedDB `lifeOS.cold` | Overflow DSA/flute/focus logs | Auto-archive when hot arrays exceed limits |
| **Blob vault** | IndexedDB `blobs` | Photos, PDFs, recordings | Per-file cap; `blobId` in hot state only |

**Export:** `l-os-v2` = `{ format, hot, canvas, cold, exportedAt }`. Settings storage meter shows hot / canvas / cold / blobs separately.

**Shipped migrations:** `migrateProgressPhotosToBlob()`, `migrateDocumentsToBlob()` on app init.

### 3.2 Rules to increase effective capacity

1. **Never store base64 in JSON** — migrate to `blobId` (progress photos already do this)
2. **Append-only logs with rotation** — e.g. keep last 500 `fluteLog` rows in hot state; older → `archive/flute-2026.json` via export
3. **Deduplicate blobs** — hash file content; reuse `blobId` if same bytes
4. **Compress exports** — optional `.json.gz` on desktop backup
5. **Cloud sync** — PocketBase holds ciphertext; device keeps lean state
6. **Settings → Storage panel** (add to Settings):

```
Storage used: 12.4 MB / ~50 MB (browser quota)
  JSON state:    1.2 MB
  Blob vault:   11.1 MB  [Manage blobs]
  Snapshots:     0.1 MB
  [Archive logs older than 90 days]
  [Move blobs to backup folder] (desktop)
```

7. **Per-section quotas** — warn at 80%: “Flute recordings using 40 MB — delete old takes?”
8. **Audio takes** — Opus/WebM via `MediaRecorder`; store blob only, waveform preview as tiny JSON array (100 floats max)

### 3.3 Desktop (Tauri) extras

- `pickBackupFolder` → nightly copy of export + blob manifest
- Optional SQLite sidecar for unlimited logs (P2) while UI reads through Store adapter
- File system attachments: store **path** on desktop instead of blob when user picks file

### 3.4 Request persistent storage

```javascript
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist(); // reduces eviction on mobile/desktop PWA
}
```

Show `navigator.storage.estimate()` in Settings.

---

## 4. Flute — full creative spec

**Goal:** Transform Flute from log + list into a **music-learning app inside L** — course tray, Duolingo map, Spotify topic sheets, schedule by weekday, recordings, all toggleable.

### 4.1 Tabs

| Tab | Metaphor | Primary UI |
|-----|----------|------------|
| **Overview** | Dashboard | Hero + stats + “Continue path” |
| **Path** | Duolingo map | Scrollable `pathMap` from curriculum |
| **Library** | Spotify | Card tray of songs + detail sheets |
| **Practice** | Fitness session | Live timer + metronome + checklist |
| **History** | Timeline river | Minutes chart + recording gallery |

### 4.2 Domain model (extend `store.js`)

```javascript
flutePath: [],           // pathNodes — subtopics with x,y, status, schedule, resources, notes
fluteSessions: [],       // { id, date, startedAt, endedAt, nodeId?, songId?, minutes }
activeFluteSession: null,
fluteRecordings: [],     // { id, date, weekFriday, blobId, durationSec, songId?, note }
fluteSongs: [],          // existing + coverColor, resources[], notes, difficulty
fluteLog: [],            // keep for quick log backward compat
fluteSettings: {         // section-local prefs
  metronomeBpm: 72,
  defaultMinutes: 20,
  saturdayRecordHour: 19,
}
```

Helpers: `fluteStats()`, `flutePathCurrent()`, `fluteRecordingStatus()`, `fluteScheduleForDow(dow)`, `fluteNodeById(id)`.

Seed `flutePath` from expanded `DATA.fluteStages` → 12–20 nodes with default positions.

### 4.3 Path map — subtopic scheduling

Each node has:

```javascript
schedule: {
  daysOfWeek: [1, 3, 5],  // Mon Wed Fri
  minutes: 20,
  optional: false,
}
```

**UI:** In detail sheet, day pills toggle which days this subtopic appears on Today + week bar.

**Today integration:** If today is Wed and node “Scales — Sa Re Ga” is scheduled → nudge: “Flute: Scales (20 min)”.

**Calendar integration:** Optional ghost blocks on `weeklyBlocks` when user taps “Add to calendar template”.

### 4.4 Library — Spotify-style songs

Each `fluteSong`:

- Row in tray: gradient `coverColor`, title, status pill (`learning` / `playable` / `recorded`)
- Tap → detail sheet: resources (YouTube links, PDF fingering), personal notes, “Practice this song” button
- **Recorded** status requires linked `fluteRecording` blob or marks manual

### 4.5 Course list tray animation

On **Library** or **Path** tab first open:

1. If `experienceOn("motion")`: cards enter with stagger (`--i` index)
2. If off: instant render
3. Horizontal scroll; center card scales 1.05

Sound: soft `tap` on card select; `unlock` when node → mastered.

### 4.6 Practice session (Fitness clone)

```
activeFluteSession: {
  id, startedAt, nodeId?, songId?,
  targetMinutes: 20,
  checklist: [{ id, label, done }]  // e.g. warm-up, scales, piece
}
```

- Metronome toggle (Web Audio click at BPM)
- Elapsed timer (reuse `paintFitElapsed` pattern)
- Optional GL: breath particles speed with held note (P2 — mic input)
- Complete → push `fluteSessions`, update node progress, `Sounds.complete()`

### 4.7 Saturday recording ritual

- Same pattern as Fitness Friday photo: badge due/overdue/done
- `MediaRecorder` → `BlobStore` → `fluteRecordings[].blobId`
- Waveform thumb in gallery (canvas draw from decoded audio)
- Reminder: `reminder-bridge.js` already has `ritual-flute`

### 4.8 Visual & audio identity

| Element | Treatment |
|---------|-----------|
| Color accent | Teal / bamboo green `--flute-accent` |
| Icons | Custom SVG per path node (breath, scale, song, trophy) |
| GL backdrop | Rising breath particles (optional) |
| Sounds | Gentle bamboo tap, success chime on mastered node |
| Motion | Map scroll parallax; card tray stagger |

All gated by `settings.experience`.

### 4.9 Internet feature mashup (Flute)

| Source app | Feature to steal |
|------------|------------------|
| **Duolingo** | Path map, locked/next/mastered, streak flame on hero |
| **Spotify** | Detail sheet, library grid, “now playing” practice bar |
| **Simply Piano / Yousician** | Listen-back score, tempo slider (P2) |
| **Anki** | Spaced repetition for finger drills (node due date) |
| **SoundCloud** | Recording takes with timestamp comments |
| **Notion** | Resources list under each topic |
| **Apple Music** | Lyrics-style scroll for sheet music links |

### 4.10 Files to touch

| File | Work |
|------|------|
| `js/views.flute.js` | New file — split from `views.js` |
| `js/store.js` | Models + helpers |
| `js/data.js` | Expand stages → path nodes |
| `js/app.js` | Actions + `fluteBind()` |
| `js/experience.js` | pathMap, detailSheet, cardTray render helpers |
| `js/sounds.js` | Audio primitives |
| `styles.css` | `.flute-*`, `.path-map`, `.detail-sheet` |
| `styles-experience.css` | Motion keyframes |

---

## 5. Every section — creative catalog

For each: **Visual / Motion / Sound / Signature interaction / Data expansion / Internet inspirations / Off switch behavior**.

---

### Today

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Sunrise gradient hero; day arc showing hours left; focus orb that shrinks as day progresses |
| **Motion** | Nudges slide in at load; checking habit tile pops |
| **Sound** | Soft morning chime on first open; `success` on all habits done |
| **Interaction** | **Mission control** — drag reorder top-3; swipe nudge away (snooze) |
| **Data** | `todayLayout` user blocks; snoozed nudges with expiry |
| **Inspired by** | Sunsama, Structured, Apple Stand rings, Todoist Karma |
| **Off** | Static list, no chime |

---

### Inbox

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Stack of paper cards; unread glow |
| **Motion** | Tray fly-in per capture; archive swipe |
| **Sound** | Paper shuffle on triage |
| **Interaction** | **Triage mode** — one card fullscreen, keyboard 1/2/3 (task / idea / delete) |
| **Data** | Rules engine: if text contains `#finance` → tag |
| **Inspired by** | GTD OmniFocus quick capture, Superhuman triage |
| **Off** | Plain list |

---

### Calendar

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Week grid with **now line**; block types color-coded (phone / deep / workout) |
| **Motion** | Smooth scroll to now; block resize drag |
| **Sound** | Tick on block start (optional) |
| **Interaction** | Drag block → edit; pinch week/month; **heatmap** month view |
| **Data** | Recurring blocks RRULE; link block → live session |
| **Inspired by** | Google Calendar, Fantastical, Reclaim.ai, Cal.com |
| **Off** | Static grid, no tick |

---

### Goals

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Goal **tree** or mountain summit map |
| **Motion** | Progress bar fill on milestone check |
| **Sound** | Summit `unlock` when milestone hit |
| **Interaction** | Link tasks ↔ goals; OKR drill-down sheet |
| **Data** | `goals[].pathNodes` reuse Duolingo map component |
| **Inspired by** | Notion OKR, Linear milestones, Strides |
| **Off** | List + progress bars only |

---

### Matrix (Eisenhower)

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Four quadrants with gravity — urgent pulls toward center |
| **Motion** | Drag card between quadrants with physics snap |
| **Sound** | Drop `tap` on quadrant change |
| **Interaction** | Auto-classify suggestions from due dates |
| **Inspired by** | Eisenhower.me, Things 3 headings |
| **Off** | Instant drag, no physics |

---

### Horizon

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Horizontal **timeline zoom** (1y / 3y / 10y) |
| **Motion** | Parallax layers (near = months, far = years) |
| **Interaction** | Milestone orbs on timeline; tap → detail sheet |
| **Inspired by** | Futurism boards, Miro timeline, Apple Time Machine scrubber |
| **Off** | Static timeline |

---

### Reminders

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Alarm clock row; overdue pulse border |
| **Motion** | Shake animation on overdue (if motion on) |
| **Sound** | Custom tone per reminder type |
| **Interaction** | Natural language quick add (“tomorrow 9am call mom”) |
| **Data** | Link to desktop scheduler when app quit |
| **Inspired by** | iOS Reminders, Due app nagging |
| **Off** | OS notification only |

---

### Pages

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Notion-style page cards with template icons |
| **Motion** | Template picker tray animation |
| **Interaction** | Kanban / People / Pipeline as templates; inline databases |
| **Inspired by** | Notion, Coda, Anytype |
| **Off** | Plain template list |

---

### Coach

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Chat bubbles + **context chips** (fitness, DSA, flute stats) |
| **Motion** | Typing indicator pulse |
| **Sound** | Subtle receive ping |
| **Interaction** | Quick prompts tray; save threads; voice input (P2) |
| **Inspired by** | ChatGPT, Pi, Apple Fitness summaries |
| **Off** | Text-only chat |

---

### Focus & Time

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Pomodoro ring fullscreen; forest-growing tree (Focus Keeper style) |
| **Motion** | Ring countdown SVG animate |
| **Sound** | Optional tick last 10s; break bell |
| **Interaction** | Link session → project/timeLog category |
| **Inspired by** | Forest, Toggl, Flow Club |
| **Off** | Numeric timer only |

---

### Academics

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Exam countdown** hero; subject color tabs |
| **Motion** | Syllabus checklist confetti on unit done |
| **Interaction** | Syllabus as path map; assignment → Today top-3 |
| **Data** | Grade calculator; attendance rings per subject |
| **Inspired by** | Notion student dashboard, MyStudyLife, Gradescope |
| **Off** | Tables and lists |

---

### CSE / DSA

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Topic path map** (LeetCode-style graph); difficulty heatmap |
| **Motion** | Card tray of problems; solve animation |
| **Sound** | `complete` on session done |
| **Interaction** | **Timed practice session** (Fitness pattern); re-solve queue as playlist |
| **Data** | `activeDsaSession`; topic streak; error journal tags |
| **Inspired by** | LeetCode, Anki, Brilliant, Codeforces, NeetCode roadmap |
| **Off** | Plain problem list |

---

### Curriculum

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Semester **river**; course cards tray |
| **Motion** | Unlock course when prereqs met |
| **Interaction** | Duolingo map per course week; link to Academics syllabus |
| **Inspired by** | Coursera progress, university degree audit PDF as interactive map |
| **Off** | Progress bars |

---

### Project

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Ship **kanban** + milestone mountain |
| **Motion** | Deploy checklist fireworks on ship |
| **Interaction** | Live project session timer; README preview |
| **Inspired by** | Linear, GitHub Projects, Ship faster culture |
| **Off** | Checklist only |

---

### Opportunities

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Pipeline swimlanes; card tray by status |
| **Motion** | Drag stage → slide column |
| **Interaction** | Deadline countdown badges; weekly “apply 1” hero |
| **Inspired by** | Huntr, Teal, Notion job tracker |
| **Off** | Static columns |

---

### Arena (contests)

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Contest **calendar grid**; rating graph |
| **Motion** | Rating up green flash |
| **Interaction** | Live contest mode: checklist + countdown to end |
| **Inspired by** | Codeforces, AtCoder, CS:GO match day |
| **Off** | Log table |

---

### Fitness

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Already deep — add **PR graph**, muscle heatmap body SVG |
| **Motion** | Rest timer between sets pulse |
| **Sound** | Rest timer beep; set complete tap |
| **GL** | Optional heartbeat grid backdrop |
| **Inspired by** | Strong app, Apple Fitness+, Hevy |
| **Off** | Current UI without beeps/GL |

---

### Nutrition

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Dual rings calories + protein; meal photo thumbs |
| **Motion** | Quick-add protein chips bounce |
| **Interaction** | Meal planner → grocery list merge; barcode scan (P2) |
| **Inspired by** | MyFitnessPal, MacroFactor, Mealime |
| **Off** | Numbers only |

---

### Flute

See **[§4 full spec](#4-flute--full-creative-spec)** — the reference implementation for other creative sections.

---

### Trackers

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Custom tracker **dashboard tiles**; sparklines |
| **Motion** | Streak flame grow with count |
| **Interaction** | Builder UI: pick icon, color, chart type |
| **Inspired by** | Exist.io, Loop Habit Tracker, Gyroscope |
| **Off** | Simple log |

---

### Finance

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Net worth **line chart** hero; subscription vampire cards |
| **Motion** | Coin scatter on income log (GL optional) |
| **Sound** | Cash register subtle (optional, off by default) |
| **Interaction** | Budget envelopes; recurring rules; “can I afford this” calculator |
| **Inspired by** | YNAB, Monarch, Copilot Money |
| **Off** | Tables only |

---

### Journal

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Mood **color wash** on entry; prompt card deck |
| **Motion** | Page turn transition between days |
| **Sound** | Soft pencil scratch (very quiet, off by default) |
| **Interaction** | Prompt rotation; mood chart; link to Reviews |
| **Inspired by** | Day One, Reflectly, 750words |
| **Off** | Plain textarea |

---

### Ideas

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Bubble cluster** by tag; size = priority |
| **Motion** | New idea pop-in |
| **Interaction** | Promote to project / canvas node one tap |
| **Inspired by** | Milanote, Apple Freeform, Roam backlinks |
| **Off** | List |

---

### Idea Canvas

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Already infinite canvas — add **minimap**, node icons |
| **Motion** | Smooth pan/zoom (existing); edge draw animate |
| **Interaction** | Promote node → task; templates tray |
| **Inspired by** | FigJam, Obsidian Canvas, tldraw |
| **Off** | Instant edges |

---

### Resources

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Shelf** metaphor with categories; favicon grid |
| **Motion** | Card tray by tag |
| **Interaction** | Same detail sheet as Flute resources; full-text search |
| **Inspired by** | Raindrop.io, Pocket, Are.na |
| **Off** | Link list |

---

### Vault

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Locked drawer animation; blur overlay |
| **Motion** | Unlock vault door slide (short) |
| **Interaction** | Argon2 upgrade; per-item reveal timeout |
| **Inspired by** | 1Password, Bitwarden |
| **Off** | Instant unlock, no door |

---

### Documents

| Dimension | Ideas |
|-----------|-------|
| **Visual** | File grid with previews; tag pills |
| **Motion** | Upload progress bar |
| **Interaction** | All files → blob vault; OCR search (P2) |
| **Inspired by** | Google Drive, DEVONthink |
| **Off** | Filename list |

---

### Sections (custom)

| Dimension | Ideas |
|-----------|-------|
| **Visual** | User picks template: list / log / kanban / **path map** |
| **Motion** | Template-specific |
| **Interaction** | Field types; export section JSON; optional experience override per section |
| **Inspired by** | Notion databases, Airtable |
| **Off** | Plain CRUD |

---

### Identity

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Wheel of life** animated radar chart |
| **Motion** | Radar morph on slider change |
| **Interaction** | Quarterly diff view; link values → goals |
| **Inspired by** | Wheel of Life coaching, Values clarification exercises |
| **Off** | Static chart |

---

### Reviews

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Weekly **wizard** fullscreen; score gauges |
| **Motion** | Step slide transitions |
| **Sound** | Gentle gong on review complete |
| **Interaction** | Auto-pull journal + stats; Sunday ritual link |
| **Inspired by** | Coach.me weekly review, Roam morning pages |
| **Off** | Single form |

---

### Analytics

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Cross-domain **dashboard**; correlation hints |
| **Motion** | Chart draw-on |
| **Interaction** | Export PNG; compare weeks |
| **Inspired by** | Gyroscope, Exist correlations, Apple Health trends |
| **Off** | Instant charts |

---

### History

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Git-style** day graph; click day → snapshot |
| **Motion** | Horizontal scrub through time |
| **Interaction** | Diff two days; restore partial domain |
| **Inspired by** | GitHub contribution graph, Timehop |
| **Off** | Day list |

---

### Settings

| Dimension | Ideas |
|-----------|-------|
| **Visual** | **Experience** card (motion/sound/GL toggles); storage meter |
| **Interaction** | Per-section experience overrides; export experience preset |
| **Inspired by** | iOS Accessibility, Steam settings |
| **Off** | — |

---

### Weekly Review (`review` view in views.js)

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Scorecard grid workouts / DSA / flute |
| **Interaction** | Merge into Reviews wizard |
| **Inspired by** | Already partially built — unify with Reviews |

---

### Kanban / People / Pipeline (via Pages)

| Dimension | Ideas |
|-----------|-------|
| **Visual** | Native column drag; avatar stacks for People |
| **Motion** | Card drag ghost |
| **Inspired by** | Trello, Pipedrive, Folk CRM |
| **Off** | Instant column change |

---

## 6. Implementation priority & file map

### Phase A — Foundation (1–2 days)

| Task | File |
|------|------|
| `settings.experience` + Settings toggles | `store.js`, `views.more.js`, `app.js` |
| `Store.experienceOn()` | `store.js` |
| `Sounds` module | `js/sounds.js` |
| Motion CSS + `.motion-off` | `styles-experience.css`, `index.html` link |
| Storage meter in Settings | `storage.js`, `blob-store.js` size estimate |

### Phase B — Shared components (2–3 days)

| Task | File |
|------|------|
| `C.pathMap()`, `C.detailSheet()`, `C.cardTray()` | `js/experience.js` |
| Wire sounds to existing toasts/completions | `app.js` |

### Phase C — Flute reference section (3–5 days)

Full §4 spec — proves all metaphors work together.

### Phase D — Roll to other sections (ongoing)

**Status: complete** — all nav sections use `Exp.wrap` + at least one metaphor (backdrop, path map, card tray, detail sheet, timeline, pomodoro ring, or motion class). Reference implementations:

| Section | Metaphors |
|---------|-----------|
| Flute | path map, library tray, detail sheet, GL breath |
| CSE | path map, timed session, detail sheet, matrix GL |
| Curriculum | path map |
| Academics | syllabus path map, detail sheet |
| Nutrition | protein card tray, dual rings |
| Goals | milestone path map |
| Finance | subscription card tray, coin GL |
| Focus | pomodoro ring |
| History | timeline river + heatmap |
| Horizon | parallax timeline |
| Documents | file grid + blob vault |
| Reviews | wizard steps + completion chime |
| + all others | GL backdrop + section-specific motion |

Priority order by impact (done):

1. **CSE** — path map + timed session (same engine as Flute)
2. **Curriculum** — reuse path map
3. **Academics** — syllabus nodes + detail sheets
4. **Nutrition** — rings + tray
5. **Goals** — milestone map

### New files summary

```
js/experience.js      — pathMap, detailSheet, cardTray, experienceOn wrapper
js/sounds.js          — Web Audio primitives
js/views.flute.js     — Flute tabs + all subviews
styles-experience.css — keyframes, reduced-motion, sheet, map
```

### Testing

- `node tools/test.js` after each section
- Manual: toggle **Motion off** → verify instant UI, no errors
- Manual: toggle **Sound off** → verify silent completions
- Storage: upload 10 photos → meter updates; export JSON stays small (blobId only)

---

## Quick reference — creative + working checklist

When deepening **any** section:

- [ ] Domain model supports **nodes with schedule + resources + notes**
- [ ] At least one **metaphor** (map / tray / sheet / session)
- [ ] **Hero** answers “what now?”
- [ ] **Today** nudge when scheduled
- [ ] **experienceOn** gates motion/sound/GL
- [ ] **Blob vault** for media, not JSON
- [ ] Detail sheet **autosaves** notes
- [ ] Works with motion **off** and sound **off**
- [ ] `node tools/test.js` passes

---

*See also: [SECTION_DEPTH.md](SECTION_DEPTH.md) · [MASTER_PLAN.md](MASTER_PLAN.md) · [ARCHITECTURE.md](ARCHITECTURE.md)*
