/* Calendar — week/month/agenda, time blocks, now line, today hero */
function calDeadlines() {
  const s = Store.get();
  const items = [];
  (s.goals || []).forEach((g) => { if (g.deadline) items.push({ date: g.deadline, type: "Goal", text: g.title }); });
  s.opportunities.forEach((o) => { if (o.deadline) items.push({ date: o.deadline, type: o.type, text: o.title }); });
  (s.exams || []).forEach((e) => { if (e.date) items.push({ date: e.date, type: "Exam", text: e.name }); });
  ((s.academics && s.academics.assignments) || []).forEach((a) => { if (a.due && !a.done) items.push({ date: a.due, type: "Assignment", text: a.title }); });
  (s.curriculum.tracks || []).forEach((t) => { const cur = Store.trackStatus(t).find((r) => r.status === "current"); if (cur) items.push({ date: cur.endDate, type: t.name, text: "Finish: " + cur.topic.title }); });
  return items;
}

function dayMarkers(date) {
  const s = Store.get();
  const out = [];
  calDeadlines().filter((i) => i.date === date).forEach((i) => out.push({ kind: "deadline", text: i.text }));
  Store.remindersDueOn(date).forEach((r) => out.push({ kind: "reminder", text: r.text }));
  Store.blocksOn(date).forEach((b) => out.push({ kind: "block", text: `${b.start} ${b.label}` }));
  const wd = new Date(date + "T00:00:00").getDay();
  ((s.academics && s.academics.classes) || []).filter((c) => +c.weekday === wd).forEach((c) =>
    out.push({ kind: "class", text: `${c.start || ""} ${Store.subjectName(c.subjectId)}`.trim() }));
  (s.events || []).filter((e) => e.date === date).forEach((e) => out.push({ kind: "event", text: e.title }));
  return out;
}

function calHero() {
  const st = Store.calendarStatus();
  if (st.current) {
    return `<div class="fit-hero block-card active-session">
      <div class="fit-hero-main">
        <span class="eyebrow">Now</span>
        <h2>${esc(st.current.label || "Block")}</h2>
        <p class="d">${esc(st.current.start || "")}${st.current.end ? "–" + esc(st.current.end) : ""}</p>
      </div>
      <button class="btn ghost sm" data-action="setCalMode" data-mode="week">Week view</button>
    </div>`;
  }
  if (st.next) {
    return `<div class="fit-hero block-card">
      <div class="fit-hero-main">
        <span class="eyebrow">Up next</span>
        <h2>${esc(st.next.label || "Block")}</h2>
        <p class="d">${esc(st.next.start || "")} · ${st.blockCount} block${st.blockCount === 1 ? "" : "s"} today</p>
      </div>
      <button class="btn ghost sm" data-action="setCalMode" data-mode="week">Week view</button>
    </div>`;
  }
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Today</span>
      <h2>${st.blockCount ? st.blockCount + " scheduled" : "Clear day"}</h2>
      <p class="d">Phone windows, deep work, classes — color-coded in week view</p>
    </div>
  </div>`;
}

Views.calendar = function () {
  const ui = (typeof UI !== "undefined") ? UI : { calMode: "week" };
  const mode = ui.calMode || "week";
  const tabs = ["agenda", "week", "month"].map((m) =>
    `<button class="pill ${mode === m ? "active" : ""}" data-action="setCalMode" data-mode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join("");

  let body = "";
  if (mode === "agenda") body = calAgenda();
  else if (mode === "month") body = calMonth();
  else body = calWeek();

  const html = `
  ${C.viewHead("Calendar", "Month/week view, time blocks, exams, and events.")}
  ${calHero()}
  <div class="pill-row" style="margin-bottom:16px">${tabs}</div>
  ${body}
  `;
  return typeof Exp !== "undefined" ? Exp.wrap("calendar", html) : html;
};

function calAgenda() {
  const items = calDeadlines();
  const upcoming = items.filter((i) => i.date >= todayStr()).sort((a, b) => a.date.localeCompare(b.date));
  const past = items.filter((i) => i.date < todayStr()).sort((a, b) => b.date.localeCompare(a.date));
  const exams = (Store.get().exams || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const examCards = exams.map((e) => {
    const days = e.date ? Math.ceil((new Date(e.date + "T00:00:00") - new Date(todayStr())) / 86400000) : null;
    return `<div class="list-item"><div class="main"><div class="t">${esc(e.name)}</div><div class="d">${esc(prettyDate(e.date))}</div></div>
      ${days === null ? "" : C.tag(days < 0 ? "passed" : days + " days", days < 0 ? "" : days <= 14 ? "warn" : "accent")}
      <button class="icon-btn" data-action="delExam" data-id="${e.id}">✕</button></div>`;
  }).join("");
  const row = (i) => {
    const days = Math.ceil((new Date(i.date + "T00:00:00") - new Date(todayStr())) / 86400000);
    const dtag = days < 0 ? C.tag("passed", "") : days === 0 ? C.tag("today", "warn") : C.tag(days + "d", days <= 7 ? "warn" : "accent");
    return `<div class="list-item"><div class="main"><div class="t">${esc(i.text)} ${C.tag(i.type, "accent")}</div><div class="d">${esc(prettyDate(i.date))}</div></div>${dtag}</div>`;
  };
  return `
  <div class="grid grid-2" style="margin-bottom:18px">
    <div class="card block-card">
      <h2>Exam countdowns</h2>
      <div class="row"><input type="text" id="examName" placeholder="GATE CSE 2027" /><input type="date" id="examDate" class="shrink" style="width:160px" /><button class="btn shrink" data-action="addExam">Add</button></div>
      <div class="divider"></div>
      <div class="list">${examCards || C.empty("No exams added.")}</div>
    </div>
    <div class="card block-card"><h2>Upcoming</h2><div class="list">${upcoming.length ? upcoming.map(row).join("") : C.empty("Nothing scheduled.")}</div></div>
  </div>
  <div class="card"><h2>Past deadlines</h2><div class="list">${past.length ? past.map(row).join("") : C.empty("None.")}</div></div>`;
}

const CAL_H0 = 0, CAL_H1 = 24, CAL_HOURH = 44;
function calMinToHM(m) { const h = Math.floor(m / 60), mm = m % 60; return pad2(h) + ":" + pad2(mm); }
function calHMToMin(s) { if (!s) return null; const p = String(s).split(":"); return (+p[0]) * 60 + (+(p[1] || 0)); }

function calWeekGridMarkup() {
  const s = Store.get();
  const ui = (typeof UI !== "undefined") ? UI : {};
  const base = ui.calWeek ? new Date(ui.calWeek + "T00:00:00") : weekStart();
  const monday = weekStart(base);
  const days = [];
  for (let i = 0; i < 7; i++) { const d = new Date(monday); d.setDate(monday.getDate() + i); days.push(dateStr(d)); }

  const top = (min) => ((min - CAL_H0 * 60) / 60) * CAL_HOURH;
  const hgt = (a, b) => Math.max(16, ((b - a) / 60) * CAL_HOURH);

  let gutter = "";
  for (let h = CAL_H0; h <= CAL_H1; h++) gutter += `<div class="cal-hr" style="top:${(h - CAL_H0) * CAL_HOURH}px">${pad2(h)}:00</div>`;

  let heads = "", cols = "";
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  days.forEach((date) => {
    const isToday = date === todayStr();
    const wd = new Date(date + "T00:00:00").getDay();
    heads += `<div class="cal-dayhead${isToday ? " is-today" : ""}">${weekdayName(wd)}<span class="dnum">${date.slice(8)}</span></div>`;

    const oneOff = (s.timeBlocks || []).filter((b) => b.date === date);
    let evHtml = oneOff.map((b) => {
      const a = calHMToMin(b.start), e = calHMToMin(b.end) || (a + 60);
      if (a == null) return "";
      const task = b.taskId && (s.customTasks || []).find((t) => t.id === b.taskId);
      return `<div class="cal-ev" data-id="${b.id}" data-date="${date}" data-start="${a}" data-end="${e}" style="top:${top(a)}px;height:${hgt(a, e)}px;${b.color ? `--ev-color:${safeCssColor(b.color)}` : ""}">
        <div class="ev-time">${calMinToHM(a)}–${calMinToHM(e)}</div>
        <div class="ev-label">${esc(b.label || "Block")}${task ? ` · ${esc(task.text)}` : ""}</div>
        <div class="cal-ev-resize"></div>
      </div>`;
    }).join("");

    const classes = ((s.academics && s.academics.classes) || []).filter((c) => +c.weekday === wd);
    evHtml += classes.map((c) => {
      const a = calHMToMin(c.start); if (a == null) return "";
      const e = calHMToMin(c.end) || (a + 60);
      return `<div class="cal-ev readonly cls" style="top:${top(a)}px;height:${hgt(a, e)}px">
        <div class="ev-time">${calMinToHM(a)}${c.room ? " · " + esc(c.room) : ""}</div><div class="ev-label">${esc(Store.subjectName(c.subjectId))}</div></div>`;
    }).join("");
    evHtml += (s.weeklyBlocks || []).filter((b) => +b.weekday === wd).map((b) => {
      const a = calHMToMin(b.start); if (a == null) return "";
      const e = calHMToMin(b.end) || (a + 60);
      return `<div class="cal-ev readonly" style="top:${top(a)}px;height:${hgt(a, e)}px;${b.color ? `--ev-color:${safeCssColor(b.color)}` : ""}">
        <div class="ev-time">${calMinToHM(a)} ↻</div><div class="ev-label">${esc(b.label)}</div></div>`;
    }).join("");
    evHtml += (s.events || []).filter((e) => e.date === date && e.start).map((e) => {
      const a = calHMToMin(e.start); if (a == null) return "";
      return `<div class="cal-ev readonly" style="top:${top(a)}px;height:${hgt(a, a + 60)}px">
        <div class="ev-time">${calMinToHM(a)}</div><div class="ev-label">${esc(e.title)}</div></div>`;
    }).join("");

    const nowLine = isToday && nowMin >= CAL_H0 * 60 && nowMin <= CAL_H1 * 60
      ? `<div class="cal-now" style="top:${top(nowMin)}px"></div>` : "";
    cols += `<div class="cal-col${isToday ? " is-today" : ""}" data-date="${date}">${evHtml}${nowLine}</div>`;
  });

  return `<div class="cal-grid" id="calGrid" style="--hourh:${CAL_HOURH}px;--h0:${CAL_H0};--h1:${CAL_H1}">
    <div class="cal-corner"></div>
    ${heads}
    <div class="cal-gutter">${gutter}</div>
    ${cols}
  </div>`;
}

Views.patchCalendarWeek = function () {
  const ui = (typeof UI !== "undefined") ? UI : {};
  if ((ui.calMode || "week") !== "week") return false;
  const old = document.getElementById("calGrid");
  if (!old) return false;
  const wrap = document.createElement("div");
  wrap.innerHTML = calWeekGridMarkup();
  const neu = wrap.firstElementChild;
  if (!neu) return false;
  old.replaceWith(neu);
  return true;
};

function calWeek() {
  const s = Store.get();
  const ui = (typeof UI !== "undefined") ? UI : {};
  const base = ui.calWeek ? new Date(ui.calWeek + "T00:00:00") : weekStart();
  const monday = weekStart(base);
  const days = [];
  for (let i = 0; i < 7; i++) { const d = new Date(monday); d.setDate(monday.getDate() + i); days.push(dateStr(d)); }
  const tasks = (s.customTasks || []).filter((t) => !t.done);

  return `
  <div class="card block-card" style="margin-bottom:16px">
    <div class="cal-nav">
      <button class="btn ghost sm" data-action="weekShift" data-dir="-1">‹ Prev</button>
      <h2 style="margin:0">Week of ${esc(prettyDate(days[0]))}</h2>
      <button class="btn ghost sm" data-action="weekShift" data-dir="1">Next ›</button>
      <button class="btn ghost sm" data-action="weekShift" data-dir="0">This week</button>
    </div>
    ${calWeekGridMarkup()}
    <p class="cal-hint">Drag empty slots to create blocks · recurring blocks are color-coded · red line = now</p>
  </div>

  <div class="grid grid-2">
    <div class="card">
      <h2>Add a time block</h2>
      <div class="row">
        <input type="date" id="blkDate" value="${todayStr()}" class="shrink" style="width:150px" />
        <input type="time" id="blkStart" class="shrink" style="width:110px" />
        <input type="time" id="blkEnd" class="shrink" style="width:110px" />
      </div>
      <div class="row" style="margin-top:8px">
        <input type="text" id="blkLabel" placeholder="Block label (e.g. Deep work: DP)" />
        <select id="blkTask" class="shrink" style="width:160px"><option value="">— link a to-do —</option>${tasks.map((t) => `<option value="${t.id}">${esc(t.text)}</option>`).join("")}</select>
        <button class="btn shrink" data-action="addBlock">Add</button>
      </div>
    </div>
    <div class="card">
      <h2>Recurring weekly block</h2>
      <div class="row">
        <select id="wblkDay" class="shrink" style="width:120px">${WEEKDAYS.map((w, i) => `<option value="${i}">${w}</option>`).join("")}</select>
        <input type="time" id="wblkStart" class="shrink" style="width:110px" />
        <input type="time" id="wblkEnd" class="shrink" style="width:110px" />
        <input type="text" id="wblkLabel" placeholder="Label" />
        <button class="btn shrink" data-action="addWeeklyBlock">Add</button>
      </div>
      <div class="divider"></div>
      <div class="list">${(s.weeklyBlocks || []).length ? s.weeklyBlocks.map((b) => `<div class="list-item"><div class="main"><div class="t" style="font-weight:500">${weekdayName(+b.weekday)} ${esc(b.start || "")}${b.end ? "–" + esc(b.end) : ""}</div><div class="d">${esc(b.label)}</div></div><button class="icon-btn" data-action="delWeeklyBlock" data-id="${b.id}">✕</button></div>`).join("") : C.empty("No recurring blocks.")}</div>
      <button class="btn ghost sm" data-action="applyPhoneWindowTemplate" style="margin-top:10px">Apply phone-window template</button>
    </div>
  </div>`;
}

function calMonth() {
  const s = Store.get();
  const ui = (typeof UI !== "undefined") ? UI : {};
  const ym = ui.calMonth || monthOf();
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(dateStr(new Date(y, m - 1, d)));
  while (cells.length % 7 !== 0) cells.push(null);

  const dotColor = { deadline: "var(--bad)", reminder: "var(--warn)", block: "var(--accent)", event: "var(--accent-2)", class: "var(--good)" };
  const cellHtml = cells.map((date) => {
    if (!date) return `<div class="mcell empty"></div>`;
    const markers = dayMarkers(date);
    const dots = markers.slice(0, 4).map((mk) => `<span class="mdot" style="background:${dotColor[mk.kind]}" title="${esc(mk.text)}"></span>`).join("");
    const isToday = date === todayStr();
    return `<div class="mcell${isToday ? " is-today" : ""}" data-action="openCalDay" data-date="${date}">
      <div class="mnum">${date.slice(8)}</div>
      <div class="mdots">${dots}${markers.length > 4 ? `<span class="check-meta">+${markers.length - 4}</span>` : ""}</div>
      ${markers.length ? `<div class="mlabel">${esc(markers[0].text)}</div>` : ""}
    </div>`;
  }).join("");

  return `
  <div class="card block-card">
    <div class="cal-nav">
      <button class="btn ghost sm" data-action="monthShift" data-dir="-1">‹</button>
      <h2 style="margin:0">${esc(prettyMonth(ym))}</h2>
      <button class="btn ghost sm" data-action="monthShift" data-dir="1">›</button>
      <button class="btn ghost sm" data-action="monthShift" data-dir="0">Today</button>
    </div>
    <div class="month-head">${WEEKDAYS.slice(1).concat(WEEKDAYS[0]).map((w) => `<div>${w}</div>`).join("")}</div>
    <div class="month-grid">${cellHtml}</div>
  </div>
  <div class="card" style="margin-top:16px">
    <h2>Add an event</h2>
    <div class="row">
      <input type="text" id="evTitle" placeholder="Event title" />
      <input type="date" id="evDate" class="shrink" style="width:150px" value="${todayStr()}" />
      <input type="time" id="evStart" class="shrink" style="width:110px" />
      <button class="btn shrink" data-action="addEvent">Add</button>
    </div>
  </div>`;
}
