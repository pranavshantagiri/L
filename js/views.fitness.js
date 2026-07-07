/* Fitness — interactive blocks: week plan, routines, live session, history */
const FIT_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

Views.fitness = function () {
  const ui = (typeof UI !== "undefined") ? UI : { fitTab: "overview" };
  const tab = ui.fitTab || "overview";
  const tabs = [["overview", "Overview"], ["calisthenics", "Calisthenics"], ["routines", "Routines"], ["session", "Workout"], ["log", "History"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setFitTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "routines") html = fitnessRoutinesView(tabs);
  else if (tab === "session") html = fitnessSessionView(tabs);
  else if (tab === "log") html = fitnessLogView(tabs);
  else if (tab === "calisthenics") html = fitnessCalisthenicsView(tabs);
  else html = fitnessOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("fitness", html) : html;
};

function fitnessTabsHtml(tabs) {
  return `<div class="fit-tabs pill-row">${tabs}</div>`;
}

function fitProgressPhotoSection() {
  const st = Store.progressPhotoStatus();
  const photos = Store.progressPhotosRecent(8);
  let panelClass = "fit-photo-panel block-card";
  let badge = "";
  if (st.thisWeekDone) {
    badge = `<span class="fit-photo-badge done">This week done</span>`;
  } else if (st.isFriday) {
    panelClass += " due-today";
    badge = `<span class="fit-photo-badge due-today">Due today</span>`;
  } else if (st.overdue) {
    panelClass += " overdue";
    badge = `<span class="fit-photo-badge overdue">Overdue — take it now</span>`;
  } else {
    badge = `<span class="fit-photo-badge upcoming">Friday ${prettyDate(st.weekFriday)} · ${st.daysUntil}d</span>`;
  }

  const thumbs = photos.map((p) => {
    const src = p.data ? `data:${p.mime || "image/jpeg"};base64,${p.data}` : "";
    const blobAttr = p.blobId ? ` data-blob-id="${esc(p.blobId)}"` : "";
    return `<button type="button" class="fit-photo-thumb"${blobAttr} data-action="viewProgressPhoto" data-id="${esc(p.id)}" title="${esc(p.date)}">
      ${src ? `<img src="${src}" alt="" loading="lazy" />` : `<span class="fit-photo-placeholder">…</span>`}
      <span class="fit-photo-thumb-date">${esc((p.date || "").slice(5))}</span>
    </button>`;
  }).join("");

  return `<div class="${panelClass}">
    <div class="fit-panel-head">
      <div>
        <h2>Weekly progress photo</h2>
        <p class="d">Every Friday — same pose, same lighting. Non-negotiable.</p>
      </div>
      ${badge}
    </div>
    <div class="fit-photo-actions">
      <button class="btn" data-action="openProgressPhotoCapture">${st.thisWeekDone ? "Retake this week" : "Take photo"}</button>
      <input type="file" id="fitPhotoQuickFile" accept="image/*" capture="user" style="display:none" />
      <button class="btn ghost" data-action="triggerFitPhotoFile">From gallery</button>
    </div>
    ${photos.length ? `<div class="fit-photo-gallery">${thumbs}</div>` : `<p class="note" style="margin:0">No photos yet. Start this Friday.</p>`}
  </div>`;
}

function fitnessOverviewView(tabs) {
  const s = Store.get();
  const log = Store.dayLog();
  const p = s.meta.profile;
  const target = Store.proteinTarget();
  const proteinNow = Store.proteinLogged();
  const proteinPct = target ? (proteinNow / target) * 100 : 0;
  const todayRoutine = Store.routineForToday();
  const sess = s.activeFitnessSession;
  const routines = Store.fitRoutines();
  const stats = Store.fitnessStats();
  const todayDow = new Date().getDay();
  const prog = sess ? Store.sessionSetProgress(sess) : null;

  let hero = "";
  if (sess) {
    const routine = Store.routineById(sess.routineId);
    hero = `<div class="fit-hero block-card active-session">
      <div class="fit-hero-main">
        <span class="eyebrow">Session in progress</span>
        <h2>${routine ? esc(routine.name) : "Workout"}</h2>
        <div class="fit-hero-meta">
          ${C.fitRing(prog.pct, `${prog.done}/${prog.total}`)}
          <div>
            <div class="fit-elapsed" data-started-at="${sess.startedAt || Date.now()}">00:00</div>
            <p class="d">${prog.done}/${prog.total} sets</p>
          </div>
        </div>
      </div>
      <div class="fit-hero-actions">
        <button class="btn" data-action="setFitTab" data-tab="session">Continue workout</button>
        <button class="btn ghost" data-action="completeFitSession">Finish</button>
      </div>
    </div>`;
  } else if (todayRoutine) {
    const exCount = (todayRoutine.exercises || []).length;
    hero = `<div class="fit-hero block-card">
      <div class="fit-hero-main">
        <span class="eyebrow">Scheduled today</span>
        <h2>${esc(todayRoutine.name)}</h2>
        <p class="d">${exCount} exercise${exCount === 1 ? "" : "s"} · tap Start to track sets</p>
      </div>
      <button class="btn" data-action="startFitSession" data-id="${esc(todayRoutine.id)}">Start workout</button>
    </div>`;
  } else {
    hero = `<div class="fit-hero block-card fit-hero-rest">
      <div class="fit-hero-main">
        <span class="eyebrow">${FIT_DAY_NAMES[todayDow]}</span>
        <h2>Rest day</h2>
        <p class="d">No routine scheduled — pick one from the week or Routines tab.</p>
      </div>
      <button class="btn ghost" data-action="setFitTab" data-tab="routines">Browse routines</button>
    </div>`;
  }

  const quickRoutines = routines.slice(0, 4).map((r) => {
    const color = safeCssColor(r.color) || "var(--accent)";
    const days = (r.days || []).map((d) => FIT_DAY_NAMES[d]).join(" · ") || "unscheduled";
    return `<button type="button" class="fit-routine-tile" data-action="startFitSession" data-id="${esc(r.id)}" style="--tile-accent:${color}">
      <span class="fit-routine-tile-name">${esc(r.name)}</span>
      <span class="fit-routine-tile-meta">${(r.exercises || []).length} ex · ${esc(days)}</span>
    </button>`;
  }).join("");

  const foods = (DATA.proteinFoods || []).slice(0, 6).map((f) =>
    `<button type="button" class="fit-food-chip" data-action="addProtein" data-g="${f.protein}">${esc(f.food)} <b>+${f.protein}g</b></button>`).join("");

  const cal = Store.calisthenicsStatus();
  const calSlots = cal.labels.map((label, i) => {
    const on = !!cal.slots[i];
    return `<button type="button" class="calisthenics-slot${on ? " done" : ""}" data-action="toggleCalisthenics" data-slot="${i}">
      <span class="calisthenics-slot-label">${esc(label)}</span>
      <span class="calisthenics-slot-state">${on ? "Done ✓" : "Todo"}</span>
    </button>`;
  }).join("");

  const prFields = Store.strengthPRFields();
  const prBest = Store.strengthPRBest();
  const prRecent = Store.strengthPRRecent(6);
  const prStatCards = prFields.map((f) => {
    const b = prBest[f.key];
    return C.stat({ label: f.label, value: b ? b.value : "—", unit: b ? f.unit : "", accent: !!b });
  }).join("");
  const prLogRows = prRecent.map((e) => {
    const bits = prFields.filter((f) => +(e[f.key] || 0) > 0).map((f) => `${f.label}: ${e[f.key]}${f.unit === "sec" ? "s" : f.unit === "kg" ? " kg" : ""}`).join(" · ");
    return `<div class="list-item"><div class="main"><div class="t">${prettyDate(e.date)}</div><div class="d">${esc(bits || "—")}${e.note ? " · " + esc(e.note) : ""}</div></div>
      <button class="icon-btn" data-action="delStrengthPR" data-id="${esc(e.id)}">✕</button></div>`;
  }).join("");

  return `${C.viewHead("Fitness", "Tap a block — week plan, routines, PRs.")}
  ${fitnessTabsHtml(tabs)}
  ${hero}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${[
    C.hubTile({ id: "session", title: "Workout", sub: sess ? "Session active" : todayRoutine ? esc(todayRoutine.name) : "Start a session", pct: sess && prog ? prog.pct : todayRoutine ? 40 : 0, meta: "Live tracking", action: "setFitTab", tab: "session", mega: true, active: !!sess }),
    C.hubTile({ id: "routines", title: "Routines", sub: `${routines.length} routines`, pct: Math.min(100, stats.weekSessions * 20), meta: `${stats.weekSessions} this week`, action: "setFitTab", tab: "routines", mega: true }),
    C.hubTile({ id: "log", title: "History", sub: `${stats.totalSessions} logged`, pct: Math.min(100, stats.streak * 10), meta: `${stats.streak} day streak`, action: "setFitTab", tab: "log", mega: true }),
    ...routines.slice(0, 5).map((r) => {
      const exCount = (r.exercises || []).length;
      const days = (r.days || []).map((d) => FIT_DAY_NAMES[d]).join(" · ") || "any day";
      const isToday = todayRoutine && todayRoutine.id === r.id;
      return C.hubTile({ id: r.id, title: r.name, sub: `${exCount} exercises`, pct: isToday ? 50 : 0, meta: days, action: "startFitSession", mega: true, active: isToday });
    }),
  ].join("")}
  ${fitProgressPhotoSection()}
  <div class="fit-stat-grid block-row">
    ${C.stat({ label: "This week", value: stats.weekSessions, unit: "sessions", accent: stats.weekSessions >= 3 })}
    ${C.stat({ label: "Streak", value: stats.streak, unit: "days", accent: stats.streak >= 3 })}
    ${C.stat({ label: "Calisthenics", value: cal.done, unit: `/ ${cal.target} today`, accent: cal.done >= cal.target })}
    ${C.stat({ label: "Total logged", value: stats.totalSessions, unit: "workouts" })}
  </div>

  <div class="fit-panel block-card">
    <div class="fit-panel-head">
      <h2>Calisthenics · 3× daily</h2>
      <span class="d">Morning, afternoon, evening — mark each round when done</span>
    </div>
    <div class="calisthenics-grid">${calSlots}</div>
    <div class="pill-row" style="margin-top:12px">
      <button class="btn ghost sm" data-action="setFitTab" data-tab="calisthenics">Open full program →</button>
    </div>
  </div>

  <div class="fit-panel block-card">
    <div class="fit-panel-head"><h2>Week schedule</h2><span class="d">Click a day to start that routine</span></div>
    ${C.fitWeekBar(routines, todayDow)}
  </div>

  <div class="fit-panel block-card block-row">
    <div class="fit-panel-head">
      <h2>Strength PRs</h2>
      <span class="d">Track max pushups, pull-ups, plank hold, and pull weight — not body fat</span>
    </div>
    <div class="grid grid-4" style="margin-bottom:14px">${prStatCards}</div>
    <div class="fit-recovery-grid" style="margin-bottom:12px">
      <label class="fit-input-block"><span>Pushups</span><input type="number" min="0" id="prPushups" placeholder="${prBest.pushups ? prBest.pushups.value : "40"}" /></label>
      <label class="fit-input-block"><span>Pull-ups</span><input type="number" min="0" id="prPullups" placeholder="${prBest.pullups ? prBest.pullups.value : "12"}" /></label>
      <label class="fit-input-block"><span>Plank (sec)</span><input type="number" min="0" id="prPlank" placeholder="${prBest.plankSec ? prBest.plankSec.value : "90"}" /></label>
      <label class="fit-input-block"><span>Pull weight (kg)</span><input type="number" min="0" step="0.5" id="prPullWeight" placeholder="${prBest.pullWeightKg ? prBest.pullWeightKg.value : "60"}" /></label>
      <label class="fit-input-block"><span>Note</span><input type="text" id="prNote" placeholder="fresh, strict form" /></label>
      <button class="btn shrink" data-action="logStrengthPR">Log PR test</button>
    </div>
    ${prLogRows ? `<div class="list">${prLogRows}</div>` : `<p class="note" style="margin:0">No PR tests logged yet.</p>`}
  </div>

  <div class="grid grid-2 block-row">
    <div class="fit-panel block-card">
      <div class="fit-panel-head"><h2>Quick start</h2></div>
      <div class="fit-routine-grid">${quickRoutines || C.empty("Add routines in the Routines tab.")}</div>
    </div>
    <div class="fit-panel block-card">
      <div class="fit-panel-head"><h2>Recovery</h2><span class="d">Sleep only — calories come from Nutrition meals</span></div>
      <div class="fit-recovery-grid">
        <label class="fit-input-block"><span>Sleep (h)</span><input type="number" step="0.5" id="sleepInput" value="${log.sleepHours || ""}" /></label>
        <button class="btn" data-action="saveRecovery">Save</button>
      </div>
    </div>
  </div>

  <div class="grid grid-2 block-row">
    <div class="fit-panel block-card">
      <h2>Weekly sessions</h2>
      ${typeof Charts !== "undefined" ? Charts.bars(Store.fitnessWeeklySessionCounts(8), { height: 100 }) : ""}
    </div>
    <div class="fit-panel block-card">
      <h2>Exercise progression</h2>
      ${fitnessProgressionPanel()}
    </div>
  </div>

  <div class="grid grid-2 block-row">
    <div class="fit-panel block-card">
      ${proteinBannerHtml(false)}
    </div>
    <div class="fit-panel block-card">
      <div class="fit-panel-head"><h2>Quick protein</h2><span class="d">Logs to Nutrition meals</span></div>
      <div class="fit-food-grid">${foods}</div>
    </div>
  </div>`;
}

function fitnessCalisthenicsView(tabs) {
  Store.ensureCalisthenicsRoutine();
  const program = Store.calisthenicsProgram();
  const warmup = Store.calisthenicsWarmupStatus();
  const cal = Store.calisthenicsStatus();

  const warmupHtml = warmup.items.map((w) => {
    const on = !!warmup.checks[w.id];
    return `<li class="check-row${on ? " done" : ""}">
      <span class="checkbox" data-action="toggleCalisthenicsWarmup" data-id="${esc(w.id)}">${on ? "✓" : ""}</span>
      <span class="check-label">${esc(w.label)}</span>
    </li>`;
  }).join("");

  const sectionHtml = program.sections.map((sec) => {
    const exBlocks = (sec.exercises || []).map((ex) => {
      const steps = (ex.progressions || []).map((p) => {
        const cls = p.current ? " current" : p.done ? " done" : "";
        return `<div class="cal-prog-step${cls}">
          <span class="cal-prog-dot">${p.done ? "✓" : p.current ? "●" : "○"}</span>
          <div class="main">
            <div class="t">${esc(p.label)}</div>
            ${p.cue ? `<div class="d">${esc(p.cue)}</div>` : ""}
          </div>
          ${p.current ? `<button class="btn ghost xs" data-action="advanceCalisthenics" data-id="${esc(ex.id)}">Level up</button>` : ""}
        </div>`;
      }).join("");
      return `<div class="card block-card" style="margin-bottom:12px">
        <div class="kpi-mini" style="justify-content:space-between;margin-bottom:10px">
          <span class="t">${esc(ex.label)}</span>
          <span class="check-meta">Step ${ex.level + 1}/${ex.max + 1}</span>
        </div>
        <div class="cal-prog-ladder">${steps}</div>
        <div class="pill-row" style="margin-top:10px">
          <button class="btn ghost xs" data-action="regressCalisthenics" data-id="${esc(ex.id)}" ${ex.level <= 0 ? "disabled" : ""}>← Easier</button>
          <button class="btn ghost xs" data-action="advanceCalisthenics" data-id="${esc(ex.id)}" ${ex.level >= ex.max ? "disabled" : ""}>Harder →</button>
        </div>
      </div>`;
    }).join("");
    return `<div class="cal-section">
      <h2>${esc(sec.label)}</h2>
      <div class="grid grid-1">${exBlocks}</div>
    </div>`;
  }).join("");

  const calSlots = cal.labels.map((label, i) => {
    const on = !!cal.slots[i];
    return `<button type="button" class="calisthenics-slot${on ? " done" : ""}" data-action="toggleCalisthenics" data-slot="${i}">
      <span class="calisthenics-slot-label">${esc(label)}</span>
      <span class="calisthenics-slot-state">${on ? "Done ✓" : "Todo"}</span>
    </button>`;
  }).join("");

  return `${C.viewHead("Fitness · Calisthenics", "Warmup, skill progressions, 3× daily rounds.")}
  ${fitnessTabsHtml(tabs)}
  <div class="grid grid-2 block-row" style="margin-bottom:18px">
    ${C.stat({ label: "Warmup", value: warmup.done, unit: `/ ${warmup.total}`, accent: warmup.done === warmup.total && warmup.total > 0 })}
    ${C.stat({ label: "Rounds today", value: cal.done, unit: `/ ${cal.target}`, accent: cal.done >= cal.target })}
  </div>
  <div class="fit-panel block-card" style="margin-bottom:18px">
    <div class="fit-panel-head"><h2>Warmup</h2><span class="d">Before every round — elbows, wrists, hips, shoulders</span></div>
    <ul class="checklist">${warmupHtml || C.empty("No warmup items.")}</ul>
  </div>
  <div class="fit-panel block-card" style="margin-bottom:18px">
    <div class="fit-panel-head"><h2>3× daily rounds</h2><span class="d">Mark morning, afternoon, evening after warmup + main set</span></div>
    <div class="calisthenics-grid">${calSlots}</div>
  </div>
  ${sectionHtml}
  <div class="fit-panel block-card" style="margin-top:18px">
    <button class="btn" data-action="startFitSession" data-id="routine_calisthenics">Start tracked session</button>
    <span class="note" style="margin-left:10px">Uses your current progression levels as the workout list</span>
  </div>`;
}

function fitnessProgressionPanel() {
  const ui = (typeof UI !== "undefined") ? UI : {};
  const options = Store.trackedExerciseOptions();
  const pick = ui.fitChartExerciseId || (options[0] && options[0].id);
  const pills = options.slice(0, 8).map((o) =>
    `<button class="pill sm ${pick === o.id ? "active" : ""}" data-action="setFitChartExercise" data-id="${esc(o.id)}">${esc(o.name)}</button>`).join("");
  if (!pick) return C.empty("Add exercises to a routine first.");
  const hist = Store.exerciseProgressHistory(pick);
  const chartVals = hist.map((h) => h.kind === "weighted" ? h.maxWeight : h.kind === "time" ? h.maxSec : h.maxReps);
  const chart = typeof Charts !== "undefined" ? Charts.line(chartVals, { height: 72 }) : "";
  const rows = hist.slice(-6).reverse().map((h) => {
    const val = h.kind === "weighted" ? `${h.maxWeight} kg` : h.kind === "time" ? `${h.maxSec}s` : `${h.maxReps} reps`;
    return `<div class="list-item"><div class="main"><div class="t">${prettyDate(h.date)}</div><div class="d">${val} · ${h.setsDone} sets</div></div></div>`;
  }).join("");
  return `${pills ? `<div class="pill-row" style="margin-bottom:12px">${pills}</div>` : ""}
    ${chart}
    ${rows || `<p class="note" style="margin-top:10px">Complete workouts to see trends.</p>`}`;
}

function fitnessRoutinesView(tabs) {
  const ui = (typeof UI !== "undefined") ? UI : {};
  const routines = Store.fitRoutines();
  const expanded = ui.fitRoutineId;

  const cards = routines.map((r) => {
    const isOpen = expanded === r.id;
    const color = safeCssColor(r.color) || "var(--accent)";
    const dayPills = FIT_DAY_NAMES.map((n, i) => {
      const on = (r.days || []).includes(i);
      return `<button type="button" class="fit-day-pill${on ? " on" : ""}" data-action="toggleFitRoutineDay" data-id="${esc(r.id)}" data-day="${i}">${n}</button>`;
    }).join("");
    const exercises = (r.exercises || []).map((e) => C.fitExerciseBlock(e, { routineId: r.id, interactive: false })).join("");
    return `<div class="fit-routine-card block-card${isOpen ? " expanded" : ""}" style="--routine-accent:${color}">
      <div class="fit-routine-card-head">
        <button type="button" class="fit-routine-card-toggle" data-action="toggleFitRoutineExpand" data-id="${esc(r.id)}">
          <span class="fit-routine-dot"></span>
          <span class="fit-routine-card-title">${esc(r.name)}</span>
          <span class="fit-routine-card-sub">${(r.exercises || []).length} exercises · ${(r.days || []).length ? (r.days || []).map((d) => FIT_DAY_NAMES[d]).join(", ") : "no days set"}</span>
        </button>
        <div class="fit-routine-card-btns">
          <button class="btn sm" data-action="startFitSession" data-id="${esc(r.id)}">Start</button>
          <button class="btn ghost sm" data-action="editFitRoutine" data-id="${esc(r.id)}">Edit</button>
          <button class="icon-btn" data-action="delFitRoutine" data-id="${esc(r.id)}">✕</button>
        </div>
      </div>
      ${isOpen ? `<div class="fit-routine-card-body">
        <div class="fit-panel-head"><span class="d">Training days</span></div>
        <div class="fit-day-row">${dayPills}</div>
        <div class="fit-ex-grid">${exercises || C.empty("No exercises — add below.")}</div>
        <div class="row" style="margin-top:12px">
          <input type="text" id="exName_${esc(r.id)}" placeholder="Exercise name" style="flex:2" />
          <input type="text" id="exSets_${esc(r.id)}" placeholder="Sets" class="shrink" style="width:70px" />
          <input type="text" id="exReps_${esc(r.id)}" placeholder="Reps" class="shrink" style="width:80px" />
          <button class="btn shrink" data-action="addFitExerciseInline" data-id="${esc(r.id)}">Add</button>
        </div>
      </div>` : ""}
    </div>`;
  }).join("");

  return `${C.viewHead("Fitness", "Edit routines, schedule days, manage exercises.")}
  ${fitnessTabsHtml(tabs)}
  <div class="fit-panel block-card" style="margin-bottom:16px">
    <div class="fit-panel-head"><h2>New routine</h2></div>
    <div class="row">
      <input type="text" id="routineName" placeholder="Name — Push day" style="flex:1" />
      <input type="color" id="routineColor" class="color-swatch shrink" value="#6ee7b7" title="Accent" />
      <button class="btn shrink" data-action="addFitRoutine">Create</button>
      <button class="btn ghost shrink" data-action="importFitTemplates">Import 4-day split</button>
    </div>
  </div>
  <div class="fit-routine-list">${cards || C.empty("Create a routine or import the default split.")}</div>`;
}

function fitnessSessionView(tabs) {
  const s = Store.get();
  const sess = s.activeFitnessSession;
  if (!sess) {
    const routines = Store.fitRoutines();
    const picks = routines.map((r) =>
      `<button type="button" class="fit-routine-tile" data-action="startFitSession" data-id="${esc(r.id)}" style="--tile-accent:${safeCssColor(r.color) || "var(--accent)"}">
        <span class="fit-routine-tile-name">${esc(r.name)}</span>
        <span class="fit-routine-tile-meta">${(r.exercises || []).length} exercises</span>
      </button>`).join("");
    return `${C.viewHead("Fitness", "Workout")}
    ${fitnessTabsHtml(tabs)}
    <div class="fit-panel block-card">
      <h2>Pick a routine to start</h2>
      <div class="fit-routine-grid">${picks || C.empty("No routines yet.")}</div>
    </div>`;
  }

  const routine = Store.routineById(sess.routineId);
  const prog = Store.sessionSetProgress(sess);
  const rows = (sess.exercises || []).map((e, idx) => {
    const norm = Store.normalizeSessionExercise(e, sess.routineId);
    const prev = idx > 0 ? Store.normalizeSessionExercise(sess.exercises[idx - 1], sess.routineId) : null;
    const active = !norm.done && !norm.skipped && (idx === 0 || (prev && (prev.done || prev.skipped)));
    return C.fitExerciseBlock(norm, { interactive: true, done: norm.done, active, sets: norm.sets });
  }).join("");

  return `${C.viewHead("Fitness", routine ? esc(routine.name) : "Workout")}
  ${fitnessTabsHtml(tabs)}
  <div class="fit-session-header block-card">
    <div class="fit-session-progress">
      ${C.fitRing(prog.pct, `${prog.done}/${prog.total}`)}
      <div>
        <div class="fit-elapsed fit-elapsed-lg" data-started-at="${sess.startedAt || Date.now()}">00:00</div>
        <span class="d">${prog.done} of ${prog.total} sets complete · ${prog.exercisesDone}/${prog.exercisesTotal} exercises</span>
      </div>
    </div>
    <div class="fit-session-actions">
      <button class="btn" data-action="completeFitSession">Finish workout</button>
      <button class="btn ghost" data-action="cancelFitSession">Cancel</button>
    </div>
  </div>
  <div class="fit-ex-grid session">${rows}</div>`;
}

function fitnessLogView(tabs) {
  const sessions = (Store.get().fitnessSessions || []).slice().reverse();
  const routines = Store.fitRoutines();
  const byRoutine = {};
  routines.forEach((r) => { byRoutine[r.id] = r.name; });

  const cards = sessions.slice(0, 40).map((s) => {
    const norm = { ...s, exercises: (s.exercises || []).map((ex) => Store.normalizeSessionExercise(ex, s.routineId)) };
    const prog = Store.sessionSetProgress(norm);
    const exDone = norm.exercises.filter((ex) => ex.done || ((ex.sets || []).some((st) => st.done))).length;
    const name = s.routineName || byRoutine[s.routineId] || "Workout";
    const detail = norm.exercises.map((ex) => {
      const summary = Store.sessionExerciseSummary(ex);
      if (summary === "—" || summary === "skipped") return "";
      return `<div class="fit-log-ex-line"><b>${esc(ex.name)}</b> · ${esc(summary)}</div>`;
    }).filter(Boolean).join("");
    return `<div class="fit-log-card block-card">
      <div class="fit-log-top">
        <div><div class="t">${esc(name)}</div><div class="d">${prettyDate(s.date)}${s.durationMin ? ` · ${s.durationMin} min` : ""}</div></div>
        ${C.fitRing(prog.pct, `${prog.done}/${prog.total}`)}
      </div>
      <div class="fit-log-ex">${exDone} exercise${exDone === 1 ? "" : "s"} · ${prog.done} sets logged</div>
      ${detail ? `<div class="fit-log-detail">${detail}</div>` : ""}
    </div>`;
  }).join("");

  return `${C.viewHead("Fitness", "Session history.")}
  ${fitnessTabsHtml(tabs)}
  ${fitProgressPhotoSection()}
  <div class="fit-log-grid">${cards || C.empty("No completed sessions yet.")}</div>`;
}
