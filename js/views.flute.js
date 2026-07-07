/* Flute — path map, library tray, live practice, recordings */
const FLUTE_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

Views.flute = function () {
  const ui = (typeof UI !== "undefined") ? UI : { fluteTab: "overview" };
  const tab = ui.fluteTab || "overview";
  const tabs = [["overview", "Overview"], ["path", "Path"], ["library", "Library"], ["session", "Practice"], ["log", "History"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setFluteTab" data-tab="${k}">${l}</button>`).join("");

  Store.ensureFlutePath();
  let html = "";
  if (tab === "path") html = flutePathView(tabs);
  else if (tab === "library") html = fluteLibraryView(tabs);
  else if (tab === "session") html = fluteSessionView(tabs);
  else if (tab === "log") html = fluteLogView(tabs);
  else html = fluteOverviewView(tabs);

  const sheet = fluteDetailSheetHtml();
  return typeof Exp !== "undefined" ? Exp.wrap("flute", html, sheet) : html + sheet;
};

function fluteTabsHtml(tabs) {
  return `<div class="flute-tabs pill-row">${tabs}</div>`;
}

function fluteWeekBar() {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayDow = new Date().getDay();
  return `<div class="fit-week">${names.map((n, i) => {
    const nodes = Store.fluteScheduleForDow(i);
    const short = nodes.length ? esc(nodes[0].title.split(" ").slice(0, 2).join(" ")) : "Rest";
    const isToday = i === todayDow;
    if (!nodes.length) {
      return `<div class="fit-week-day rest${isToday ? " today" : ""}"><span class="fit-week-label">${n}</span><span class="fit-week-routine">${short}</span></div>`;
    }
    return `<button type="button" class="fit-week-day scheduled${isToday ? " today" : ""}" data-action="startFluteSession" data-id="${esc(nodes[0].id)}" title="${esc(nodes[0].title)}">
      <span class="fit-week-label">${n}</span><span class="fit-week-routine">${short}</span></button>`;
  }).join("")}</div>`;
}

function fluteRecordingPanel() {
  const st = Store.fluteRecordingStatus();
  let panelClass = "flute-record-panel block-card";
  let badge = "";
  if (st.thisWeekDone) badge = `<span class="fit-photo-badge done">Recorded this week</span>`;
  else if (st.isSaturday) { panelClass += " due-today"; badge = `<span class="fit-photo-badge due-today">Record today</span>`; }
  else if (st.overdue) { panelClass += " overdue"; badge = `<span class="fit-photo-badge overdue">Overdue</span>`; }
  else badge = `<span class="fit-photo-badge upcoming">Saturday ${prettyDate(st.weekSaturday)} · ${st.daysUntil}d</span>`;

  const recs = (Store.get().fluteRecordings || []).slice(-6).reverse();
  const thumbs = recs.map((r) =>
    `<button type="button" class="fit-photo-thumb" data-blob-id="${esc(r.blobId || "")}" data-action="playFluteRecording" data-id="${esc(r.id)}" title="${esc(r.date)}">
      <span class="fit-photo-placeholder">🎙</span><span class="fit-photo-thumb-date">${esc((r.date || "").slice(5))}</span></button>`).join("");

  return `<div class="${panelClass}">
    <div class="fit-panel-head"><div><h2>Weekly recording</h2><p class="d">Saturday ritual — hear your progress.</p></div>${badge}</div>
    <div class="fit-photo-actions">
      <button class="btn" data-action="startFluteRecording">${st.thisWeekDone ? "Re-record" : "Record take"}</button>
      <input type="file" id="fluteRecFile" accept="audio/*" capture="user" style="display:none" />
      <button class="btn ghost" data-action="triggerFluteRecFile">Upload audio</button>
    </div>
    ${recs.length ? `<div class="fit-photo-gallery">${thumbs}</div>` : `<p class="note" style="margin:0">No recordings yet.</p>`}
  </div>`;
}

function fluteOverviewView(tabs) {
  const s = Store.get();
  const log = Store.dayLog();
  const stats = Store.fluteStats();
  const current = Store.flutePathCurrent();
  const sess = s.activeFluteSession;
  const todayNodes = Store.fluteScheduleForDow(new Date().getDay());
  const target = (s.fluteSettings && s.fluteSettings.defaultMinutes) || 20;

  let hero = "";
  if (sess) {
    const prog = sess.checklist ? {
      done: sess.checklist.filter((c) => c.done).length,
      total: sess.checklist.length,
      pct: sess.checklist.length ? (sess.checklist.filter((c) => c.done).length / sess.checklist.length) * 100 : 0,
    } : { done: 0, total: 0, pct: 0 };
    hero = `<div class="fit-hero block-card active-session flute-hero">
      <div class="fit-hero-main">
        <span class="eyebrow">Practice in progress</span>
        <h2>${current ? esc(current.title) : "Flute session"}</h2>
        <div class="fit-hero-meta">
          ${C.fitRing(prog.pct, `${prog.done}/${prog.total}`)}
          <div><div class="fit-elapsed flute-elapsed" data-started-at="${sess.startedAt || Date.now()}">00:00</div><span class="d">elapsed</span></div>
        </div>
      </div>
      <div class="fit-hero-actions">
        <button class="btn" data-action="setFluteTab" data-tab="session">Continue</button>
        <button class="btn ghost" data-action="completeFluteSession">Finish</button>
      </div>
    </div>`;
  } else if (todayNodes.length) {
    const n = todayNodes[0];
    hero = `<div class="fit-hero block-card flute-hero">
      <div class="fit-hero-main">
        <span class="eyebrow">Scheduled today</span>
        <h2>${esc(n.title)}</h2>
        <p class="d">${(n.schedule && n.schedule.minutes) || target} min · tap Path to edit schedule</p>
      </div>
      <div class="fit-hero-actions">
        <button class="btn" data-action="startFluteSession" data-id="${esc(n.id)}">Start practice</button>
        <button class="btn ghost" data-action="setFluteTab" data-tab="path">Path</button>
      </div>
    </div>`;
  } else {
    hero = `<div class="fit-hero block-card flute-hero">
      <div class="fit-hero-main">
        <span class="eyebrow">Flute</span>
        <h2>${current ? esc(current.title) : "Keep the streak"}</h2>
        <p class="d">${target} min/day target · ${stats.streak} day streak</p>
      </div>
      <div class="fit-hero-actions">
        <button class="btn" data-action="startFluteSession"${current ? ` data-id="${esc(current.id)}"` : ""}>Quick session</button>
      </div>
    </div>`;
  }

  const pathNodes = (Store.get().flutePath || []).filter((n) => n.status !== "mastered").slice(0, 6);
  const hubTiles = [
    C.hubTile({ id: "path", title: "Path", sub: `${stats.mastered}/${stats.pathTotal} mastered`, pct: stats.pathTotal ? (stats.mastered / stats.pathTotal) * 100 : 0, meta: "Duolingo-style map", action: "setFluteTab", tab: "path", mega: true }),
    C.hubTile({ id: "library", title: "Library", sub: `${(Store.get().fluteSongs || []).length} songs`, pct: 0, meta: "Songs you're learning", action: "setFluteTab", tab: "library", mega: true }),
    C.hubTile({ id: "session", title: "Practice", sub: sess ? "In progress" : todayNodes.length ? esc(todayNodes[0].title) : "Quick session", pct: sess && sess.checklist ? (sess.checklist.filter((c) => c.done).length / Math.max(1, sess.checklist.length)) * 100 : 0, meta: `${target} min target`, action: "setFluteTab", tab: "session", mega: true, active: !!sess }),
    C.hubTile({ id: "log", title: "History", sub: `${stats.weekSessions} this week`, pct: Math.min(100, stats.streak * 8), meta: `${stats.streak} day streak`, action: "setFluteTab", tab: "log", mega: true }),
    ...pathNodes.map((n) => C.hubTile({ id: n.id, title: n.title, sub: n.phase || "Path node", pct: n.status === "mastered" ? 100 : n.status === "current" ? 50 : 15, meta: "Tap to practice", action: "startFluteSession", icon: n.icon, mega: true })),
  ].join("");

  return `
  ${C.viewHead("Flute", "Tap a block — path, library, practice.")}
  ${fluteTabsHtml(tabs)}
  ${hero}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${hubTiles}</div>
  ${fluteRecordingPanel()}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Today", value: log.fluteMin || 0, unit: `/ ${target} min`, accent: (log.fluteMin || 0) >= target })}
    ${C.stat({ label: "Week sessions", value: stats.weekSessions })}
    ${C.stat({ label: "Path mastered", value: stats.mastered, unit: `/ ${stats.pathTotal}` })}
    ${C.stat({ label: "Streak", value: stats.streak, unit: "days", accent: stats.streak >= 7 })}
  </div>
  <div class="card block-card">
    <h2>Week schedule</h2>
    ${fluteWeekBar()}
  </div>
  <div class="card block-card">
    <div class="row">
      <label class="field" style="margin:0"><span>Minutes</span><input type="number" id="fluteMin" placeholder="20" /></label>
      <label class="field" style="margin:0;flex:2"><span>Note</span><input type="text" id="fluteNote" placeholder="Worked on breath control" /></label>
      <button class="btn shrink" data-action="addFlute">Log</button>
    </div>
  </div>`;
}

function flutePathView(tabs) {
  const nodes = Store.get().flutePath || [];
  const map = typeof Exp !== "undefined"
    ? Exp.pathMap(nodes, { section: "flute", openAction: "openFluteNode", kind: "fluteNode", width: 1100, height: 220 })
    : "";

  return `
  ${C.viewHead("Flute · Path", "Duolingo-style map — tap a node for resources, notes, and schedule.")}
  ${fluteTabsHtml(tabs)}
  <div class="card block-card flute-path-card">
    <p class="note" style="margin-top:0">Scroll horizontally. Tap a node to open details. Master a node to unlock the next.</p>
    ${map}
  </div>
  <div class="card">
    <h2>Curriculum phases</h2>
    <div class="list">${(DATA.fluteStages || []).map((st) =>
      `<div class="list-item"><div class="main"><div class="t">${esc(st.phase)}</div><div class="d">${esc(st.focus)}</div></div></div>`).join("")}</div>
  </div>`;
}

function fluteLibraryView(tabs) {
  const songs = Store.get().fluteSongs || [];
  const statusTag = { learning: "warn", playable: "accent", recorded: "good" };
  const trayItems = songs.map((it) => ({
    id: it.id,
    title: it.name,
    subtitle: it.status,
    badge: it.status,
    badgeVariant: statusTag[it.status],
    coverColor: it.coverColor || DATA.tileColors[Math.abs(hashStr(it.id)) % DATA.tileColors.length],
    icon: "🎵",
  }));

  const tray = typeof Exp !== "undefined"
    ? Exp.cardTray(trayItems, { section: "flute", openAction: "openFluteSong", kind: "fluteSong", empty: "Add your first song below." })
    : C.empty("Add songs below.");

  return `
  ${C.viewHead("Flute · Library", "Spotify-style tray — tap a song for resources and notes.")}
  ${fluteTabsHtml(tabs)}
  ${tray}
  <div class="card" style="margin-top:18px">
    <h2>Add song</h2>
    <div class="row">
      <input type="text" id="songName" placeholder="Song you're learning…" />
      <button class="btn shrink" data-action="addSong">Add</button>
    </div>
  </div>`;
}

function fluteSessionView(tabs) {
  const s = Store.get();
  const sess = s.activeFluteSession;
  const bpm = (s.fluteSettings && s.fluteSettings.metronomeBpm) || 72;

  if (!sess) {
    const current = Store.flutePathCurrent();
    return `
    ${C.viewHead("Flute · Practice", "Start a timed session with checklist.")}
    ${fluteTabsHtml(tabs)}
    <div class="card block-card flute-session-idle">
      <h2>No active session</h2>
      <p class="note">${current ? `Up next: <b>${esc(current.title)}</b>` : "Pick a topic from the path."}</p>
      <button class="btn" data-action="startFluteSession"${current ? ` data-id="${esc(current.id)}"` : ""}>Start ${(s.fluteSettings && s.fluteSettings.defaultMinutes) || 20} min</button>
    </div>`;
  }

  const checklist = (sess.checklist || []).map((c) =>
    `<button type="button" class="check-row${c.done ? " done" : ""}" data-action="toggleFluteCheck" data-id="${esc(c.id)}">
      <span class="checkbox">${c.done ? "✓" : ""}</span><span>${esc(c.label)}</span></button>`).join("");

  return `
  ${C.viewHead("Flute · Practice", "Focus mode — finish checklist or tap Finish.")}
  ${fluteTabsHtml(tabs)}
  <div class="fit-hero block-card active-session flute-session-live">
    <div class="fit-hero-main">
      <span class="eyebrow">Live session</span>
      <h2>${esc(sess.label || "Practice")}</h2>
      <div class="fit-hero-meta">
        <div><div class="fit-elapsed flute-elapsed lg" data-started-at="${sess.startedAt || Date.now()}">00:00</div></div>
        <label class="inline-check"><input type="checkbox" id="fluteMetronome" ${sess.metronome ? "checked" : ""} /> Metronome ${bpm} BPM</label>
      </div>
    </div>
    <div class="fit-hero-actions">
      <button class="btn" data-action="completeFluteSession">Finish session</button>
      <button class="btn ghost" data-action="cancelFluteSession">Cancel</button>
    </div>
  </div>
  <div class="card"><h2>Checklist</h2>${checklist || C.empty("No checklist items.")}</div>`;
}

function fluteLogView(tabs) {
  const s = Store.get();
  const sessions = (s.fluteSessions || []).slice().reverse().slice(0, 20);
  const logs = (s.fluteLog || []).slice().reverse().slice(0, 12);
  const weekData = [];
  for (let i = 7; i >= 0; i--) {
    const d = dateStr(new Date(Date.now() - i * 86400000));
    const min = (s.fluteSessions || []).filter((x) => x.date === d).reduce((a, b) => a + (b.minutes || 0), 0)
      + (s.fluteLog || []).filter((x) => x.date === d).reduce((a, b) => a + (b.minutes || 0), 0);
    weekData.push({ label: d.slice(5), value: min });
  }

  return `
  ${C.viewHead("Flute · History", "Sessions and quick logs.")}
  ${fluteTabsHtml(tabs)}
  <div class="card block-card">${typeof Charts !== "undefined" ? Charts.bars(weekData, { label: "Minutes / day" }) : ""}</div>
  <div class="grid grid-2">
    <div class="card">
      <h2>Sessions</h2>
      ${sessions.length ? C.list(sessions, (it) => ({
        title: `${it.minutes || "—"} min · ${prettyDate(it.date)}`,
        desc: esc(it.label || it.note || ""),
      })) : C.empty("No sessions yet.")}
    </div>
    <div class="card">
      <h2>Quick logs</h2>
      ${C.list(logs, (it) => ({
        title: `${it.minutes} min`,
        desc: `${prettyDate(it.date)}${it.note ? " — " + esc(it.note) : ""}`,
      }), "delFlute")}
    </div>
  </div>`;
}

function fluteDetailSheetHtml() {
  const ui = (typeof UI !== "undefined") ? UI : {};
  const ds = ui.detailSheet;
  if (!ds || !ds.open) return "";
  let entity = null;
  let opts = { section: "flute", kind: ds.kind };
  if (ds.kind === "fluteNode") {
    entity = Store.fluteNodeById(ds.id);
    opts = Object.assign(opts, {
      kind: "fluteNode",
      openAction: "openFluteNode",
      scheduleAction: "toggleFluteNodeDay",
      eyebrow: "Path topic",
      heroActions: `<button class="btn sm" data-action="startFluteSession" data-id="${esc(ds.id)}">Start practice</button>`,
      footActions: `<button class="btn" data-action="masterFluteNode" data-id="${esc(ds.id)}">Mark mastered</button>`,
    });
  } else if (ds.kind === "fluteSong") {
    entity = (Store.get().fluteSongs || []).find((x) => x.id === ds.id);
    opts = Object.assign(opts, {
      kind: "fluteSong",
      showSchedule: false,
      eyebrow: "Song",
      heroActions: `<button class="btn sm ghost" data-action="cycleSong" data-id="${esc(ds.id)}">Cycle status</button>`,
      footActions: `<button class="btn ghost" data-action="delSong" data-id="${esc(ds.id)}">Delete song</button>`,
    });
    if (entity) entity = Object.assign({}, entity, { title: entity.name, personalNotes: entity.notes || entity.personalNotes });
  }
  if (!entity || typeof Exp === "undefined") return "";
  return Exp.detailSheet(entity, opts);
}
