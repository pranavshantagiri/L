/* Trackers — custom number, habit, note trackers */
Views.trackers = function () {
  const ui = (typeof UI !== "undefined") ? UI : { trackersTab: "overview" };
  const tab = ui.trackersTab || "overview";
  const tabs = [["overview", "Overview"], ["trackers", "Trackers"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setTrackersTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "add") html = trackersAddView(tabs);
  else if (tab === "trackers") html = trackersListView(tabs);
  else html = trackersOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("trackers", html) : html;
};

function trackersTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function trackersHero() {
  const st = Store.trackersStatus();
  const maxStreak = Math.max(0, ...(Store.get().trackers || []).filter((t) => t.type === "habit").map((t) => Store.trackerStreak(t)));
  const flameClass = maxStreak >= 3 ? " tracker-streak-flame" : "";
  return `<div class="fit-hero block-card${st.habitsDue ? " due-today" : ""}${flameClass}">
    <div class="fit-hero-main">
      <span class="eyebrow">Custom trackers</span>
      <h2>${st.count ? st.count + " active" : "No trackers yet"}</h2>
      <p class="d">${st.habitsDue ? st.habitsDue + " habit(s) not logged today" : "Numbers, habits, notes"}</p>
    </div>
    <button class="btn ghost sm" data-action="setTrackersTab" data-tab="add">Add tracker</button>
  </div>`;
}

function trackerCard(t) {
  const today = todayStr();
  let body = "";
  if (t.type === "number") {
    const todayVal = t.entries[today] || 0;
    const last14 = [];
    const d0 = new Date(today);
    for (let i = 13; i >= 0; i--) { const dd = new Date(d0); dd.setDate(d0.getDate() - i); last14.push(t.entries[dateStr(dd)] || 0); }
    const total = Object.values(t.entries).reduce((a, b) => a + (+b || 0), 0);
    body = `
      <div class="row"><input type="number" id="trk_${t.id}" placeholder="today's ${esc(t.unit || "value")}" value="${todayVal || ""}" /><button class="btn shrink" data-action="logTrackerNumber" data-id="${t.id}">Log</button></div>
      <div style="margin-top:10px">${Charts.line(last14, { height: 60 })}</div>
      <div class="kpi-mini" style="margin-top:6px"><span>Today:</span> <b>${todayVal} ${esc(t.unit || "")}</b> · Total: <b>${total}</b></div>`;
  } else if (t.type === "habit") {
    const done = !!t.entries[today];
    body = `
      <button class="btn ${done ? "" : "ghost"}" data-action="toggleTrackerHabit" data-id="${t.id}" style="width:100%">${done ? "✓ Done today" : "Mark done today"}</button>
      <div class="kpi-mini" style="margin-top:10px">Streak: <b>${Store.trackerStreak(t)} days</b></div>`;
  } else {
    const todayNote = t.entries[today] || "";
    body = `<textarea data-action="saveTrackerNote" data-id="${t.id}" placeholder="Log today…">${esc(todayNote)}</textarea>`;
  }
  return `<div class="card block-card" style="margin-bottom:14px">
    <h2>${esc(t.icon || "•")} ${esc(t.name)} <span class="sub">${esc(t.type)} <button class="icon-btn" data-action="delTracker" data-id="${t.id}">✕</button></span></h2>
    ${body}
  </div>`;
}

function trackersOverviewView(tabs) {
  const trackers = (Store.get().trackers || []).slice(0, 3);
  return `
  ${C.viewHead("Trackers", "Custom number, habit, or note trackers.")}
  ${trackersTabsHtml(tabs)}
  ${trackersHero()}
  ${trackers.length ? trackers.map(trackerCard).join("") : C.empty("Add a tracker or pick a preset.")}
  <button class="btn ghost sm" data-action="setTrackersTab" data-tab="trackers" style="margin-top:8px">View all</button>`;
}

function trackersListView(tabs) {
  const trackers = Store.get().trackers || [];
  return `
  ${C.viewHead("Trackers · All", "")}
  ${trackersTabsHtml(tabs)}
  ${trackersHero()}
  ${trackers.map(trackerCard).join("") || C.empty("No trackers yet.")}`;
}

function trackersAddView(tabs) {
  return `
  ${C.viewHead("Trackers · Add", "")}
  ${trackersTabsHtml(tabs)}
  <div class="card block-card">
    <div class="row">
      <input type="text" id="trkName" placeholder="Name (e.g. Meditation)" style="flex:1" />
      <input type="text" id="trkIcon" class="shrink" style="width:70px" placeholder="icon" />
      <select id="trkType" class="shrink"><option value="number">Number</option><option value="habit">Habit</option><option value="note">Note</option></select>
      <input type="text" id="trkUnit" class="shrink" style="width:90px" placeholder="unit" />
      <button class="btn shrink" data-action="addTracker">Add</button>
    </div>
    <div class="pill-row" style="margin-top:12px">
      ${(DATA.trackerPresets || []).map((p, i) => `<button class="pill" data-action="addTrackerPreset" data-idx="${i}">+ ${esc(p.icon)} ${esc(p.name)}</button>`).join("")}
    </div>
  </div>`;
}
