/* Focus & Time — pomodoro, stopwatch, session log */
Views.focus = function () {
  const ui = (typeof UI !== "undefined") ? UI : { focusTab: "overview" };
  const tab = ui.focusTab || "overview";
  const tabs = [["overview", "Overview"], ["timer", "Timer"], ["time", "Time tracker"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setFocusTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "timer") html = focusTimerView(tabs);
  else if (tab === "time") html = focusTimeView(tabs);
  else html = focusOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("focus", html) : html;
};

function focusTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function focusHero() {
  const st = Store.focusStatus();
  const hit = st.todayMin >= st.target;
  return `<div class="fit-hero block-card${hit ? "" : st.todayMin >= st.target * 0.5 ? "" : " due-today"}">
    <div class="fit-hero-main">
      <span class="eyebrow">Focus · today</span>
      <h2>${st.todayMin} / ${st.target} min</h2>
      <p class="d">${st.sessionsToday} session${st.sessionsToday === 1 ? "" : "s"} · ${st.distractions} distraction${st.distractions === 1 ? "" : "s"}</p>
      ${C.fitRing(st.pct, `${Math.round(st.pct)}%`)}
    </div>
    <div class="fit-hero-actions">
      <button class="btn" data-action="setFocusTab" data-tab="timer">Start timer</button>
    </div>
  </div>`;
}

function focusOverviewView(tabs) {
  const s = Store.get();
  const st = Store.focusStatus();
  const totalMin = s.focusSessions.reduce((a, f) => a + (f.minutes || 0), 0);
  return `
  ${C.viewHead("Focus", "Pomodoro timer, distraction count, and session log.")}
  ${focusTabsHtml(tabs)}
  ${focusHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Today", value: st.todayMin, unit: "min", accent: st.todayMin >= st.target })}
    ${C.stat({ label: "Distractions", value: st.distractions })}
    ${C.stat({ label: "All-time focus", value: Math.round(totalMin / 60), unit: "h" })}
  </div>
  <div class="card block-card">
    <h2>Recent sessions</h2>
    ${C.list(s.focusSessions.slice(-10).reverse(), (it) => ({
      title: `${it.minutes} min ${it.distractions ? C.tag(it.distractions + " distractions", "warn") : C.tag("clean", "good")}`,
      desc: `${prettyDate(it.date)}${it.task ? " — " + esc(it.task) : ""}`,
    }), "delFocus")}
  </div>`;
}

function focusTimerView(tabs) {
  const s = Store.get();
  const cfg = s.focusConfig || { workMin: 25, breakMin: 5 };
  return `
  ${C.viewHead("Focus · Timer", "")}
  ${focusTabsHtml(tabs)}
  ${focusHero()}
  <div class="card block-card" style="text-align:center">
    ${typeof Exp !== "undefined"
      ? Exp.pomodoroRing(100, `${String(cfg.workMin).padStart(2, "0")}:00`, "work")
      : `<div id="focusClock" style="font-family:'JetBrains Mono',monospace;font-size:64px;font-weight:800;margin:10px 0" data-work="${cfg.workMin}" data-break="${cfg.breakMin}">${String(cfg.workMin).padStart(2, "0")}:00</div>`}
    <div id="focusPhase" class="check-meta" style="margin-bottom:14px">ready · work session</div>
    <div class="pill-row" style="justify-content:center">
      <button class="btn" data-action="focusStart">Start</button>
      <button class="btn ghost" data-action="focusPause">Pause</button>
      <button class="btn ghost" data-action="focusReset">Reset</button>
      <button class="btn ghost" data-action="focusDistract">😵 Distracted (<span id="distCount">0</span>)</button>
    </div>
    <div class="divider"></div>
    <div class="row">
      <label class="field" style="margin:0"><span>Work min</span><input type="number" id="workMin" value="${cfg.workMin}" /></label>
      <label class="field" style="margin:0"><span>Break min</span><input type="number" id="breakMin" value="${cfg.breakMin}" /></label>
      <label class="field" style="margin:0;flex:2"><span>Working on</span><input type="text" id="focusTask" placeholder="DP problems" /></label>
      <button class="btn shrink" data-action="focusSaveCfg">Save</button>
    </div>
  </div>`;
}

function focusTimeView(tabs) {
  const s = Store.get();
  const active = s.activeTimer;
  const totals = Store.timeTotals();
  const totalRows = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const cats = Array.from(new Set([...(DATA.timeCategories || []), ...s.timeLogs.map((l) => l.category)])).filter(Boolean);
  return `
  ${C.viewHead("Focus · Time tracker", "")}
  ${focusTabsHtml(tabs)}
  ${focusHero()}
  <div class="grid grid-2">
    <div class="card block-card">
      <h2>Stopwatch</h2>
      <div id="stopwatchDisplay" style="font-family:'JetBrains Mono',monospace;font-size:48px;font-weight:800;text-align:center;margin:6px 0;color:${active ? "var(--good)" : "var(--muted)"}">${fmtClock(Store.timerElapsed())}</div>
      ${active ? `<p class="note" style="text-align:center">Tracking: <b>${esc(active.label || "(untitled)")}</b> · ${esc(active.category || "")}</p>` : ""}
      <div class="row" style="margin-top:6px">
        <input type="text" id="timerLabel" placeholder="What are you timing?" value="${active ? esc(active.label || "") : ""}" ${active ? "disabled" : ""} />
        <input type="text" id="timerCat" class="shrink" style="width:120px" list="catList" placeholder="category" value="${active ? esc(active.category || "") : ""}" ${active ? "disabled" : ""} />
        <datalist id="catList">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
        ${active ? `<button class="btn shrink" data-action="timerStop">Stop & log</button>` : `<button class="btn shrink" data-action="timerStart">Start</button>`}
      </div>
      <div class="divider"></div>
      <div class="check-meta" style="margin-bottom:6px">Time by category</div>
      <div class="list">${totalRows.length ? totalRows.map(([c, sec]) => `<div class="list-item"><div class="main"><div class="t" style="font-weight:500">${esc(c)}</div></div>${C.tag(fmtDur(sec), "accent")}</div>`).join("") : C.empty("No time logged yet.")}</div>
    </div>
    <div class="card block-card">
      <h2>Recent time logs</h2>
      ${C.list(s.timeLogs.slice(-16).reverse(), (it) => ({
        title: `${esc(it.label || "(untitled)")} ${C.tag(it.category || "—", "accent")}`,
        desc: `${prettyDate(it.date)} · ${fmtDur(it.seconds)}`,
      }), "delTimeLog")}
    </div>
  </div>`;
}
