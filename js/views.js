/* Life OS — view renderers. Each returns an HTML string. */
const Views = {};

/* helper: count log entries within the last 7 days */
function within7(dateStrVal) {
  const d = new Date(dateStrVal + "T00:00:00");
  return (Date.now() - d.getTime()) <= 7 * 86400000;
}

/* time-of-day label */
function greetWord() {
  const h = new Date().getHours();
  if (h < 5) return "Late";
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  if (h < 21) return "Evening";
  return "Night";
}

function todaySyncBarHtml() {
  if (typeof LocalFiles === "undefined" || !LocalFiles.supported()) return "";
  const st = LocalFiles.status();
  const hint = st.connected
    ? (st.folderLabel ? esc(st.folderLabel) : "Shared folder")
    : "Set folder in Settings";
  return `<div class="today-sync-bar" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px">
    <span class="note">${st.connected ? "↻ " + hint : "Sync other browsers via a shared folder"}</span>
    <button class="btn sm" data-action="syncFromFolder">Sync</button>
  </div>`;
}

function todaySheetsBarHtml() {
  if (typeof SheetsSync === "undefined") return "";
  const cfg = SheetsSync.settings();
  const cat = SheetsSync.dailyCatalog();
  const status = SheetsSync.statusLabel();
  const linked = cfg.enabled && cfg.webhookUrl;
  return `<div class="divider"></div>
    <div class="kpi-mini" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span><strong>Google Sheet</strong> · ${cat.length} daily items tracked</span>
      <span class="note">${esc(status)}</span>
    </div>
    <p class="note" style="margin:8px 0 0">Two-way Drive mirror: calendar, habits, tasks & more ↔ Google Drive + habit sheet.</p>
    <div class="pill-row" style="margin-top:10px">
      ${linked ? `<button class="btn ghost sm" data-action="syncHabitsSheet">Sync both ways</button>` : ""}
      ${linked ? `<button class="btn ghost sm" data-action="pullHabitsSheet">Pull from sheet</button>` : ""}
      ${cfg.sheetUrl ? `<button class="btn ghost sm" data-action="openHabitSheet">Open sheet</button>` : ""}
      <button class="btn ghost sm" data-action="exportHabitsCSV">Download CSV</button>
      <button class="btn ghost sm" data-action="gotoView" data-view="settings">${linked ? "Sheet settings" : "Connect Google Sheet"}</button>
    </div>`;
}

const MOOD_LABELS = ["—", "1", "2", "3", "4", "5"];

function proteinBannerHtml(compact, withTablets) {
  const target = Store.proteinTarget();
  const logged = Store.proteinLogged();
  const meals = Store.proteinToday();
  const pct = target ? Math.min(100, (logged / target) * 100) : 0;
  const ok = logged >= target;
  const mealNote = meals && meals !== logged ? `${meals}g meals + quick log` : meals ? `${meals}g from meals` : "Log meals or quick-add";
  const tab = withTablets !== false ? Store.tabletsDueToday() : null;
  const tabletBit = tab && tab.name
    ? (compact
      ? `<span class="tablet-inline${tab.taken ? " done" : ""}${tab.offDay ? " off" : ""}">${tab.offDay ? "Tablets · rest day" : tab.taken ? "Tablets ✓" : "Tablets due"}</span>`
      : `<div class="health-tablet${tab.taken ? " done" : ""}${tab.offDay ? " off" : ""}">
          <span class="eyebrow">Supplements</span>
          <div class="health-tablet-row">
            <strong>${tab.offDay ? "Rest day" : esc(tab.name)}</strong>
            ${tab.offDay
              ? `<span class="d">Alternate schedule · next dose tomorrow or the day after</span>`
              : `<button class="pill${tab.taken ? " active" : ""}" data-action="toggleTabletTaken">${tab.taken ? "Taken ✓" : "Mark taken"}</button>`}
          </div>
        </div>`)
    : "";
  if (compact) {
    return `<strong>${logged}g</strong><span class="check-meta"> / ${target}g</span>
      ${C.bar(pct, ok ? "good" : "")}
      <span class="d">${esc(mealNote)}</span>${tabletBit}`;
  }
  return `<div class="protein-banner block-card${ok ? " done" : ""}">
    <div class="protein-banner-main">
      <span class="eyebrow">Protein today</span>
      <div class="kpi-mini"><strong>${logged}g</strong> / ${target}g · <span class="check-meta">${esc(mealNote)}</span></div>
      ${C.bar(pct, ok ? "good" : "")}
    </div>
    <div class="pill-row" style="margin-top:10px">
      <button class="pill" data-action="addProtein" data-g="20">+20g</button>
      <button class="pill" data-action="addProtein" data-g="30">+30g</button>
      <button class="pill" data-action="gotoView" data-view="nutrition">Log meal</button>
    </div>
    ${tabletBit}
  </div>`;
}

function todayHealthStripHtml() {
  const tab = Store.tabletsDueToday();
  return `<section class="today-section">
    <div class="today-section-head">
      <h2>Nutrition</h2>
      <span class="sub">Protein target · supplements on alternating days</span>
    </div>
    <div class="health-strip grid grid-2">
      ${proteinBannerHtml(false, false)}
      ${tab.name
        ? `<div class="block-card health-tablet-card${tab.taken ? " done" : ""}${tab.offDay ? " off" : ""}">
            <span class="eyebrow">Supplements</span>
            <div class="health-tablet-main">
              <strong>${tab.offDay ? "Rest day — no tablets" : esc(tab.name)}</strong>
              <span class="d">${tab.offDay ? "Take with protein on even days from your anchor date" : "Due today · take with protein"}</span>
            </div>
            ${tab.offDay ? "" : `<button class="btn${tab.taken ? " ghost" : ""} sm" data-action="toggleTabletTaken">${tab.taken ? "Taken ✓" : "Mark taken"}</button>`}
          </div>`
        : `<div class="block-card health-tablet-card off">
            <span class="eyebrow">Supplements</span>
            <div class="health-tablet-main"><strong>No tablets configured</strong><span class="d">Set name in Nutrition → Overview</span></div>
          </div>`}
    </div>
  </section>`;
}

function todayFocusHeroHtml() {
  const focus = Store.resolveTodayFocus();
  const catalog = Store.todayFocusCatalog();
  const log = Store.dayLog();
  const activeKey = log.focusKey || "";
  const pickerOpen = !!(typeof UI !== "undefined" && UI.focusPickerOpen) || !focus.picked;
  const chips = catalog.length
    ? catalog.map((o) => `<button type="button" class="focus-chip${activeKey === o.key ? " active" : ""}" data-action="setTodayFocus" data-key="${esc(o.key)}" title="${esc(o.meta)}">
        <span class="focus-chip-kind">${esc(o.meta)}</span>
        <span class="focus-chip-label">${esc(o.label)}</span>
      </button>`).join("")
    : `<span class="d">Add a Top 3 item, task, or goal to pick a focus.</span>`;
  const gotoBtn = focus.view
    ? `<button class="btn ghost sm" data-action="gotoView" data-view="${esc(focus.view)}">Open</button>`
    : "";
  const pickerBody = `<div class="focus-chip-row">${chips}</div>`;
  const pickerUi = focus.picked && !pickerOpen
    ? `<button type="button" class="btn ghost sm focus-picker-toggle" data-action="toggleFocusPicker">Change focus</button>`
    : `<div class="focus-picker${focus.picked ? " is-open" : ""}">
        ${focus.picked ? `<button type="button" class="btn ghost sm focus-picker-toggle" data-action="toggleFocusPicker">Hide choices</button>` : `<span class="focus-picker-label">Pin focus for today</span>`}
        ${pickerBody}
      </div>`;
  return `<div class="focus-hero block-card">
    <div class="focus-hero-head">
      <span class="eyebrow">Today's focus</span>
      ${focus.picked ? `<button class="btn ghost sm" data-action="clearTodayFocus">Clear pick</button>` : ""}
      ${gotoBtn}
    </div>
    <h1>${esc(focus.label)}</h1>
    <div class="focus-meta">${esc(focus.meta)}</div>
    ${pickerUi}
  </div>`;
}

function todayDayRunnerHtml() {
  const log = Store.dayLog();
  const d = new Date();
  const dow = d.getDay();
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const blocks = (Store.get().weeklyBlocks || []).filter((b) => +b.weekday === dow)
    .sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  const current = blocks.find((b) => b.start && b.end && hm >= b.start && hm < b.end);
  const next = blocks.find((b) => b.start && hm < b.start);
  const routine = Store.routineForToday();
  const top3 = (log.top3 || []).filter((x) => x && x.trim());
  const checks = Store.checklist();
  const checksDone = checks.filter((c) => log.checks[c.id]).length;

  const fitBtn = routine
    ? `<button class="btn ghost sm" data-action="startFitSession" data-id="${esc(routine.id)}">Start</button>`
    : `<button class="btn ghost sm" data-action="gotoView" data-view="fitness">Open</button>`;

  const steps = [
    {
      label: "Now",
      value: current ? current.label : (next ? `Next · ${next.start}` : "Free block"),
      meta: current ? `${current.start}–${current.end}` : (next ? next.label : "Add blocks in Calendar"),
      btn: `<button class="btn ghost sm" data-action="gotoView" data-view="calendar">Calendar</button>`,
    },
    {
      label: "Fitness",
      value: routine ? routine.name : "Rest / mobility",
      meta: routine ? `${(routine.exercises || []).length} exercises` : "Walk or stretch",
      btn: fitBtn,
    },
    {
      label: "Habits",
      value: `${checksDone}/${checks.length}`,
      meta: "Daily checklist",
      btn: `<button class="btn ghost sm" data-action="scrollToChecklist">Checklist</button>`,
    },
  ];

  return `<section class="today-section today-sunrise">
    <div class="today-section-head">
      <h2>Right now</h2>
      <span class="sub">${prettyDate(todayStr())} · ${hm}</span>
    </div>
    <div class="today-day-runner block-card day-runner">
    <div class="day-runner-grid">
      ${steps.map((s) => `<div class="day-runner-step">
        <span class="day-runner-label">${esc(s.label)}</span>
        <strong>${esc(String(s.value))}</strong>
        <span class="d">${esc(s.meta)}</span>
        ${s.btn}
      </div>`).join("")}
    </div>
    ${top3.length ? `<div class="day-runner-top3"><span class="eyebrow">Top 3 snapshot</span><ol>${top3.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></div>` : ""}
  </div></section>`;
}

function todaySystemAlertsHtml() {
  const dow = new Date().getDay();
  const focus = Store.resolveTodayFocus();
  const due = Store.dsaReSolveDue();
  const photo = Store.progressPhotoStatus();
  const opp = Store.opportunityAppliedThisWeek();
  const groom = Store.groomingProgress();
  const items = [];

  if (focus.kind === "dsa") {
    const dsa = Store.dsaTopicToday();
    items.push(`<div class="action-alert primary">
      <span class="eyebrow">Your focus · DSA</span>
      <strong>${esc(dsa.topic)}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="cse">Log problem</button>
    </div>`);
  }

  if (due.length) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Re-solve due</span>
      <strong>${due.length} problem${due.length === 1 ? "" : "s"}</strong>
      <ul class="action-alert-list">${due.slice(0, 4).map((d) =>
        `<li>${esc(d.title)} <button class="btn ghost sm" data-action="markDsaReSolved" data-id="${esc(d.id)}">Done</button></li>`).join("")}</ul>
    </div>`);
  }

  if (photo.due && !photo.thisWeekDone) {
    items.push(`<div class="action-alert accent">
      <span class="eyebrow">Fitness · Friday photo</span>
      <strong>${photo.overdue ? "Overdue — take it now" : "Due today"}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="fitness">Take photo</button>
    </div>`);
  }

  const fluteRec = Store.fluteRecordingStatus();
  if (fluteRec.due && !fluteRec.thisWeekDone) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Flute · Saturday recording</span>
      <strong>${fluteRec.overdue ? "Overdue — record now" : "Record yourself this week"}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="flute">Record</button>
    </div>`);
  }

  Store.ensureFlutePath();
  const fluteToday = Store.fluteScheduleForDow(dow);
  if (fluteToday.length && !(Store.dayLog().fluteMin >= 20)) {
    const n = fluteToday[0];
    items.push(`<div class="action-alert primary">
      <span class="eyebrow">Flute · scheduled</span>
      <strong>${esc(n.title)} · ${(n.schedule && n.schedule.minutes) || 20} min</strong>
      <button class="btn ghost sm" data-action="startFluteSession" data-id="${esc(n.id)}">Start</button>
    </div>`);
  }

  const ns = Store.nutritionStatus();
  if (ns.waterLow && new Date().getHours() >= 14) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Nutrition · water</span>
      <strong>${Math.round(ns.waterNow)} / ${ns.waterTarget} ml</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="nutrition">Log water</button>
    </div>`);
  }

  const acad = Store.academicsStatus();
  if (acad.nextAsg && acad.asgDays != null && acad.asgDays <= 2 && !acad.nextAsg.done) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Academics · due soon</span>
      <strong>${esc(acad.nextAsg.title)}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="academics">Open</button>
    </div>`);
  }
  if (acad.nextExam && acad.examDays != null && acad.examDays <= 14) {
    items.push(`<div class="action-alert${acad.examDays <= 3 ? " warn" : ""}">
      <span class="eyebrow">Exam · ${acad.examDays === 0 ? "today" : acad.examDays + "d"}</span>
      <strong>${esc(acad.nextExam.name)}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="academics">Study hub</button>
    </div>`);
  }

  const proj = Store.projectStats();
  if (proj.weekMin === 0 && new Date().getDay() >= 2 && new Date().getDay() <= 6) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Project · build time</span>
      <strong>No build minutes this week yet</strong>
      <button class="btn ghost sm" data-action="startProjectSession">Start block</button>
    </div>`);
  }

  if (dow === 0) {
    if (!opp.ok) {
      items.push(`<div class="action-alert warn">
        <span class="eyebrow">Sunday · Opportunities</span>
        <strong>Apply / participate this week</strong>
        <button class="btn ghost sm" data-action="markWeeklyApply">Mark done</button>
        <button class="btn ghost sm" data-action="gotoView" data-view="opportunities">Tracker</button>
      </div>`);
    }
    const groomItems = (DATA.groomingChecklist || []).map((g) => {
      const on = !!groom.checks[g.id];
      return `<li class="check-row${on ? " done" : ""}">
        <span class="checkbox" data-action="toggleGroomingCheck" data-id="${g.id}">${on ? "✓" : ""}</span>
        <span class="check-label">${esc(g.label)}</span>
      </li>`;
    }).join("");
    items.push(`<div class="action-alert">
      <span class="eyebrow">Sunday · Grooming reset</span>
      <strong>${groom.done}/${groom.total} done</strong>
      <ul class="checklist today-groom-list">${groomItems}</ul>
      <button class="btn ghost sm" data-action="gotoView" data-view="reviews">Weekly review</button>
    </div>`);
  }

  const subs = Store.subscriptionsDueSoon(7);
  if (subs.length) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Finance</span>
      <strong>${subs.length} subscription${subs.length === 1 ? "" : "s"} due soon</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="finance">View</button>
    </div>`);
  }

  const ib = Store.inboxStatus();
  if (ib.untriaged >= 3) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Inbox</span>
      <strong>${ib.untriaged} items to triage</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="inbox">Triage</button>
    </div>`);
  }

  const gs = Store.goalsStatus();
  if (gs.overdue > 0) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Goals</span>
      <strong>${gs.overdue} overdue deadline${gs.overdue === 1 ? "" : "s"}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="goals">Open</button>
    </div>`);
  }

  const cf = Store.curriculumFocus();
  if (focus.kind === "curriculum" && cf.current && cf.current.current && cf.current.current.topic) {
    const tp = cf.current.current.topic;
    const tr = cf.current.track;
    items.push(`<div class="action-alert">
      <span class="eyebrow">Your focus · ${esc(tr.icon)} ${esc(tr.name)}</span>
      <strong>${esc(tp.title)}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="curriculum">Continue</button>
    </div>`);
  }

  const dueReviews = Store.reviewDueLevels ? Store.reviewDueLevels() : [];
  if (dueReviews.includes("yearly")) {
    items.push(`<div class="action-alert warn primary">
      <span class="eyebrow">New year · Year review</span>
      <strong>Log your ${new Date().getFullYear()} year review today</strong>
      <button class="btn ghost sm" data-action="openReviewLevel" data-level="yearly">Start review</button>
    </div>`);
  }
  if (dueReviews.includes("weekly")) {
    const weekendLbl = new Date().getDay() === 6 ? "Saturday" : "Sunday";
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">${weekendLbl} · Weekly review</span>
      <strong>Capture, review, plan — due this weekend</strong>
      <button class="btn ghost sm" data-action="openReviewLevel" data-level="weekly">Start wizard</button>
    </div>`);
  }
  if (dueReviews.includes("daily")) {
    items.push(`<div class="action-alert accent">
      <span class="eyebrow">Daily review</span>
      <strong>Quick capture before the day ends</strong>
      <button class="btn ghost sm" data-action="openReviewLevel" data-level="daily">Log daily</button>
    </div>`);
  }

  const cal = Store.calendarStatus();
  if (cal.current) {
    items.push(`<div class="action-alert primary">
      <span class="eyebrow">Calendar · now</span>
      <strong>${esc(cal.current.label || "Block")}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="calendar">Open</button>
    </div>`);
  }

  const ar = Store.cseStatus();
  if (ar.stale && ar.hasHandle) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Coding</span>
      <strong>Platform stats may be stale — refresh</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="cse">Open</button>
    </div>`);
  }

  const foc = Store.focusStatus();
  if (foc.todayMin < foc.target * 0.5 && new Date().getHours() >= 16) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Focus</span>
      <strong>${foc.todayMin}/${foc.target} min today</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="focus">Timer</button>
    </div>`);
  }

  const mx = Store.matrixStatus();
  if (mx.untagged >= 2) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Matrix</span>
      <strong>${mx.untagged} tasks need classification</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="matrix">Tag</button>
    </div>`);
  }

  const hz = Store.horizonStatus();
  if (hz.next && hz.daysUntil != null && hz.daysUntil <= 7) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Horizon · ${hz.daysUntil}d</span>
      <strong>${esc(hz.next.title)}</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="horizon">Open</button>
    </div>`);
  }

  const rem = Store.remindersStatus();
  if (rem.undone > 0) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Reminders</span>
      <strong>${rem.undone} due today</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="reminders">Open</button>
    </div>`);
  }

  const trk = Store.trackersStatus();
  if (trk.habitsDue > 0) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Trackers</span>
      <strong>${trk.habitsDue} habit${trk.habitsDue === 1 ? "" : "s"} due today</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="trackers">Log</button>
    </div>`);
  }

  const jn = Store.journalStatus();
  if (jn.dueToday && new Date().getHours() >= 20) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Journal</span>
      <strong>Reflect on today</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="journal">Write</button>
    </div>`);
  }

  const doc = Store.documentsStatus();
  if (doc.expiring > 0) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Documents</span>
      <strong>${doc.expiring} renewal${doc.expiring === 1 ? "" : "s"} due soon</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="documents">Open</button>
    </div>`);
  }

  const kb = Store.kanbanStatus();
  if (kb.overWip) {
    items.push(`<div class="action-alert warn">
      <span class="eyebrow">Kanban</span>
      <strong>Doing column over WIP (${kb.doing}/${kb.wip})</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="kanban">Board</button>
    </div>`);
  }

  const ppl = Store.peopleStatus();
  if (ppl.stale > 0) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">People</span>
      <strong>${ppl.stale} contact${ppl.stale === 1 ? "" : "s"} to reach out</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="people">Open</button>
    </div>`);
  }

  const res = Store.resourcesStatus();
  if (res.loose >= 3) {
    items.push(`<div class="action-alert">
      <span class="eyebrow">Resources</span>
      <strong>${res.loose} unfiled links</strong>
      <button class="btn ghost sm" data-action="gotoView" data-view="resources">Organize</button>
    </div>`);
  }

  if (!items.length) return "";
  return items.join("");
}

function todayNorthStarHtml(goalsHtml, horizonHtml) {
  const ps = Store.projectStats();
  const pid = Store.activeProjectId();
  const proj = pid ? Store.projectById(pid) : null;
  const projTitle = proj ? proj.name : "Projects";
  const nextLabel = ps.next ? (ps.next.goal || ps.next.text || "Next milestone") : null;
  const projBody = ps.total || ps.projectCount
    ? `<div class="kpi-mini" style="justify-content:space-between;margin-bottom:8px">
        <span>${esc(projTitle)}</span><b>${ps.done}/${ps.total || "—"} milestones</b>
      </div>
      ${ps.total ? C.bar(ps.pct, ps.pct >= 100 ? "good" : "") : ""}
      ${nextLabel ? `<p class="note" style="margin-top:8px">Next: ${esc(nextLabel)}</p>` : ""}
      <p class="note" style="margin-top:6px">${ps.weekMin} min this week · ${ps.projectCount} project${ps.projectCount === 1 ? "" : "s"}</p>`
    : C.empty("No projects yet — add one in Project.");

  return `<section class="today-section today-north-star">
    <div class="today-glow-shell block-card">
      <div class="today-section-head">
        <h2>Where you're headed</h2>
        <span class="sub">Goals · horizon · projects</span>
      </div>
      <div class="grid grid-3 block-row today-glow-grid">
        <div class="card today-glow-card">
          <h2>Top goals <span class="sub">by priority</span></h2>
          ${goalsHtml}
          <button type="button" class="btn ghost sm" data-action="gotoView" data-view="goals" style="margin-top:10px">All goals</button>
        </div>
        <div class="card today-glow-card">
          <h2>On the horizon <span class="sub">live countdowns</span></h2>
          <div class="list">${horizonHtml}</div>
          <button type="button" class="btn ghost sm" data-action="gotoView" data-view="horizon" style="margin-top:10px">Horizon</button>
        </div>
        <div class="card today-glow-card">
          <h2>Projects <span class="sub">active build</span></h2>
          ${projBody}
          <button type="button" class="btn ghost sm" data-action="gotoView" data-view="project" style="margin-top:10px">Open project</button>
        </div>
      </div>
    </div>
  </section>`;
}

function todayTop3PanelHtml(log) {
  const fields = [0, 1, 2].map((i) => {
    const v = (log.top3 && log.top3[i]) || "";
    const ph = i === 0 ? "e.g. Solve 2 DP problems" : i === 1 ? "e.g. Ship project milestone" : "e.g. Evening workout";
    return `<label class="field top3-field"><span class="top3-num">${i + 1}</span>
      <input type="text" class="top3-input" data-action="saveTop3" data-idx="${i}" value="${esc(v)}" placeholder="${ph}" /></label>`;
  }).join("");
  return `<div class="action-hub-panel block-card">
    <h3 class="action-hub-heading">Top 3 must-do today</h3>
    ${fields}
    <button type="button" class="btn sm" data-action="saveTop3All">Save priorities</button>
  </div>`;
}

function todayActionHubHtml() {
  const s = Store.get();
  const log = Store.dayLog();
  const ruleRows = Store.countRulesStatus().map(({ rule, current, target, met }) => {
    const period = rule.period === "weekly" ? "weekly" : "today";
    const btn = rule.builtin
      ? `<button class="btn ghost sm" data-action="gotoView" data-view="${esc(rule.view || "today")}">${rule.builtin === "calisthenics" ? "Log round" : "Open"}</button>`
      : `<button class="btn ghost sm" data-action="bumpCountRule" data-id="${esc(rule.id)}">+1</button>
         <button class="icon-btn" data-action="delCountRule" data-id="${esc(rule.id)}">✕</button>`;
    return `<div class="action-hub-row${met ? " done" : ""}">
      <div class="action-hub-main">
        <strong>${esc(rule.label)}</strong>
        <span class="d">${current}/${target} ${period}</span>
      </div>
      <div class="action-hub-actions">${btn}</div>
    </div>`;
  }).join("");

  const dueRem = Store.remindersDueOn();
  const remRows = dueRem.map((r) => {
    const rdone = Store.reminderDone(r.id);
    return `<div class="action-hub-row${rdone ? " done" : ""}">
      <span class="checkbox" data-action="toggleReminderDone" data-id="${r.id}">${rdone ? "✓" : ""}</span>
      <div class="action-hub-main"><strong>${esc(r.text)}</strong><span class="d">${esc(r.kind)}${r.time ? " · " + esc(r.time) : ""}</span></div>
      <button class="btn ghost sm" data-action="gotoView" data-view="reminders">Edit</button>
    </div>`;
  }).join("");

  const tasks = (s.customTasks || []).filter((t) => !t.done).slice().sort((a, b) => (a.priority || 2) - (b.priority || 2)).slice(0, 8);
  const taskRows = tasks.map((t) => C.taskTile(t, { editable: true })).join("");

  const alerts = todaySystemAlertsHtml();
  const openCount = Store.countRulesStatus().filter((x) => !x.met).length
    + dueRem.filter((r) => !Store.reminderDone(r.id)).length
    + tasks.length;

  return `<section class="today-section action-hub-section">
    <div class="today-section-head">
      <h2>Action center</h2>
      <span class="sub">${openCount} open · priorities, targets, reminders & tasks</span>
    </div>
    <div class="action-hub-shell block-card">
      ${todayTop3PanelHtml(log)}
      <div class="action-hub-panel block-card">
        <h3 class="action-hub-heading">Daily & weekly targets</h3>
        <div class="action-hub-list">${ruleRows || C.empty("No targets yet.")}</div>
        <div class="row" style="margin-top:10px">
          <input type="text" id="newCountRuleLabel" placeholder="e.g. Deep work blocks" style="flex:2" />
          <input type="number" id="newCountRuleCount" min="1" value="1" class="shrink" style="width:64px" title="Count" />
          <select id="newCountRulePeriod" class="shrink" style="width:100px"><option value="daily">Daily</option><option value="weekly">Weekly</option></select>
          <button class="btn shrink" data-action="addCountRule">Add target</button>
        </div>
      </div>
      <div class="action-hub-panel block-card">
        <h3 class="action-hub-heading">Reminders due today</h3>
        <div class="action-hub-list">${remRows || `<p class="note" style="margin:0">No reminders due — add in Reminders tab or below.</p>`}</div>
        <div class="row" style="margin-top:8px">
          <input type="text" id="hubRemText" placeholder="Quick reminder..." style="flex:1" />
          <select id="hubRemKind" class="shrink" style="width:110px"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="once">Once</option></select>
          <button class="btn shrink" data-action="addHubReminder">Add</button>
        </div>
      </div>
      <div class="action-hub-panel block-card">
        <h3 class="action-hub-heading">Tasks</h3>
        <div class="task-grid action-hub-tasks">${taskRows || `<p class="note" style="margin:0">No open tasks.</p>`}</div>
        <div class="row task-add-row" style="margin-top:10px">
          <input type="text" id="hubTaskText" placeholder="Add task..." />
          <button class="btn shrink" data-action="addHubTask">Add</button>
        </div>
      </div>
      ${alerts ? `<details class="action-hub-alerts"><summary>Context alerts (${(alerts.match(/action-alert/g) || []).length})</summary><div class="action-hub-alert-list">${alerts}</div></details>` : ""}
    </div>
  </section>`;
}

function todayCoolSpotHtml() {
  const spot = Store.coolSpotToday();
  const text = spot ? (spot.text || "") : "";
  const hasPhoto = spot && (spot.blobId || spot.data);
  const inlineSrc = spot && spot.data && !spot.blobId
    ? `data:${spot.mime || "image/jpeg"};base64,${spot.data}`
    : "";
  const photoPreview = hasPhoto
    ? `<button type="button" class="cool-spot-preview cool-spot-thumb"${spot.blobId ? ` data-blob-id="${esc(spot.blobId)}"` : ""} data-action="viewCoolSpot" data-id="${esc(spot.id)}" title="View photo">
        ${inlineSrc ? `<img src="${inlineSrc}" alt="" />` : `<span class="fit-photo-placeholder">…</span>`}
       </button>`
    : "";
  return `<div class="card block-card cool-spot-card">
    <div class="cool-spot-head">
      <div>
        <h2>Coolest thing today</h2>
        <span class="sub">Something that caught your eye — words or a photo</span>
      </div>
      <button class="btn ghost sm" data-action="browseCoolSpots">Browse all</button>
    </div>
    <textarea id="coolSpotText" rows="3" placeholder="A sunset, a clever algorithm, a stranger's kindness…">${esc(text)}</textarea>
    <div class="cool-spot-actions">
      ${photoPreview}
      <input type="file" id="coolSpotPhotoFile" accept="image/*" capture="environment" style="display:none" />
      <button class="btn ghost sm" data-action="pickCoolSpotPhoto">Add photo</button>
      ${hasPhoto ? `<button class="btn ghost sm" data-action="clearCoolSpotPhoto">Remove photo</button>` : ""}
      <button class="btn sm" data-action="saveCoolSpot">Save</button>
    </div>
  </div>`;
}

function monthFocusEditorHtml() {
  const mf = Store.ensureMonthFocus();
  const rows = mf.items.map((it) => `
    <div class="check-row month-focus-row${it.done ? " done" : ""}">
      <span class="checkbox" data-action="toggleMonthFocus" data-id="${esc(it.id)}">${it.done ? "✓" : ""}</span>
      <input type="text" class="month-focus-input" data-action="saveMonthFocusText" data-id="${esc(it.id)}" value="${esc(it.text || "")}" placeholder="What you're focusing on this month" />
      <button class="icon-btn" data-action="delMonthFocus" data-id="${esc(it.id)}">✕</button>
    </div>`).join("");
  return `<div class="list month-focus-list">${rows || C.empty("Add your own focus items — no presets required.")}</div>
    <div class="row" style="margin-top:10px">
      <input type="text" id="newMonthFocus" placeholder="e.g. Graph algorithms deep dive" style="flex:1" />
      <button class="btn shrink" data-action="addMonthFocus">Add</button>
    </div>
    <p class="note">Fully yours — edit, check off, or delete anytime. Optional curriculum tracks live in the Curriculum tab.</p>`;
}

function scheduleBlockEditorHtml(blocks, kind) {
  return blocks.map((b) => {
    const titleKey = kind === "weekly" ? "day" : "block";
    const titleVal = b[titleKey] || "";
    const items = (b.items || []).map((it) => `
      <li class="schedule-edit-item">
        <input type="text" data-action="saveSchedItem" data-kind="${esc(kind)}" data-block="${esc(b.id)}" data-id="${esc(it.id)}" value="${esc(it.text || "")}" />
        <button class="icon-btn" data-action="delSchedItem" data-kind="${esc(kind)}" data-block="${esc(b.id)}" data-id="${esc(it.id)}">✕</button>
      </li>`).join("");
    return `<div class="schedule-edit-block">
      <div class="schedule-edit-head">
        <input type="text" class="schedule-block-title" data-action="saveSchedBlockTitle" data-kind="${esc(kind)}" data-id="${esc(b.id)}" value="${esc(titleVal)}" />
        <button class="icon-btn" data-action="delSchedBlock" data-kind="${esc(kind)}" data-id="${esc(b.id)}">✕</button>
      </div>
      <ul class="schedule-edit-items">${items}</ul>
      <button class="btn ghost sm" data-action="addSchedItem" data-kind="${esc(kind)}" data-block="${esc(b.id)}">+ Item</button>
    </div>`;
  }).join("");
}

function todayScheduleSectionHtml(wd) {
  const daily = Store.ensureDailySchedule();
  const weekly = Store.ensureWeeklySchedule();
  const weekDay = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][wd] || wd;
  return `<section class="today-section">
    <div class="today-section-head">
      <h2>Your timetable</h2>
      <span class="sub">Edit daily blocks & weekly plan · today is ${esc(weekDay)}</span>
    </div>
    <div class="grid grid-2 block-row">
      <div class="card">
        <h2>Daily rhythm <button class="btn ghost sm" data-action="addSchedBlock" data-kind="daily">+ Block</button></h2>
        <div class="schedule-editor">${scheduleBlockEditorHtml(daily, "daily")}</div>
      </div>
      <div class="card">
        <h2>This week <button class="btn ghost sm" data-action="addSchedBlock" data-kind="weekly">+ Day</button></h2>
        <div class="schedule-editor">${scheduleBlockEditorHtml(weekly, "weekly")}</div>
      </div>
    </div>
  </section>`;
}

/* ============================ TODAY ============================ */
Views.today = function () {
  const s = Store.get();
  const layout = Store.ensureTodayLayout();
  const editor = !!(typeof UI !== "undefined" && UI.todayEditor);
  const vis = (key) => layout.blocks.find((b) => b.key === key)?.visible !== false;

  const editorBar = editor
    ? `<div class="card block-card" style="margin-bottom:16px"><h2>Layout editor</h2><div class="list">${
        layout.blocks.slice().sort((a, b) => a.order - b.order).map((b) => `
        <div class="list-item"><div class="main"><div class="t">${esc(b.label)}</div><div class="d">${esc(b.key)} · ${b.visible ? "visible" : "hidden"}</div></div>
          <button class="icon-btn" data-action="todayBlockUp" data-id="${b.id}">↑</button>
          <button class="icon-btn" data-action="todayBlockDown" data-id="${b.id}">↓</button>
          <button class="btn ghost sm" data-action="todayBlockToggle" data-id="${b.id}">${b.visible ? "Hide" : "Show"}</button>
        </div>`).join("")
      }</div><button class="btn ghost sm" data-action="toggleTodayEditor" style="margin-top:10px">Done editing</button></div>`
    : `<div style="margin-bottom:12px"><button class="btn ghost sm" data-action="toggleTodayEditor">Customize Today layout</button></div>`;

  const log = Store.dayLog();
  const items = Store.checklist();
  const total = items.length;
  const done = items.filter((c) => log.checks[c.id]).length;
  const target = Store.proteinTarget();
  const proteinNow = Store.proteinLogged();
  const proteinPct = target ? (proteinNow / target) * 100 : 0;
  const wd = todayWeekday();

  const checklist = items.map((c) => C.habitTile(c, { done: !!log.checks[c.id], editable: true })).join("");

  const taskList = (s.customTasks || []).slice().sort((a, b) => (a.priority || 2) - (b.priority || 2));
  const activeTasks = taskList.filter((t) => !t.done);
  const doneTodayTasks = taskList.filter((t) => t.done && (t.created || "") === todayStr());
  const customTasksHtml = (activeTasks.length || doneTodayTasks.length)
    ? [...activeTasks, ...doneTodayTasks].map((t) => C.taskTile(t, { editable: true })).join("")
    : `<div class="empty">No tasks. Add one below.</div>`;

  const focusHtml = monthFocusEditorHtml();
  const thinkPool = s.thinkAbout || [];
  let randThink = null;
  if (thinkPool.length) {
    const pinnedId = typeof UI !== "undefined" && UI.todayThinkId;
    randThink = pinnedId ? thinkPool.find((t) => t.id === pinnedId) : null;
    if (!randThink) randThink = thinkPool[Math.floor(Math.random() * thinkPool.length)];
  }

  const topGoals = (s.goals || []).slice().sort((a, b) => (b.priority || 5) - (a.priority || 5)).slice(0, 4);
  const goalsHtml = topGoals.length
    ? topGoals.map((g) => {
        const ms = g.milestones || [];
        const pct = ms.length ? (ms.filter((m) => m.done).length / ms.length) * 100 : 0;
        const prio = g.priority || 5;
        const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline + "T00:00:00") - new Date(todayStr())) / 86400000) : null;
        const dtag = daysLeft === null ? "" : daysLeft < 0 ? C.tag("overdue", "bad") : C.tag(daysLeft + "d", daysLeft <= 7 ? "warn" : "accent");
        return `<div style="margin-bottom:12px">
          <div class="kpi-mini" style="justify-content:space-between;margin-bottom:5px"><span>${C.tag("P" + prio, prio >= 8 ? "bad" : prio >= 5 ? "warn" : "accent")} ${esc(g.title)}</span><span>${dtag}</span></div>
          ${C.bar(pct, pct >= 100 ? "good" : "")}
        </div>`;
      }).join("")
    : C.empty("No goals yet — add some in the Goals tab.");

  const dueReminders = Store.remindersDueOn();
  const remindersHtml = dueReminders.length
    ? dueReminders.map((r) => {
        const rdone = Store.reminderDone(r.id);
        return `<li class="check-row${rdone ? " done" : ""}">
          <span class="checkbox" data-action="toggleReminderDone" data-id="${r.id}">${rdone ? "✓" : ""}</span>
          <span class="check-label">${esc(r.text)}${r.time ? ` <span class="check-meta">${esc(r.time)}</span>` : ""}</span>
        </li>`;
      }).join("")
    : C.empty("Nothing due today.");

  const today = todayStr();
  const quickTrackers = (s.trackers || []).filter((t) => t.type !== "note");
  const trackersHtml = quickTrackers.length
    ? quickTrackers.map((t) => {
        if (t.type === "habit") {
          const tdone = !!t.entries[today];
          return `<li class="check-row${tdone ? " done" : ""}">
            <span class="checkbox" data-action="toggleTrackerHabit" data-id="${t.id}">${tdone ? "✓" : ""}</span>
            <span class="check-label">${esc(t.icon || "")} ${esc(t.name)}</span>
          </li>`;
        }
        return `<li class="check-row">
          <span class="check-label">${esc(t.icon || "")} ${esc(t.name)}</span>
          <input type="number" id="trk_${t.id}" value="${t.entries[today] || ""}" placeholder="0" style="width:80px;text-align:right" />
          <span class="check-meta">${esc(t.unit || "")}</span>
          <button class="btn ghost sm shrink" data-action="logTrackerNumber" data-id="${t.id}">Log</button>
        </li>`;
      }).join("")
    : C.empty("No quick trackers. Add some in the Trackers tab.");

  const metrics = DATA.successMetrics.map((m) => {
    const cur = Store.metricCount(m.key);
    const pct = (cur / m.target) * 100;
    return `<div style="margin-bottom:14px">
      <div class="kpi-mini" style="justify-content:space-between;margin-bottom:6px">
        <span>${esc(m.label)}</span><b>${cur} / ${m.target}</b>
      </div>${C.bar(pct, pct >= 100 ? "good" : "")}</div>`;
  }).join("");

  // on the horizon — next milestones with live countdowns
  const upMs = Store.upcomingMilestones ? Store.upcomingMilestones().slice(0, 3) : [];
  const horizonHtml = upMs.length
    ? upMs.map((m) => {
        const d = Store.daysUntil(m.date);
        return `<div class="list-item">
          <div class="main"><div class="t">${esc(m.title)}</div><div class="d">${m.date ? prettyDate(m.date) : ""}${d != null ? ` · ${d}d left` : ""}</div></div>
          <span class="live-countdown" data-deadline="${esc(m.date || "")}">…</span>
        </div>`;
      }).join("")
    : C.empty("No milestones yet — add one in Horizon.");

  // inbox + waiting-for
  const inboxCount = (s.inbox || []).length;
  const dueFollowUps = Store.followUpsDue ? Store.followUpsDue() : [];
  const captureHtml = `
    <p class="note inbox-howto"><strong>Inbox:</strong> Capture anything fast (thoughts, links, todos) without deciding what it is. Open <em>Inbox → Triage</em> to sort each item into a task, idea, note, or follow-up — or triage inline from the queue.</p>
    <div class="kpi-mini" style="justify-content:space-between;margin-bottom:10px"><span>Inbox to triage</span><b>${inboxCount}</b></div>
    ${dueFollowUps.length
      ? `<h3>Waiting on (due)</h3>` + dueFollowUps.slice(0, 5).map((f) => {
          const d = Store.daysUntil(f.due);
          return `<div class="check-row"><span class="check-label">${esc(f.text)}${f.who ? ` <span class="check-meta">from ${esc(f.who)}</span>` : ""}</span>${d < 0 ? C.tag("overdue", "bad") : C.tag("due", "warn")}</div>`;
        }).join("")
      : C.empty("No follow-ups due.")}`;

  const remaining = total - done;
  const greetSub = remaining > 0
    ? `${prettyDate(todayStr())} · ${remaining} checklist item${remaining === 1 ? "" : "s"} left`
    : `${prettyDate(todayStr())} · checklist complete · ${Store.streak()} day streak`;

  const name = (s.meta && s.meta.profile && s.meta.profile.name || "").trim();
  const nudgesBlock = vis("nudges") ? todayActionHubHtml() : "";

  const html = `
  ${editorBar}
  ${todaySyncBarHtml()}
  ${vis("greeting") ? `<div class="greeting">
    <div class="hi">${greetWord()}${name ? " · " + esc(name) : ""}</div>
    <div class="sub">${greetSub}</div>
  </div>
  ${todayFocusHeroHtml()}` : ""}
  ${vis("health") ? todayHealthStripHtml() : ""}
  ${vis("dayRunner") ? todayDayRunnerHtml() : ""}
  ${vis("stats") ? `<div class="grid grid-4 block-row" style="margin-bottom:18px">
    ${C.stat({ label: "Daily checklist", value: `${done}<small>/${total}</small>`, accent: done === total })}
    ${C.stat({ label: "Protein", value: proteinNow, unit: `/ ${target} g` })}
    ${C.stat({ label: "Steps", value: (log.steps || 0).toLocaleString() })}
    ${C.stat({ label: "Streak", value: Store.streak(), unit: "days" })}
  </div>` : ""}
  ${nudgesBlock || ""}
  ${vis("coolSpot") ? todayCoolSpotHtml() : ""}
  ${vis("checklist") ? `<section class="today-section" id="todayMustDo">
    <div class="today-section-head">
      <h2>Must-do today</h2>
      <span class="sub">${done}/${total} habits · Top 3 lives in Action center above</span>
    </div>
    <div class="card block-card">
      <h2>Daily habits <span class="sub">${done}/${total} done · tap to check off</span></h2>
      <div class="habit-grid">${checklist || C.empty("Add habits below.")}</div>
      <div class="divider"></div>
      <div class="row">
        <input type="text" id="newCheckLabel" placeholder="Add a daily habit" />
        <select id="newCheckPrio" class="shrink" style="width:90px" title="Priority">
          <option value="1">High</option><option value="2" selected>Med</option><option value="3">Low</option>
        </select>
        <input type="color" id="newCheckColor" class="shrink color-swatch" value="#6ee7b7" title="Tile color" />
        <button class="btn shrink" data-action="addCheck">Add</button>
      </div>
      <div class="row" style="margin-top:8px">
        <label class="field" style="margin:0;flex:1"><span>Log steps</span>
          <input type="number" id="stepsInput" placeholder="${log.steps || 0}" min="0" /></label>
        <button class="btn shrink" data-action="saveSteps">Save</button>
      </div>
      ${todaySheetsBarHtml()}
    </div>
  </section>` : ""}
  ${vis("monthFocus") ? `<section class="today-section">
    <div class="today-section-head">
      <h2>Month focus</h2>
      <span class="sub">${esc(prettyMonth(Store.ensureMonthFocus().month))} · fully editable, no presets</span>
    </div>
    <div class="card">${focusHtml}</div>
  </section>` : ""}
  ${vis("curriculum") ? `<div class="block-row" style="margin-top:18px">
    <div class="card">
      <h2>Think about <span class="sub">something to ponder</span></h2>
      ${randThink
        ? `<div class="callout">${esc(randThink.text)}<div class="note" style="margin-top:8px">parked ${prettyDate(randThink.date)}</div></div>
           <button class="btn ghost sm" style="margin-top:10px" data-action="rerollThink">↻ Another</button>`
        : C.empty("Nothing yet — add an open question below.")}
      <div class="divider"></div>
      <div class="row">
        <input type="text" id="quickThink" placeholder="Open question to revisit…" />
        <button class="btn shrink" data-action="quickThink">Add</button>
      </div>
    </div>
  </div>` : ""}
  ${(vis("goals") || vis("horizon")) ? todayNorthStarHtml(goalsHtml, horizonHtml) : ""}
  ${vis("goals") ? `<div class="grid grid-2 block-row" style="margin-top:18px">
    <div class="card">
      <h2>Reminders due today <span class="sub">manage in Reminders</span></h2>
      <ul class="checklist">${remindersHtml}</ul>
    </div>
    <div class="card">
      <h2>Trackers <span class="sub">your custom sections</span></h2>
      <ul class="checklist">${trackersHtml}</ul>
    </div>
  </div>` : ""}
  ${vis("horizon") ? `<div class="block-row" style="margin-top:18px">
    <div class="card">
      <h2>Inbox &amp; waiting-for</h2>
      ${captureHtml}
    </div>
  </div>` : ""}
  ${vis("metrics") ? `<div class="grid grid-2 block-row" style="margin-top:18px">
    <div class="card">
      <h2>12-week scoreboard</h2>
      ${metrics}
    </div>
    <div class="card">
      <h2>Journal & mood</h2>
      <div class="pill-row" style="margin-bottom:12px">
        ${[1,2,3,4,5].map((m) => `<button class="pill ${log.mood === m ? "active" : ""}" data-action="setMood" data-m="${m}" title="Mood ${m}">${MOOD_LABELS[m]}</button>`).join("")}
      </div>
      <textarea data-action="saveJournal" placeholder="Write today's reflection...">${esc(log.journal || "")}</textarea>
      <p class="note">Full history and mood trend live in the Journal tab.</p>
    </div>
  </div>` : ""}
  ${vis("schedule") ? todayScheduleSectionHtml(wd) : ""}
  `;
  return typeof Exp !== "undefined" ? Exp.wrap("today", html) : html;
};

/* Fitness view moved to js/views.fitness.js */

/* ============================ CSE — moved to views.cse.js ============================ */

/* ============================ PROJECT — moved to views.project.js ============================ */

/* ============================ FLUTE — moved to views.flute.js ============================ */

/* ============================ OPPORTUNITIES — moved to views.opportunities.js ============================ */

/* ============================ IDEAS — moved to views.ideas.js ============================ */

/* Weekly review — moved to views.reviews.js (legacy alias below) */
Views.review = function () {
  if (typeof UI !== "undefined") { UI.reviewsTab = UI.reviewsTab || "overview"; }
  return Views.reviews();
};

/* ============================ CURRICULUM — moved to views.curriculum.js ============================ */

/* History — moved to views.history.js */
