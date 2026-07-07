# L — Master Plan

> **One document** for where L is, what's wrong with it honestly, what “production ready” means, what to build next, and the **full 12-week Life Operating System** from `life_operating_system_5ac5c3d7.plan.md` — written for a **general audience** first, with the **P preset** (Pranav) as the integrated life plan.
>
> Sources: conversation audit, `ROADMAP.md`, `ARCHITECTURE.md`, `STATUS.md`, `life_operating_system_5ac5c3d7.plan.md`, shipped code as of July 2026.

---

## Table of contents

1. [What L is today](#1-what-l-is-today)
2. [Honest architecture diagnosis](#2-honest-architecture-diagnosis)
3. [Product diagnosis — breadth vs depth](#3-product-diagnosis--breadth-vs-depth)
4. [“For everyone” vs personal OS](#4-for-everyone-vs-personal-os)
5. [Documentation drift](#5-documentation-drift)
6. [Security production bar](#6-security-production-bar)
7. [Production readiness checklist](#7-production-readiness-checklist)
8. [Recently shipped](#8-recently-shipped)
9. [Recommended build phases (general)](#9-recommended-build-phases-general)
10. [P preset — full Life Operating System (12 weeks)](#10-p-preset--full-life-operating-system-12-weeks)
11. [Master TODO — everything in one list](#11-master-todo--everything-in-one-list)

---

## 1. What L is today

**L** (Life OS) is a **local-first, offline-capable** personal dashboard: tasks, habits, calendar, finance, academics, fitness, journal, canvas, optional cloud sync, Tauri desktop shell, Capacitor Android scaffold.

| Layer | Status |
|-------|--------|
| Web / PWA | ✅ Works; IndexedDB; service worker `los-v25` |
| Desktop (Tauri) | 🟡 Installs; tray, shortcut, backups, mini widget; no auto-update, no background reminders |
| Android | 🟡 Scaffold only |
| Sync (PocketBase) | 🟡 Push/pull + **E2E encryption (LENC1)** + conflict dialog + audit log |
| Tests | ✅ 143 pass · 39 views |

It is **not** a SaaS product. It is **your** data on **your** device, with optional self-hosted sync.

---

## 2. Honest architecture diagnosis

These are structural truths — not insults. They explain why some things feel “almost there” and others feel shallow.

### 2.1 Monolithic state

**What:** One giant JSON object (`Store.get()`) holds almost everything — tasks, finance, fitness, canvas, settings, audit log, progress photos, etc.

**Why it was chosen:** Zero backend, zero ORM, easy export/import, perfect for a solo offline app.

**Where it hurts (mitigated July 2026):**

- ~~Every `Store.update()` re-serializes one giant blob~~ → **split persistence** (see §11 Storage).
- ~~Base64 files in JSON~~ → blob vault (`blobs` IDB store); photos, documents, cool-spot pics use `blobId` refs only.
- ~~Unbounded daily history in hot JSON~~ → `lifeOS.dailyLog` sidecar key.
- Log arrays auto-archive to `lifeOS.cold` when over limits (400 DSA entries, etc.).
- **Still in RAM as one object** (`Store.get()`) so views stay simple — OK for now.
- Cloud sync pushes **`l-os-v2` split payload**, not raw memory — but still one encrypted blob per user (P2: per-collection sync).

**Direction:** ✅ Blob vault + split keys shipped · split sync collections later · CRDT only if multi-user.

### 2.2 No real routing

Navigation is a string variable `current` in `app.js`. No URL hash, no History API, no deep links. Refresh loses your place.

**Direction:** Hash router (`#/today`, `#/fitness`) — ~200 lines, no framework.

### 2.3 String-template UI, full re-render

Views return HTML strings; `#content.innerHTML = …` on every action. Fitness block UI is the depth template.

### 2.4 Global script load order

No bundler; 20+ scripts in fixed order. Docs drift when files split (`views.fitness.js`, `views.pages.js`, etc.).

### 2.5 Sync is last-write-wins

One PocketBase row per user; conflict dialog before overwrite. Fine for one person on 2–3 devices.

---

## 3. Product diagnosis — breadth vs depth

L has **~39 views**. Risk: **breadth without depth** — modules exist but daily use feels like lists unless they get the **Fitness treatment** (hero cards, live session, week bar, capture flows).

| Module | Depth today | What “deep” looks like |
|--------|-------------|-------------------------|
| **Fitness** | ✅ Block UI, routines, live workout, **Friday progress photo** | Template for others |
| **Today** | 🟡 Habits tiles, layout editor | Unified “day runner” |
| **Nutrition** | 🟡 Meal log, planner | Protein-first vegetarian tied to fitness |
| **Academics / CSE** | 🟡 Curriculum, DSA log fields | Error journal UX, today’s DSA topic on Today |
| **Flute** | 🟡 Practice log, songs | Weekly recording reminder |
| **Opportunities** | 🟡 Tracker exists | Sunday hunt ritual + “applied this week” gate |
| **Coach** | 🟡 Ollama prompt | Weekly report from real metrics |

**Rule for depth:** One life lane per month → block UI + 3 daily actions + 1 weekly review hook.

---

## 4. “For everyone” vs personal OS

| Personal OS (P preset) | Generic LifeOS |
|------------------------|----------------|
| 12-week CSE + fitness + flute stack | Empty templates, onboarding |
| GATE curriculum, 4-day split, veg nutrition | Neutral defaults |
| Oni theme, tuned Coach prompts | Theme gallery |
| Max 3 active upgrades enforced by you | Optional frameworks |

**Recommendation:** Core app stays generic. **P preset** = your imported JSON + this document. Ship `presets/p-12week-cse.json` later.

---

## 5. Documentation drift

| Doc | Fix needed |
|-----|------------|
| `STATUS.md` | 39 views, 51 tests, E2E + audit + progress photos |
| `ARCHITECTURE.md` | Script list, sync/audit/crypto, fitness photos |
| `ROADMAP.md` | Test counts, E2E ✅, Pages hub |
| `README.md` | Canvas, Pages, Coach, widget, fitness photos |

**Rule:** Code change → update `STATUS.md` first, then ARCHITECTURE / ROADMAP.

---

## 6. Security production bar

| Area | Status |
|------|--------|
| Sync E2E (LENC1) | ✅ |
| Local audit log | ✅ |
| Section locks (SHA-256) | 🟡 → Argon2id target |
| Document/photo blobs in JSON | 🟡 → IndexedDB blob store |
| CSP, import size limits | ⬜ |
| No telemetry | ✅ |

**Threat model:** Protects casual shoulder surfing and honest self-hosted sync. Does **not** protect against malware, disk forensics, or lost encryption passphrase.

---

## 7. Production readiness checklist

| Area | Status |
|------|--------|
| Tests (`node tools/test.js`) | ✅ 51 pass; ⬜ CI |
| Tauri auto-update | ⬜ |
| Background reminders when closed | ⬜ |
| Onboarding / preset packs | ⬜ |
| Accessibility pass | ⬜ |
| GitHub Releases + installers | ⬜ |

---

## 8. Recently shipped

**Infrastructure (original P0):**

- **Hash routing** — `#/today`, `#/fitness`, etc.; back/forward works; refresh keeps view
- **Sync pull-on-start** — Settings → optional pull when logged in
- **Finance subscriptions UI** — full tab + due-soon on overview + Today nudge

**Life OS plan (P0 app gaps):**

- **Today day nudges block** — DSA topic, re-solve queue, Friday photo, Saturday flute, Sunday grooming + opportunities
- **Body metrics UI** on Fitness — weight 3×/week tracking, waist every 2 weeks
- **DSA error journal UX** — pattern / why / trick / re-solve date + queue on CSE + Today
- **Opportunities weekly apply** — `markWeeklyApply`, auto on status change, Sunday Reviews banner
- **Sunday grooming checklist** — 7 items on Today (Sundays)
- **Coach metrics** — workouts + DSA topic + opportunity apply in system prompt

**Earlier session:**

- E2E sync (LENC1), conflict dialog, audit trail
- Fitness block UI, Friday progress photo, Canvas, Pages, Coach, widget

---

## 9. Recommended build phases (general)

**Phase A — Daily driver:** ~~Hash routing~~ ✅ · ~~Subscriptions~~ ✅ · Tauri reminders + auto-update · ~~blob vault + split storage~~ ✅ · CI.

**Phase B — Depth:** ~~Today day-runner~~ ✅ · ~~nutrition ↔ protein~~ ✅ · ~~CSE error journal~~ ✅ · recurring tasks · ~~Coach metrics~~ ✅ · ~~section depth + experience~~ ✅.

**Phase C — Generic product:** Onboarding · preset packs · nav customization · a11y. ⬜

**Phase D — Long tail:** See `ROADMAP.md` and **§11 P2**. Experience rollout ✅ · storage split ✅.

---

## 10. P preset — full Life Operating System (12 weeks)

> **Source:** `life_operating_system_5ac5c3d7.plan.md`  
> **Audience:** 2nd-year CSE student · fitness transformation · DSA/CSE · flute · college · identity without burnout  
> **Cycle length:** 12 weeks (adjust start date in `meta.startDate`)

This section is the **complete plan** — not a summary. Each block includes **where it lives in L today** and **what still needs app work**.

---

### 10.0 North Star

For the next 12 weeks, the goal is **not** to become good at everything. The goal is to become:

- Visibly more **disciplined**
- Physically **stronger**
- Technically **sharper**
- Less addicted to **cheap dopamine**

**Primary focus:**

| Focus | Outcome |
|-------|---------|
| Complete body fitness transformation | Strength, posture, leaner, capable |
| CSE career foundation | Programming, DSA, projects, opportunities |
| Flute | Main aesthetic hobby — polished, not theoretical |
| College marks | Managed, not ignored — GPA never blocks you |
| Sleep, fashion, confidence, relationships | Supporting layer, not ignored |

**Core rule:** **Results first, identity later.**  
If an activity does not create visible **skill, health, marks, money opportunity, confidence, or relationship quality** → it goes into the **idea backlog** (Canvas, Inbox, Ideas — not active training).

**In L:** `activeHobbies` (max 3), Today top-3, Horizon for long goals, Inbox/Canvas for backlog capture.

---

### 10.1 Hard rules (non-negotiable)

| Rule | Meaning |
|------|---------|
| **Max 3 active life upgrades** | Fitness, CSE, Flute are active **now** — everything else maintenance or backlog |
| **Weekly review decides changes** | Not mood swings — Sunday ritual |
| **Track outputs, not vibes** | Numbers on the scoreboard |
| **Sleep is part of ambition** | Not optional sacrifice |
| **Never miss twice** | One bad day OK; two in a row is a pattern |
| **One new hobby per 12 weeks** | Someday list exists; only one promotion per cycle |

**In L:** Reviews (weekly level), History/analytics, habit streaks, `activeHobbies[]`.

---

### 10.2 Priority 1 — Fitness transformation

**Goal:** Strong, leaner, better posture, more attractive, eventually capable of lifting/carrying ~50 kg safely over time.

#### Training split (4 days/week)

| Day | Session | L routine template |
|-----|---------|-------------------|
| 1 | Upper body strength | Import 4-day split → Day 1 |
| 2 | Lower body strength | Day 2 |
| 3 | Pull / posture / core | Day 3 |
| 4 | Full body conditioning | Day 4 |

**In L:** Fitness → Routines → **Import 4-day split**; assign days on week bar; live session tracks sets.

#### Daily minimum (every day, including rest)

| Minimum | Target | L module |
|---------|--------|----------|
| Steps | 8,000–10,000 | Today checklist · `dailyLog.steps` |
| Mobility | 10 minutes | Custom tracker or checklist |
| Protein | Hit target (~1.6–2.0 g/kg) | Fitness/Nutrition · `proteinG` |
| Sleep | Before chosen cutoff | Fitness recovery · `sleepHours` |

#### Vegetarian fitness basics

- **Protein every meal:** paneer, tofu, soy chunks, dal, chana, rajma, curd, milk, Greek yogurt, whey if allowed
- **Plate order:** protein first → carbs → fats
- **Creatine monohydrate:** optional if medically fine
- **Do not chase random exercises** — progressive overload wins

**In L:** Nutrition meal log, Fitness quick protein chips (`DATA.proteinFoods`), protein target from `meta.profile.bodyWeightKg × proteinPerKg`.

#### Progress tracking

| Metric | Frequency | L module | Status |
|--------|-----------|----------|--------|
| Body weight | 3×/week average | Fitness / body metrics | 🟡 `bodyMetrics[]` — add UI on Fitness overview |
| **Progress photos** | **Every Friday** (plan said every 2 weeks; P preset: **weekly Friday, non-negotiable**) | Fitness → Weekly progress photo | ✅ Shipped |
| Strength log | Every workout | Fitness live session → History | ✅ |
| Waist measurement | Every 2 weeks | `bodyMetrics.waistCm` | 🟡 Needs Fitness UI panel |

---

### 10.3 Priority 2 — CSE career system

Three lanes. All 12 weeks. Not interchangeable weeks off.

#### Lane A — Programming language mastery

**Choose one main language for 12 weeks:**

| Language | When |
|----------|------|
| **C++** | CP, Codeforces, speed, DSA depth — **P default** |
| Java | College/placements Java-heavy |
| Python | Secondary — scripting, ML, automation, quick tools |

**P default:** C++ for DSA/CP + Python for side tools.

**Weekly time budget:**

| Activity | Days | Duration |
|----------|------|----------|
| DSA / problem solving | 5×/week | 60–90 min |
| Project building | 2×/week | part of evening block |
| Revision + notes | 1×/week | Sunday or light day |

**In L:** Settings/main language · Curriculum tracks · Project log · `meta.language`.

#### Lane B — DSA and logic

**Weekly DSA structure (match calendar reminders on Sunday review):**

| Day | Topic |
|-----|--------|
| Monday | Arrays / strings / prefix / hashmaps |
| Tuesday | Recursion / backtracking |
| Wednesday | Linked list / stack / queue / binary search |
| Thursday | Trees / graphs |
| Friday | Dynamic programming basics |
| Saturday | Contest or timed problem set |
| Sunday | Review mistakes |

**Rules:**

1. **Error journal** — pattern missed, why missed, final trick
2. Never only watch solutions — **re-solve after 24 hours**
3. Prefer **2 deeply understood problems** over 10 copied ones

**In L:** DSA log (`dsaLog[]` with `errorNote`) · Arena · Contest log · **TODO:** dedicated error journal UX + “re-solve due” date on Today.

#### Lane C — Projects and resume

**One strong project in 12 weeks — not five weak ones.**

**Good project ideas (from plan):**

- Personal productivity / idea dashboard (this app — **L itself**)
- College notes + spaced repetition app
- Hackathon team finder or event tracker
- LeetCode / Codeforces analytics dashboard
- AI-assisted study planner with calendar and habit tracking

**Project must include:**

- Clean GitHub repo
- README with screenshots
- Deployed demo if web-based
- Auth / database / API if relevant
- One meaningful technical challenge

**In L:** Project progress milestones · Project log · Goals · Pipeline for internships.

---

### 10.4 Opportunities system

**Weekly block:** 45 minutes every **Sunday** — opportunity hunt.

**Track:**

- Hackathons
- GSoC organizations and project ideas
- Codeforces / CodeChef contests
- Google Summer of Code preparation
- Open source issues
- Internships
- College coding clubs
- Research / project work with professors

**Rule:** **Apply / build / participate every week.** Do not just collect links.

**In L:** Opportunities view · Horizon milestones · Sunday review checklist · **TODO:** “applied this week?” flag on Opportunities.

---

### 10.5 College marks system

College is the **base layer**, not the enemy.

**Weekly college routine:**

| Habit | Detail |
|-------|--------|
| Attendance / extraction | Important lectures or at least syllabus + assignments captured |
| One page per subject | Pending work, what scores marks, deadlines |
| Daily study | 30–45 min/day college subjects (normal weeks) |
| Exam prep | Start **3 weeks before** exams |

**Target:** GPA never blocks internships, scholarships, or placements.

**In L:** Academics (subjects, assignments, exams, marks, attendance) · Calendar · Horizon for exam countdowns.

---

### 10.6 Flute hobby system

Main **non-geek** skill for 12 weeks.

**Daily:** 20 minutes minimum.

**Phased plan:**

| Weeks | Focus |
|-------|--------|
| 1–2 | Breath control, clean notes, finger placement |
| 3–6 | Scales and simple songs |
| 7–12 | **3 polished songs** you can confidently play |

**Rule:** **Record yourself once a week** (Saturday in weekly template). Skill is attractive when polished, not theoretical.

**In L:** Flute log · Flute songs (`learning` → `playable` → `recorded`) · **TODO:** Saturday recording reminder on Today.

---

### 10.7 Relationship and confidence

Do not optimize love like a machine. Become calmer, stronger, more present, emotionally reliable.

**Daily:**

- No insecure over-texting
- Ask better questions
- Listen without trying to impress every minute
- Keep promises
- Build your own life so affection is not your only validation source

**Weekly:**

- One thoughtful conversation or shared experience
- One thing improved in appearance, communication, or emotional maturity

**In L:** Journal · People CRM · Custom checklist items · Weekly review prompts — not a dedicated “relationship module” (intentional).

---

### 10.8 Fashion, grooming, and presence

Start simple. **Weekly upgrade checklist** (Sunday grooming reset):

- [ ] Haircut or hairstyle plan
- [ ] Deodorant / perfume hygiene
- [ ] Clean shoes
- [ ] Better-fitting clothes
- [ ] Basic colors: black, white, navy, grey, olive, beige
- [ ] Posture (from fitness routine)
- [ ] Skin basics: face wash, moisturizer, sunscreen

**Rule:** Do not buy too much. Fit, cleanliness, posture, confidence first.

**In L:** Weekly review template · Custom section or checklist — **TODO:** optional “Grooming reset” checklist in Today for Sundays.

---

### 10.9 Anti-doomscrolling system

You need **friction**, not willpower.

**Rules:**

| Rule | Detail |
|------|--------|
| No phone | First 45 minutes after waking |
| No phone in bed | — |
| Social media | 2 fixed windows/day, **15 minutes each** |
| Deep work weeks | Delete/disable worst app |
| Random thoughts | Physical notebook or L Inbox / Quick capture |

**Replacement dopamine:** walks, flute, gym, reading, coding sprint, talking to real people.

**In L:** Inbox · Quick capture (`Ctrl+Shift+L`) · Focus timer · Custom trackers — **TODO:** optional “phone window” time blocks on Calendar.

---

### 10.10 Meditation and mental clarity

**Daily:**

- 10 minutes meditation
- 5 minutes journaling

**Journal prompts (use in Journal or weekly review):**

1. What matters today?
2. What am I avoiding?
3. What result will prove today was good?
4. What thought should go into the backlog instead of distracting me now?

**In L:** Journal · Reviews · Coach prompts in `COACH.md`.

---

### 10.11 Idea dashboard structure

The dashboard prevents chaos — it must not become a fantasy board.

| Section | Content | L module |
|---------|---------|----------|
| **Today** | 3 must-do tasks | Today · top-3 |
| **This week** | Fitness, CSE, college, flute, relationship, admin | Today widgets · Calendar |
| **Scoreboard** | Workouts, DSA problems, flute sessions, sleep, college work | History · Analytics · Reviews metrics |
| **Opportunity tracker** | Hackathons, contests, GSoC, internships | Opportunities · Horizon |
| **Idea backlog** | Cool things for later | Ideas · Inbox · Canvas |
| **Someday hobbies** | Whistling, dance, photography, public speaking, cooking, chess, calisthenics, finance, writing | Ideas tag · `activeHobbies` cap |
| **Review** | What worked, failed, changes next week | Reviews (weekly) |

**Rule:** Ideas enter backlog anytime; **only one new hobby enters active training per 12 weeks.**

---

### 10.12 Daily schedule template

| Block | Activities |
|-------|------------|
| **Morning** | Wake, water, no phone · 10 min meditation · 20–30 min college review or DSA warmup |
| **College day** | Classes, assignments, social · capture tasks quickly — do not over-plan mid-day |
| **Evening deep work** | 60–90 min DSA/programming · 45–60 min project or college work |
| **Fitness** | 60 min gym on training days · steps + mobility daily |
| **Night** | 20 min flute · 10 min journal/dashboard update · phone away before sleep |

**In L:** Time-blocking Calendar · Today layout editor · Reminders.

---

### 10.13 Weekly schedule template

| Day | Fitness | CSE / project | Other |
|-----|---------|---------------|-------|
| **Monday** | Upper body | DSA arrays/hashmaps | College review |
| **Tuesday** | — | Recursion/backtracking | Flute + project |
| **Wednesday** | Lower body | Stacks/queues/BST | — |
| **Thursday** | — | Trees/graphs | Project work |
| **Friday** | Pull/posture/core | DP basics | **Progress photo** · social time |
| **Saturday** | Full body conditioning | Contest/timed set | Flute recording |
| **Sunday** | — | Review mistakes | Weekly review · opportunity hunt · meal plan · room/clothes/grooming reset |

**In L:** Fitness week bar · Curriculum focus on Today · Sunday Review view.

---

### 10.14 Monthly focus

#### Month 1 — Stabilize

- [ ] Sleep fixed
- [ ] Gym habit built
- [ ] DSA routine started
- [ ] Flute basics
- [ ] Dashboard (L) running daily

#### Month 2 — Improve

- [ ] Strength increases
- [ ] 40–60 DSA problems solved properly
- [ ] Project MVP built
- [ ] One contest/week
- [ ] One song on flute

#### Month 3 — Show results

- [ ] Noticeable physique progress (photos + strength numbers)
- [ ] Project deployed or presentable
- [ ] 100+ quality DSA problems total
- [ ] 2–3 flute songs recorded
- [ ] Better grooming and clothes
- [ ] Applied to hackathons / open source / internships

---

### 10.15 Success metrics after 12 weeks

Check these at week 12 in L (History, Reviews, export JSON as proof):

| Metric | Target |
|--------|--------|
| Workouts completed | **40+** |
| Body progress | Better photos + strength numbers |
| DSA problems | **80–120** with notes / error journal |
| GitHub project | **1 serious** repo |
| Contests / timed sets | **8–12** attempted |
| Flute | **2–3 songs** playable/recorded |
| Sleep + doomscrolling | Improved trends |
| Opportunity tracker | Working + **weekly apply** habit |
| Fashion / grooming | Cleaner baseline |
| College | Under control — GPA not blocking you |

**After cycle 1:** Add **one** new hobby or specialization — not ten.

---

### 10.16 L app configuration (P preset)

| Setting | P value |
|---------|---------|
| Theme | **Matte** default · **Oni** for deep work |
| Runtime | **Tauri desktop** + mini widget |
| Sync | PocketBase self-host · **E2E on** |
| Coach | Ollama local · `COACH.md` |
| Android | Deprioritized until desktop solid |
| Nav emphasis | Today, Fitness, Curriculum, Arena, Academics, Opportunities, Horizon, Journal, Reviews, Pages |
| Active hobbies | Fitness, CSE/DSA, Flute (`activeHobbies`) |

**Export backup:** Sidebar Export → `backups/p-preset-YYYY-MM-DD.json`

---

### 10.17 Plan source todos → L mapping

From `life_operating_system_5ac5c3d7.plan.md` frontmatter (all marked **completed** as plan authoring — **your 12-week execution** is the real checklist in §11 P5):

| Plan todo | L implementation | Run-time status |
|-----------|-------------------|-----------------|
| Life dashboard (tasks, scoreboards, opportunities, backlog) | Today, Analytics, Opportunities, Ideas, Inbox, Canvas | ✅ App exists · 🟡 depth/onboarding |
| 4-day fitness + veg protein + progress measurements | Fitness routines, protein, **Friday photos**, **body metrics UI** | ✅ |
| CSE language + weekly DSA + error journal | Curriculum, DSA log, **error journal + re-solve queue + Today topic** | ✅ |
| Flute 20 min/day + weekly record | Flute log, songs, **Saturday Today nudge** | ✅ |
| Sunday weekly review + opportunities | Reviews **banner**, Today **mark applied**, grooming checklist | ✅ |

---

## 11. Master TODO — everything in one list

Legend: ✅ Done · 🟡 Partial · ⬜ Not started

### Shipped in app ✅

- [x] Hash routing, sync pull-on-start, subscriptions UI
- [x] Today nudges, **day-runner**, body metrics, DSA error journal, weekly apply gate, grooming checklist
- [x] Fitness (split, photos + **blob vault**, live session), E2E sync, audit, Canvas, Pages, Coach
- [x] **Tauri background reminders**, autostart, update check (updater inactive until configured)
- [x] **P preset pack** (`js/presets.js`), phone-window calendar template
- [x] **Unified protein** display (meals + quick log via `Store.proteinLogged()`)
- [x] **CI** — `.github/workflows/test.yml`
- [x] Tests: **149/149 pass**, 39 views · split storage · section experience · academics study hub · cool spots
- [x] **Cool spots** — Today “coolest thing today” + History → Cool spots gallery

### Storage / monolithic JSON — tracker

Legend: ✅ Shipped · 🟡 Partial · ⬜ Not started

| Layer | Key / format | Status | Notes |
|-------|----------------|--------|-------|
| Hot state | `lifeOS.v1` | ✅ | Tasks, finance, settings, trimmed logs — no canvas, no `dailyLog`, no inline blob bytes |
| Daily logs | `lifeOS.dailyLog` | ✅ | Per-day checks, mood, journal, steps — grows over months/years |
| Idea canvas | `lifeOS.canvas` | ✅ | Large graph separated from hot writes |
| Cold archive | `lifeOS.cold` | ✅ | Overflow DSA/flute/focus logs when hot arrays exceed limits |
| Blob vault | IDB `blobs` | ✅ | Progress photos, documents, recordings, cool-spot photos |
| Export / sync / snapshots | `l-os-v2` | ✅ | `{ hot, dailyLog, canvas, cold }` — import accepts v1 flat too |
| Auto-snapshots (7 kept) | `lifeOS.snapshots` | ✅ | Stores v2 split payloads, not full `Store.get()` |
| PocketBase cloud push | encrypted blob | ✅ | Uses `exportPayload()` — legacy flat pulls still import |
| Tauri folder backup | JSON file | ✅ | v2 split on debounced save |
| Settings storage meter | UI | ✅ | Hot · Daily logs · Canvas · Cold · Blobs · Quota |
| In-memory `Store.get()` | single object | 🟡 | By design — views unchanged; not a disk problem |
| Cold log viewer UI | History/Analytics | ⬜ | Archive exists; no browse/restore UI yet |
| Split sync collections | PocketBase | ⬜ | One row per user today — P2 |
| Split `pages` / kanban data | sidecar key | ⬜ | P2 if boards get huge |
| Per-domain log keys | beyond cold | ⬜ | Only if cold archive isn’t enough |

### P0 — Build next

| Item | Why |
|------|-----|
| **Tauri updater endpoints + signing** | 🟡 Scaffolded | **RELEASE.md** + `.github/workflows/release.yml` — finish keys + first tag |
| **True reminders when app quit** | OS task scheduler / launch agent |
| **Blob vault + split JSON** | ✅ Done | Blobs in IDB; hot / dailyLog / canvas / cold in separate keys; sync + snapshots use `l-os-v2` |
| **Cold log viewer** | Browse/restore archived DSA/flute logs from Settings or History |
| **Preset pack depth** | Curriculum seed, finance budgets in preset |
| **Android QA** | Capacitor parity |

### P1 — Depth & polish

Recurring tasks, canvas promote, Argon2 locks, CSP, onboarding, a11y, Obsidian auto-export, launch at startup, sync status badge, docs sync.

### P2 — Integrations (deprioritized)

RAG coach, Android QA, GitHub stats, Google Calendar, bots, wearables.

### P5 — Behavioral (you execute in L)

Sunday reviews, 40+ workouts, 80–120 DSA, 1 project, flute songs, apply weekly, Friday photos, weight/waist logs — see §10.

---

## Quick reference

| Question | Answer |
|----------|--------|
| Full life plan? | **§10** |
| What's shipped? | **§8** |
| Build next? | **§11 P0** |
| Deep links? | `#/fitness`, `#/cse`, `#/today` |
| Friday / Sunday? | Photo in Fitness · grooming + opportunities on Today |
| How to deepen a section? | **[SECTION_DEPTH.md](SECTION_DEPTH.md)** — Fitness-level playbook |
| Motion, sound, maps, creative ideas? | **[SECTION_EXPERIENCE.md](SECTION_EXPERIENCE.md)** — every section + off switch |

---

*Last updated: July 2026 — dailyLog sidecar, sync/snapshots on v2, cool spots, storage tracker in §11.*
