/* Opportunities — pipeline hero, weekly apply ritual, deadline badges */
Views.opportunities = function () {
  const ui = (typeof UI !== "undefined") ? UI : { oppTab: "pipeline" };
  const tab = ui.oppTab || "pipeline";
  const tabs = [["pipeline", "Pipeline"], ["list", "All"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setOppTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "add") html = oppAddView(tabs);
  else if (tab === "list") html = oppListView(tabs);
  else html = oppPipelineView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("opportunities", html) : html;
};

function oppTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function oppHero() {
  const st = Store.opportunitiesStatus();
  const apply = st.applyWeek;
  let heroClass = "fit-hero block-card";
  if (!apply.ok && new Date().getDay() === 0) heroClass += " due-today";
  const due = st.dueNext;
  return `<div class="${heroClass}">
    <div class="fit-hero-main">
      <span class="eyebrow">This week</span>
      <h2>${apply.ok ? "Applied / participated ✓" : "Apply to 1 opportunity"}</h2>
      <p class="d">${st.dueSoon ? `${st.dueSoon} deadline${st.dueSoon === 1 ? "" : "s"} in 7 days` : "Track hackathons, internships, contests"}</p>
      ${due ? `<p class="d">Next deadline: <b>${esc(due.title)}</b> · ${prettyDate(due.deadline)}</p>` : ""}
    </div>
    <div class="fit-hero-actions">
      ${!apply.ok ? `<button class="btn" data-action="markWeeklyApply">Mark applied</button>` : ""}
      <button class="btn ghost" data-action="setOppTab" data-tab="add">Add new</button>
    </div>
  </div>`;
}

function oppPipelineView(tabs) {
  const s = Store.get();
  const st = Store.opportunitiesStatus();
  const stages = DATA.oppStatuses.filter((x) => x !== "Dropped");
  const cols = stages.map((stage) => {
    const items = s.opportunities.filter((o) => o.status === stage);
    const cards = items.map((it) => {
      const days = it.deadline ? Store.daysUntil(it.deadline) : null;
      return `<div class="kanban-card opp-card" data-id="${esc(it.id)}">
        <div class="t">${esc(it.title)}</div>
        <div class="d">${C.tag(it.type, "accent")}${days != null && days >= 0 ? " " + C.tag(days === 0 ? "today" : days + "d", days <= 3 ? "warn" : "") : ""}</div>
        <select data-action="setOppStatus" data-id="${esc(it.id)}" style="width:100%;margin-top:8px;font-size:0.8rem">
          ${DATA.oppStatuses.map((st2) => `<option ${st2 === it.status ? "selected" : ""}>${esc(st2)}</option>`).join("")}
        </select>
      </div>`;
    }).join("");
    return `<div class="kanban-list opp-col"><div class="kanban-col-head">${esc(stage)} <span class="sub">${items.length}</span></div>${cards || `<div class="week-empty">—</div>`}</div>`;
  }).join("");

  const activeOpps = s.opportunities.filter((o) => o.status !== "Dropped" && o.status !== "Done").slice(0, 6);
  const oppTray = typeof Exp !== "undefined" && activeOpps.length
    ? `<div class="card block-card" style="margin-bottom:18px"><h2>Active opportunities</h2>
        ${Exp.cardTray(activeOpps.map((o) => ({
          id: o.id,
          title: o.title,
          subtitle: o.status + (o.deadline ? ` · ${prettyDate(o.deadline)}` : ""),
          icon: "🎯",
        })), { section: "opportunities", openAction: "openTrayCard", kind: "opp", empty: "" })}
      </div>`
    : "";

  return `
  ${C.viewHead("Opportunities", "Pipeline, deadlines, weekly apply ritual.")}
  ${oppTabsHtml(tabs)}
  ${oppHero()}
  ${oppTray}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Tracked", value: st.total })}
    ${C.stat({ label: "Due ≤7d", value: st.dueSoon, accent: st.dueSoon > 0 })}
    ${C.stat({ label: "Applied+", value: (st.byStatus.Applied || 0) + (st.byStatus["In progress"] || 0) })}
    ${C.stat({ label: "Done", value: st.byStatus.Done || 0, accent: true })}
  </div>
  <div class="card block-card"><div class="kanban-board opp-pipeline" style="display:flex;gap:12px;overflow-x:auto">${cols}</div></div>`;
}

function oppListView(tabs) {
  const s = Store.get();
  const filter = s._oppFilter || "All";
  const items = filter === "All" ? s.opportunities : s.opportunities.filter((o) => o.status === filter);
  const filters = ["All", ...DATA.oppStatuses].map((f) =>
    `<button class="pill ${filter === f ? "active" : ""}" data-action="filterOpp" data-id="${f}">${esc(f)}</button>`).join("");

  return `
  ${C.viewHead("Opportunities · All", "")}
  ${oppTabsHtml(tabs)}
  <div class="pill-row" style="margin-bottom:12px">${filters}</div>
  ${C.list(items.slice().reverse(), (it) => ({
    title: `${esc(it.title)} ${C.tag(it.type, "accent")}`,
    desc: `${it.deadline ? "⏰ " + prettyDate(it.deadline) + " · " : ""}${it.note ? esc(it.note) : ""}`,
    right: `<select data-action="setOppStatus" data-id="${it.id}" style="width:auto">${DATA.oppStatuses.map((st) => `<option ${st === it.status ? "selected" : ""}>${esc(st)}</option>`).join("")}</select>`,
  }), "delOpp")}`;
}

function oppAddView(tabs) {
  const typeOpts = DATA.oppTypes.map((t) => `<option>${esc(t)}</option>`).join("");
  const statusOpts = DATA.oppStatuses.map((t) => `<option>${esc(t)}</option>`).join("");
  return `
  ${C.viewHead("Opportunities · Add", "")}
  ${oppTabsHtml(tabs)}
  <div class="card block-card">
    <label class="field"><span>Title</span><input type="text" id="oppTitle" placeholder="Smart India Hackathon" /></label>
    <div class="row">
      <label class="field" style="margin:0"><span>Type</span><select id="oppType">${typeOpts}</select></label>
      <label class="field" style="margin:0"><span>Status</span><select id="oppStatus">${statusOpts}</select></label>
    </div>
    <div class="row">
      <label class="field" style="margin:0"><span>Deadline</span><input type="date" id="oppDeadline" /></label>
      <label class="field" style="margin:0;flex:2"><span>Link</span><input type="url" id="oppLink" placeholder="https://" /></label>
    </div>
    <label class="field"><span>Note</span><input type="text" id="oppNote" /></label>
    <button class="btn" data-action="addOpp" style="width:100%">Add to tracker</button>
  </div>`;
}
