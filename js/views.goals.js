/* Goals — priority hero, milestone progress, hub tiles + detail */
Views.goals = function () {
  const ui = (typeof UI !== "undefined") ? UI : { goalsTab: "overview" };
  if (ui.goalsDetailId) {
    const html = goalDetailView(ui.goalsDetailId);
    return typeof Exp !== "undefined" ? Exp.wrap("goals", html) : html;
  }
  const tab = ui.goalsTab || "overview";
  const tabs = [["overview", "Overview"], ["map", "Map"], ["goals", "All goals"], ["add", "New goal"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setGoalsTab" data-tab="${k}">${l}</button>`).join("");

  let html = "";
  if (tab === "add") html = goalsAddView(tabs);
  else if (tab === "goals") html = goalsListView(tabs);
  else if (tab === "map") html = goalsMapView(tabs);
  else html = goalsOverviewView(tabs);

  return typeof Exp !== "undefined" ? Exp.wrap("goals", html) : html;
};

function goalsTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function goalsHero() {
  const st = Store.goalsStatus();
  const top = st.top;
  if (!top) {
    return `<div class="fit-hero block-card"><div class="fit-hero-main">
      <span class="eyebrow">Goals</span><h2>Define your outcomes</h2>
      <p class="d">Milestones, deadlines, GPS problem/solution</p></div>
      <div class="fit-hero-actions"><button class="btn" data-action="setGoalsTab" data-tab="add">New goal</button></div></div>`;
  }
  const ms = top.milestones || [];
  const doneMs = ms.filter((m) => m.done).length;
  const pct = ms.length ? (doneMs / ms.length) * 100 : 0;
  const daysLeft = top.deadline ? Store.daysUntil(top.deadline) : null;
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Top priority · P${top.priority || 5}</span>
      <h2>${esc(top.title)}</h2>
      <p class="d">${doneMs}/${ms.length} milestones · ${daysLeft != null ? (daysLeft < 0 ? "overdue" : daysLeft + "d left") : "no deadline"}</p>
      ${C.fitRing(pct, `${Math.round(pct)}%`)}
    </div>
    <div class="fit-hero-actions">
      <button class="btn ghost sm" data-action="setGoalsTab" data-tab="goals">All goals</button>
    </div>
  </div>`;
}

function goalCard(g) {
  const ms = g.milestones || [];
  const doneMs = ms.filter((m) => m.done).length;
  const pct = ms.length ? (doneMs / ms.length) * 100 : 0;
  const prio = g.priority || 5;
  const prioVar = prio >= 8 ? "bad" : prio >= 5 ? "warn" : "accent";
  const daysLeft = g.deadline ? Store.daysUntil(g.deadline) : null;
  const dl = daysLeft === null ? "" : daysLeft < 0 ? C.tag("overdue", "bad") : daysLeft === 0 ? C.tag("today", "warn") : C.tag(daysLeft + "d", daysLeft <= 7 ? "warn" : "accent");
  const milestonesHtml = ms.map((m) => `<li class="check-row${m.done ? " done" : ""}">
    <span class="checkbox" data-action="toggleMilestone2" data-goal="${g.id}" data-id="${m.id}">${m.done ? "✓" : ""}</span>
    <span class="check-label">${esc(m.text)}</span>
    <button class="icon-btn" data-action="delMilestone" data-goal="${g.id}" data-id="${m.id}">✕</button>
  </li>`).join("");
  return `<div class="card block-card" style="margin-bottom:14px">
    <h2>${esc(g.title)} ${C.tag("P" + prio, prioVar)} <span class="sub">${dl}
      <button class="icon-btn" data-action="delGoal" data-id="${g.id}">✕</button></span></h2>
    ${g.why ? `<p class="note" style="margin-top:0">${esc(g.why)}</p>` : ""}
    ${(g.problem || g.solution) ? `<div class="gps">${g.problem ? `<div><span class="gps-k">Problem</span> ${esc(g.problem)}</div>` : ""}${g.solution ? `<div><span class="gps-k">Solution</span> ${esc(g.solution)}</div>` : ""}</div>` : ""}
    <div class="kpi-mini" style="margin:6px 0"><span>Priority</span>
      <input type="range" min="1" max="10" value="${prio}" data-action="setGoalPriority" data-id="${g.id}" style="flex:1;max-width:200px" /><b>${prio}/10</b></div>
    ${C.bar(pct, pct >= 100 ? "good" : "")}
    <ul class="checklist" style="margin-top:12px">${milestonesHtml || C.empty("No milestones.")}</ul>
    <div class="row" style="margin-top:8px">
      <input type="text" id="ms_${g.id}" placeholder="Add milestone…" />
      <button class="btn ghost sm shrink" data-action="addMilestone" data-goal="${g.id}">+ Milestone</button>
    </div>
  </div>`;
}

function goalsMapView(tabs) {
  const st = Store.goalsStatus();
  const nodes = Store.goalsPathNodes();
  const map = typeof Exp !== "undefined" && nodes.length
    ? Exp.pathMap(nodes, { section: "goals", openAction: "openGoalsMilestone", kind: "milestone", width: Math.max(720, nodes.length * 92), height: 200 })
    : C.empty(st.top ? "Add milestones to your top goal." : "Create a goal with milestones first.");
  return `
  ${C.viewHead("Goals · Map", "Tap a milestone to toggle done.")}
  ${goalsTabsHtml(tabs)}
  ${goalsHero()}
  <div class="card block-card">${map}</div>`;
}

function goalsOverviewView(tabs) {
  const st = Store.goalsStatus();
  const goals = (Store.get().goals || []).slice().sort((a, b) => (b.priority || 5) - (a.priority || 5));
  const sectionTiles = [
    C.hubTile({ id: "map", title: "Milestone map", sub: "Visual path", pct: st.pct, meta: `${st.msDone}/${st.msTotal} done`, action: "setGoalsTab", tab: "map", mega: true }),
    C.hubTile({ id: "all", title: "All goals", sub: "Full list + edit", pct: st.count ? (st.msDone / Math.max(1, st.msTotal)) * 100 : 0, meta: `${st.count} active`, action: "setGoalsTab", tab: "goals", mega: true }),
    C.hubTile({ id: "add", title: "New goal", sub: "Define an outcome", pct: 0, meta: "GPS problem/solution", action: "setGoalsTab", tab: "add", mega: true }),
  ].join("");
  const goalTiles = goals.map((g) => {
    const ms = g.milestones || [];
    const doneMs = ms.filter((m) => m.done).length;
    const pct = ms.length ? (doneMs / ms.length) * 100 : 0;
    const daysLeft = g.deadline ? Store.daysUntil(g.deadline) : null;
    const dl = daysLeft === null ? "" : daysLeft < 0 ? "overdue" : daysLeft + "d left";
    return C.hubTile({
      id: g.id,
      title: g.title,
      sub: g.why || `P${g.priority || 5} priority`,
      pct,
      meta: `${doneMs}/${ms.length} milestones${dl ? " · " + dl : ""}`,
      action: "openGoalDetail",
      active: st.top && st.top.id === g.id,
      mega: true,
    });
  }).join("");
  return `
  ${C.viewHead("Goals", "Tap a goal block to open its progress.")}
  ${goalsTabsHtml(tabs)}
  ${goalsHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Active goals", value: st.count })}
    ${C.stat({ label: "Milestones done", value: st.msDone, unit: `/ ${st.msTotal}`, accent: st.pct >= 100 })}
    ${C.stat({ label: "Overdue", value: st.overdue, accent: st.overdue === 0 })}
  </div>
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${sectionTiles}</div>
  <div class="hub-tile-grid section-hub-mega">${goalTiles || `<p class="note" style="grid-column:1/-1">No goals yet — tap New goal above.</p>`}</div>`;
}

function goalDetailView(goalId) {
  const g = (Store.get().goals || []).find((x) => x.id === goalId);
  if (!g) {
    return `${C.viewHead("Goal", "")}<p class="note">Goal not found.</p>
      <button class="btn ghost" data-action="closeGoalDetail">← Back</button>`;
  }
  const ms = g.milestones || [];
  const doneMs = ms.filter((m) => m.done).length;
  const pct = ms.length ? (doneMs / ms.length) * 100 : 0;
  return `
  <div class="project-detail-head">
    <button class="btn ghost sm" data-action="closeGoalDetail">← All goals</button>
    <button class="btn ghost sm" data-action="setGoalsTab" data-tab="map">Open map</button>
  </div>
  <div class="fit-hero block-card project-detail-hero">
    <div class="fit-hero-main">
      <span class="eyebrow">Goal · P${g.priority || 5}</span>
      <h1 class="project-mega-title">${esc(g.title)}</h1>
      ${g.why ? `<p class="d">${esc(g.why)}</p>` : ""}
      ${C.fitRing(pct, `${doneMs}/${ms.length}`)}
    </div>
  </div>
  ${goalCard(g)}`;
}

function goalsListView(tabs) {
  const goals = (Store.get().goals || []).slice().sort((a, b) => (b.priority || 5) - (a.priority || 5));
  return `
  ${C.viewHead("Goals · All", "")}
  ${goalsTabsHtml(tabs)}
  ${goals.map(goalCard).join("") || C.empty("No goals yet.")}`;
}

function goalsAddView(tabs) {
  return `
  ${C.viewHead("Goals · New", "")}
  ${goalsTabsHtml(tabs)}
  <div class="card block-card">
    <label class="field"><span>Goal</span><input type="text" id="goalTitle" placeholder="GATE prep / internship" /></label>
    <div class="row">
      <label class="field" style="margin:0"><span>Priority</span><input type="number" id="goalPriority" min="1" max="10" value="5" /></label>
      <label class="field" style="margin:0"><span>Deadline</span><input type="date" id="goalDeadline" /></label>
    </div>
    <label class="field"><span>Why</span><input type="text" id="goalWhy" placeholder="Optional context" /></label>
    <div class="row">
      <label class="field" style="margin:0;flex:1"><span>Problem</span><input type="text" id="goalProblem" /></label>
      <label class="field" style="margin:0;flex:1"><span>Solution</span><input type="text" id="goalSolution" /></label>
    </div>
    <button class="btn" data-action="addGoal" style="width:100%">Create goal</button>
  </div>`;
}
