/* Always-on-top mini widget window (Tauri) — habits, timer, countdowns */
(async function () {
  await Store.ready;
  const body = document.getElementById("widgetMiniBody");
  if (!body) return;

  function paint() {
    const s = Store.get();
    const wcfg = (s.settings && s.settings.widget) || {};
    const rows = [];
    if (s.activeTimer && wcfg.timer !== false) {
      rows.push(`<div class="wg-row"><span class="wg-k">${esc(s.activeTimer.label || "Timer")}</span><b class="wg-mono">${fmtClock(Store.timerElapsed())}</b></div>`);
    }
    if (wcfg.countdowns !== false && Store.upcomingMilestones) {
      Store.upcomingMilestones().slice(0, 2).forEach((mil) => {
        const d = Store.daysUntil(mil.date);
        rows.push(`<div class="wg-row"><span class="wg-k">${esc(mil.title)}</span><b class="wg-mono">${d != null ? d + "d" : "—"}</b></div>`);
      });
    }
    const log = Store.dayLog();
    const items = Store.checklist();
    const done = items.filter((c) => log.checks[c.id]).length;
    rows.push(`<div class="wg-row"><span class="wg-k">Habits</span><b class="wg-mono">${done}/${items.length}</b></div>`);
    if (wcfg.habits !== false) {
      items.filter((c) => !log.checks[c.id]).slice(0, 3).forEach((c) => {
        rows.push(`<button type="button" class="wg-habit" data-id="${esc(c.id)}">${esc(c.label)}</button>`);
      });
    }
    body.innerHTML = rows.length ? rows.join("") : `<div class="wg-row wg-idle"><span class="wg-k">All clear</span></div>`;
    try { document.title = `L · ${done}/${items.length}`; } catch (_) {}
  }

  body.addEventListener("click", (e) => {
    const btn = e.target.closest(".wg-habit");
    if (!btn) return;
    Store.update((s) => { const l = Store.dayLog(); l.checks[btn.dataset.id] = !l.checks[btn.dataset.id]; });
    paint();
  });

  paint();
  setInterval(paint, 1000);
})();
