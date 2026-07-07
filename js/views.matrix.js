/* Matrix — Eisenhower + DRIP task classification */
Views.matrix = function () {
  const ui = (typeof UI !== "undefined") ? UI : { matrixTab: "overview" };
  const tab = ui.matrixTab || "overview";
  const tabs = [["overview", "Overview"], ["eisenhower", "Eisenhower"], ["drip", "DRIP"], ["tag", "Tag tasks"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setMatrixTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "eisenhower") html = matrixEisenhowerView(tabs);
  else if (tab === "drip") html = matrixDripView(tabs);
  else if (tab === "tag") html = matrixTagView(tabs);
  else html = matrixOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("matrix", html) : html;
};

function matrixTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function matrixTasks() {
  return (Store.get().customTasks || []).filter((t) => !t.done);
}

function matrixEisBuckets(tasks) {
  return {
    do: tasks.filter((t) => t.urgent && t.important),
    schedule: tasks.filter((t) => !t.urgent && t.important),
    delegate: tasks.filter((t) => t.urgent && !t.important),
    drop: tasks.filter((t) => !t.urgent && !t.important),
  };
}

function matrixDripBuckets(tasks) {
  return {
    genius: tasks.filter((t) => t.energy === "charging" && t.money === "high"),
    delegate: tasks.filter((t) => t.energy === "draining" && t.money === "high"),
    replenish: tasks.filter((t) => t.energy === "charging" && t.money === "low"),
    eliminate: tasks.filter((t) => t.energy === "draining" && t.money === "low"),
  };
}

function matrixQuad(title, sub, list, cls) {
  return `<div class="quad ${cls}">
    <div class="quad-head"><b>${esc(title)}</b><span class="check-meta">${esc(sub)} · ${list.length}</span></div>
    ${list.length ? list.map((t) => `<div class="quad-item">${esc(t.text)}</div>`).join("") : `<div class="quad-empty">—</div>`}
  </div>`;
}

function matrixHero() {
  const st = Store.matrixStatus();
  return `<div class="fit-hero block-card${st.doNow ? " active-session" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Task matrix</span>
      <h2>${st.doNow ? st.doNow + " do now" : st.total ? st.total + " open tasks" : "Clear queue"}</h2>
      <p class="d">${st.untagged ? st.untagged + " untagged · classify below" : st.genius + " zone-of-genius tasks"}</p>
    </div>
    <button class="btn ghost sm" data-action="setMatrixTab" data-tab="tag">Tag tasks</button>
  </div>`;
}

function matrixOverviewView(tabs) {
  const st = Store.matrixStatus();
  const eis = matrixEisBuckets(matrixTasks());
  const doList = eis.do.slice(0, 5).map((t) => `<div class="list-item"><div class="main"><div class="t">${esc(t.text)}</div></div>${C.tag("do now", "bad")}</div>`).join("");
  return `
  ${C.viewHead("Matrix", "Eisenhower and DRIP — classify what to do next.")}
  ${matrixTabsHtml(tabs)}
  ${matrixHero()}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Open tasks", value: st.total })}
    ${C.stat({ label: "Do now", value: st.doNow, accent: st.doNow > 0 })}
    ${C.stat({ label: "Schedule", value: st.schedule })}
    ${C.stat({ label: "Untagged", value: st.untagged, accent: st.untagged === 0 })}
  </div>
  <div class="card block-card"><h2>Do now queue</h2>${doList || C.empty("No urgent+important tasks.")}</div>`;
}

function matrixEisenhowerView(tabs) {
  const eis = matrixEisBuckets(matrixTasks());
  return `
  ${C.viewHead("Matrix · Eisenhower", "")}
  ${matrixTabsHtml(tabs)}
  ${matrixHero()}
  <div class="card block-card">
    <div class="matrix-grid matrix-quadrant">
      ${matrixQuad("Do now", "urgent + important", eis.do, "q-do")}
      ${matrixQuad("Schedule", "important, not urgent", eis.schedule, "q-sched")}
      ${matrixQuad("Delegate", "urgent, not important", eis.delegate, "q-deleg")}
      ${matrixQuad("Drop", "neither", eis.drop, "q-drop")}
    </div>
  </div>`;
}

function matrixDripView(tabs) {
  const drip = matrixDripBuckets(matrixTasks());
  return `
  ${C.viewHead("Matrix · DRIP", "")}
  ${matrixTabsHtml(tabs)}
  ${matrixHero()}
  <div class="card block-card">
    <div class="matrix-grid matrix-quadrant">
      ${matrixQuad("Zone of genius", "charging + high $", drip.genius, "q-do")}
      ${matrixQuad("Delegate / automate", "draining + high $", drip.delegate, "q-deleg")}
      ${matrixQuad("Replenish", "charging + low $", drip.replenish, "q-sched")}
      ${matrixQuad("Eliminate", "draining + low $", drip.eliminate, "q-drop")}
    </div>
  </div>`;
}

function matrixTagView(tabs) {
  const tasks = matrixTasks();
  const taggers = tasks.map((t) => `
    <div class="tagger-row">
      <span class="tagger-text">${esc(t.text)}</span>
      <button class="chip ${t.urgent ? "on" : ""}" data-action="toggleTaskUrgent" data-id="${t.id}">urgent</button>
      <button class="chip ${t.important ? "on" : ""}" data-action="toggleTaskImportant" data-id="${t.id}">important</button>
      <button class="chip ${t.energy === "charging" ? "on good" : t.energy === "draining" ? "on bad" : ""}" data-action="cycleTaskEnergy" data-id="${t.id}">${t.energy || "energy"}</button>
      <button class="chip ${t.money === "high" ? "on good" : t.money === "low" ? "on" : ""}" data-action="cycleTaskMoney" data-id="${t.id}">${t.money ? t.money + "$" : "$ value"}</button>
    </div>`).join("");
  return `
  ${C.viewHead("Matrix · Tag", "")}
  ${matrixTabsHtml(tabs)}
  ${matrixHero()}
  <div class="card block-card">
    ${tasks.length ? taggers : C.empty("No active tasks — add some on Today.")}
  </div>`;
}
