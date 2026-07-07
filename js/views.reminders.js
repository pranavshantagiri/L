/* Reminders — due today, recurring, one-off, loud alarms */
Views.reminders = function () {
  const ui = (typeof UI !== "undefined") ? UI : { remindersTab: "today" };
  const tab = ui.remindersTab || "today";
  const tabs = [["today", "Today"], ["all", "All"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setRemindersTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "all") html = remindersAllView(tabs);
  else if (tab === "add") html = remindersAddView(tabs);
  else html = remindersTodayView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("reminders", html) : html;
};

function remindersTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function remindersAlarmPanel() {
  const st = Store.get().settings || {};
  const soundOn = st.reminderSound !== false;
  const repeatOn = st.reminderRepeat !== false;
  const notifOn = !!st.notifications;
  return `<div class="card block-card" style="margin-bottom:18px;border-color:var(--warn)">
    <h2>Alarm mode <span class="sub">keeps blasting until you dismiss</span></h2>
    <p class="note" style="margin-top:0">Enable browser notifications in Settings so alerts fire when this tab is in the background.</p>
    <div class="row" style="flex-wrap:wrap;gap:10px;margin-top:12px">
      <button class="btn" data-action="testReminderAlarm">Test alarm</button>
      <button class="btn ghost sm" data-action="toggleReminderSound">${soundOn ? "Sound on" : "Sound off"}</button>
      <button class="btn ghost sm" data-action="toggleReminderRepeat">${repeatOn ? "Repeat on" : "Repeat off"}</button>
      <button class="btn ghost sm" data-action="toggleNotifications">${notifOn ? "Notifications on" : "Enable notifications"}</button>
    </div>
  </div>`;
}

function remindersHero() {
  const st = Store.remindersStatus();
  return `<div class="fit-hero block-card${st.undone ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Reminders · ${esc(prettyDate(todayStr()))}</span>
      <h2>${st.undone ? st.undone + " due today" : "All clear"}</h2>
      <p class="d">${st.total} total reminder${st.total === 1 ? "" : "s"} configured</p>
    </div>
    <button class="btn ghost sm" data-action="setRemindersTab" data-tab="add">Add</button>
  </div>`;
}

function reminderKindLabel(r) {
  if (r.kind === "daily") return "every day";
  if (r.kind === "weekly") return "every " + weekdayName(+r.weekday);
  if (r.kind === "monthly") return "day " + r.dom + " monthly";
  return prettyDate(r.date);
}

function reminderOverdueClass(r) {
  if (typeof Exp === "undefined" || !Exp.motionOn("reminders") || Store.reminderDone(r.id)) return "";
  if (r.kind === "once" && r.date && r.date < todayStr()) return " reminder-overdue";
  if (r.time) {
    const now = new Date();
    const parts = String(r.time).split(":");
    const due = new Date(todayStr() + "T00:00:00");
    due.setHours(+parts[0] || 0, +parts[1] || 0, 0, 0);
    if (now > due) return " reminder-overdue";
  }
  return "";
}

function remindersDueList() {
  const due = Store.remindersDueOn(todayStr());
  return due.map((r) => {
    const done = Store.reminderDone(r.id);
    return `<li class="check-row${done ? " done" : ""}${reminderOverdueClass(r)}">
      <span class="checkbox" data-action="toggleReminderDone" data-id="${r.id}">${done ? "✓" : ""}</span>
      <span class="check-label">${esc(r.text)}${r.time ? ` <span class="check-meta">${esc(r.time)}</span>` : ""}</span>
      ${C.tag(r.kind, "accent")}
    </li>`;
  }).join("");
}

function remindersTodayView(tabs) {
  const due = Store.remindersDueOn(todayStr());
  const st = Store.remindersStatus();
  const dueTiles = due.map((r) => {
    const done = Store.reminderDone(r.id);
    return C.hubTile({
      id: r.id,
      title: r.text,
      sub: r.time ? `Due ${r.time}` : "Due today",
      pct: done ? 100 : 0,
      meta: reminderKindLabel(r),
      action: done ? "noop" : "toggleReminderDone",
      mega: true,
      active: !done && !!reminderOverdueClass(r),
    });
  }).join("");
  const navTiles = [
    C.hubTile({ id: "all", title: "All reminders", sub: `${st.total} configured`, pct: 0, meta: "Manage list", action: "setRemindersTab", tab: "all", mega: true }),
    C.hubTile({ id: "add", title: "Add reminder", sub: "One-off or recurring", pct: 0, meta: "With alarm", action: "setRemindersTab", tab: "add", mega: true }),
  ].join("");
  return `
  ${C.viewHead("Reminders", "Tap a block — loud alerts until you dismiss.")}
  ${remindersTabsHtml(tabs)}
  ${remindersHero()}
  ${remindersAlarmPanel()}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${dueTiles || navTiles}</div>
  ${due.length ? `<div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${navTiles}</div>` : ""}
  <div class="card block-card">
    <h2>Due today checklist</h2>
    <ul class="checklist">${remindersDueList() || C.empty("Nothing due today.")}</ul>
  </div>`;
}

function remindersAllView(tabs) {
  const allHtml = (Store.get().reminders || []).slice().reverse().map((r) => `<div class="list-item">
    <div class="main"><div class="t">${esc(r.text)} ${C.tag(r.kind, "accent")}</div>
      <div class="d">${esc(reminderKindLabel(r))}${r.time ? " · " + esc(r.time) : ""}</div></div>
    <button class="icon-btn" data-action="delReminder" data-id="${r.id}">✕</button>
  </div>`).join("");
  return `
  ${C.viewHead("Reminders · All", "")}
  ${remindersTabsHtml(tabs)}
  ${remindersHero()}
  ${remindersAlarmPanel()}
  <div class="card">${allHtml || C.empty("No reminders yet.")}</div>`;
}

function remindersAddView(tabs) {
  return `
  ${C.viewHead("Reminders · Add", "")}
  ${remindersTabsHtml(tabs)}
  ${remindersAlarmPanel()}
  <div class="card block-card">
    <label class="field"><span>What</span><input type="text" id="remText" placeholder="Join the Codeforces round" list="remIdeas" /></label>
    <datalist id="remIdeas">${(DATA.reminderIdeas || []).map((i) => `<option value="${esc(i)}">`).join("")}</datalist>
    <div class="row">
      <label class="field" style="margin:0"><span>Repeat</span>
        <select id="remKind"><option value="once">One-off</option><option value="daily">Daily</option><option value="weekly" selected>Weekly</option><option value="monthly">Monthly</option></select></label>
      <label class="field" style="margin:0"><span>Weekday</span>
        <select id="remWeekday">${WEEKDAYS.map((w, i) => `<option value="${i}" ${i === 5 ? "selected" : ""}>${w}</option>`).join("")}</select></label>
      <label class="field" style="margin:0"><span>Day of month</span><input type="number" id="remDom" min="1" max="31" value="1" /></label>
    </div>
    <div class="row">
      <label class="field" style="margin:0"><span>Date (one-off)</span><input type="date" id="remDate" /></label>
      <label class="field" style="margin:0"><span>Time</span><input type="time" id="remTime" /></label>
      <button class="btn shrink" data-action="addReminder">Add</button>
    </div>
    <p class="note" style="margin-top:12px">At the set time: <strong>triple beep alarm</strong> + on-screen banner. Repeats every 60s until you tap Done.</p>
  </div>`;
}
