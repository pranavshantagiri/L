/* Analytics — habits, focus, sleep, activity trends */
Views.analytics = function () {
  const ui = (typeof UI !== "undefined") ? UI : { analyticsTab: "overview" };
  const tab = ui.analyticsTab || "overview";
  const tabs = [["overview", "Overview"], ["habits", "Habits"], ["activity", "Activity"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setAnalyticsTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "habits") html = analyticsHabitsView(tabs);
  else if (tab === "activity") html = analyticsActivityView(tabs);
  else html = analyticsOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("analytics", html) : html;
};

function analyticsTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function analyticsLast14() {
  const s = Store.get();
  const last14 = [];
  const d0 = new Date(todayStr());
  for (let i = 13; i >= 0; i--) { const dd = new Date(d0); dd.setDate(d0.getDate() - i); last14.push(dateStr(dd)); }
  const checkTotal = Store.checklist().length || 1;
  const checksSeries = last14.map((d) => {
    const l = s.dailyLog[d];
    return { label: d.slice(8), value: l ? Object.values(l.checks).filter(Boolean).length : 0 };
  });
  const focusByDay = last14.map((d) => ({
    label: d.slice(8),
    value: s.focusSessions.filter((f) => f.date === d).reduce((a, f) => a + (f.minutes || 0), 0),
  }));
  const sleepSeries = last14.map((d) => (s.dailyLog[d] && s.dailyLog[d].sleepHours) || 0).filter((x) => x > 0);
  return { last14, checksSeries, focusByDay, sleepSeries, checkTotal };
}

function analyticsHero() {
  const st = Store.analyticsStatus();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Analytics</span>
      <h2>Level ${st.level} · ${st.xp} XP</h2>
      <p class="d">${st.adherence}% habit adherence · ${st.streak}d streak · ${st.focusH}h focus total</p>
      ${C.fitRing(st.execScore, `${st.execScore}% exec`)}
    </div>
    <button class="btn ghost sm" data-action="setAnalyticsTab" data-tab="habits">Trends</button>
  </div>`;
}

function analyticsOverviewView(tabs) {
  const st = Store.analyticsStatus();
  const lvl = Store.levelProgress();
  const { last14, checkTotal } = analyticsLast14();
  let totH = 0, doneH = 0;
  (Store.get().curriculum.tracks || []).forEach((t) => Store.trackStatus(t).forEach((r) => {
    totH += r.hours;
    if (r.status === "done") doneH += r.hours;
  }));
  return `
  ${C.viewHead("Analytics", "Habits, focus, sleep, and activity trends.")}
  ${analyticsTabsHtml(tabs)}
  ${analyticsHero()}
  <div class="grid grid-4" style="margin-bottom:18px">
    <div class="card" style="display:grid;place-items:center"><div class="chart-draw-on">${Charts.ring(lvl.pct, { label: "Level " + lvl.level, sub: lvl.xp + " XP" })}</div></div>
    <div class="card" style="display:grid;place-items:center"><div class="chart-draw-on">${Charts.ring(st.adherence, { label: "Habit adherence", sub: "last 14 days" })}</div></div>
    <div class="card" style="display:grid;place-items:center"><div class="chart-draw-on">${Charts.ring(totH ? (doneH / totH) * 100 : 0, { label: "Curriculum", sub: doneH + "/" + totH + " h" })}</div></div>
    <div class="card">
      ${C.stat({ label: "Current streak", value: st.streak, unit: "days", accent: true })}
      <div style="margin-top:12px">${C.stat({ label: "Focus (total)", value: st.focusH, unit: "h" })}</div>
    </div>
  </div>`;
}

function analyticsHabitsView(tabs) {
  const { checksSeries, focusByDay, sleepSeries } = analyticsLast14();
  return `
  ${C.viewHead("Analytics · Habits", "")}
  ${analyticsTabsHtml(tabs)}
  ${analyticsHero()}
  <div class="grid grid-2" style="margin-bottom:18px">
    <div class="card block-card"><h2>Daily checks <span class="sub">last 14 days</span></h2><div class="chart-draw-on">${Charts.bars(checksSeries)}</div></div>
    <div class="card block-card"><h2>Focus minutes <span class="sub">last 14 days</span></h2><div class="chart-draw-on">${Charts.bars(focusByDay, { color: "var(--accent-2)" })}</div></div>
  </div>
  <div class="card block-card"><h2>Sleep trend</h2><div class="chart-draw-on">${Charts.line(sleepSeries, { color: "var(--good)" })}</div><p class="note">Avg: ${sleepSeries.length ? (sleepSeries.reduce((a, b) => a + b, 0) / sleepSeries.length).toFixed(1) : "—"} h</p></div>`;
}

function analyticsActivityView(tabs) {
  const s = Store.get();
  const rows = [
    ["DSA problems", s.dsaLog.length],
    ["Workouts", Store.metricCount("workouts")],
    ["Flute sessions", s.fluteLog.length],
    ["Notes", (s.notes || []).length],
    ["Goals", (s.goals || []).length],
    ["Ideas", s.ideas.length],
    ["Documents", (s.documents || []).length],
    ["People", (s.people || []).length],
  ];
  return `
  ${C.viewHead("Analytics · Activity", "")}
  ${analyticsTabsHtml(tabs)}
  ${analyticsHero()}
  <div class="card block-card">
    <h2>Lifetime totals</h2>
    <div class="list">${rows.map(([k, v]) =>
      `<div class="list-item"><div class="main"><div class="t" style="font-weight:500">${k}</div></div>${C.tag(String(v), "accent")}</div>`).join("")}
    </div>
  </div>`;
}
