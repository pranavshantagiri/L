/* Kanban — task board with WIP limits */
Views.kanban = function () {
  const ui = (typeof UI !== "undefined") ? UI : { kanbanTab: "overview" };
  const tab = ui.kanbanTab || "overview";
  const tabs = [["overview", "Overview"], ["board", "Board"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setKanbanTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "board") html = kanbanBoardView(tabs);
  else html = kanbanOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("kanban", html) : html;
};

function kanbanTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function kanbanCols() {
  const s = Store.get();
  const all = s.customTasks || [];
  return (DATA.kanbanCols || []).map((col) => {
    let items;
    if (col.id === "done") items = all.filter((t) => t.done || t.kanban === "done");
    else if (col.id === "doing") items = all.filter((t) => !t.done && t.kanban === "doing");
    else items = all.filter((t) => !t.done && (!t.kanban || t.kanban === "todo"));
    return { ...col, items };
  });
}

function kanbanCardHtml(t) {
  const accent = safeCssColor(t.color) || "";
  const tags = [];
  if (t.urgent) tags.push(C.tag("urgent", "bad"));
  if (t.important) tags.push(C.tag("important", "warn"));
  if (t.energy) tags.push(C.tag(t.energy, "accent"));
  return `<div class="kanban-card" draggable="true" data-id="${esc(t.id)}"${tileAccentStyle(accent)}>
    <div class="kanban-card-top">${C.priorityBadge(t.priority || 2)}${tags.join("")}</div>
    <div class="t">${esc(t.text)}</div>
    <div class="d">${esc(t.cat || "general")}</div>
    <div class="kanban-card-actions">
      <button type="button" class="btn ghost xs" draggable="false" data-action="editCustomTask" data-id="${esc(t.id)}">Edit</button>
      <button type="button" class="btn ghost xs" draggable="false" data-action="delCustomTask" data-id="${esc(t.id)}">Delete</button>
    </div>
  </div>`;
}

function kanbanBoardHtml() {
  const cols = kanbanCols();
  return cols.map((col) => {
    const wip = col.wip != null ? ` · WIP ${col.items.length}/${col.wip}` : "";
    const overWip = col.wip != null && col.items.length > col.wip;
    return `<div class="kanban-col block-card${overWip ? " kanban-over" : ""}" data-kanban-col="${col.id}">
      <h3>${esc(col.label)} <span class="sub">${col.items.length}${wip}</span></h3>
      <div class="kanban-add row">
        <input type="text" id="kanbanNew_${col.id}" placeholder="Add card…" />
        <button type="button" class="btn shrink" data-action="kanbanAdd" data-col="${col.id}">+</button>
      </div>
      <div class="kanban-list" data-drop-col="${col.id}">${col.items.map(kanbanCardHtml).join("") || `<div class="empty kanban-empty">Drop cards here</div>`}</div>
    </div>`;
  }).join("");
}

function kanbanHero() {
  const st = Store.kanbanStatus();
  return `<div class="fit-hero block-card${st.overWip ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Kanban</span>
      <h2>${st.doing} in progress · ${st.todo} to do</h2>
      <p class="d">WIP limit ${st.wip} on Doing${st.overWip ? " · over limit!" : ""} · ${st.done} done</p>
    </div>
    <button class="btn ghost sm" data-action="setKanbanTab" data-tab="board">Open board</button>
  </div>`;
}

function kanbanOverviewView(tabs) {
  const st = Store.kanbanStatus();
  const doing = (Store.get().customTasks || []).filter((t) => !t.done && t.kanban === "doing").slice(0, 5);
  return `
  ${C.viewHead("Kanban", "Drag cards between columns. Tasks sync with Today and Matrix.")}
  ${kanbanTabsHtml(tabs)}
  ${kanbanHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "To do", value: st.todo })}
    ${C.stat({ label: "Doing", value: st.doing, accent: st.overWip })}
    ${C.stat({ label: "Done", value: st.done })}
  </div>
  ${doing.length ? `<div class="card block-card"><h2>In progress</h2><div class="list">${doing.map((t) => `<div class="list-item"><div class="main"><div class="t">${esc(t.text)}</div></div>${C.tag("doing", "accent")}</div>`).join("")}</div></div>` : C.empty("Nothing in Doing — open the board.")}`;
}

function kanbanBoardView(tabs) {
  return `
  ${C.viewHead("Kanban · Board", "")}
  ${kanbanTabsHtml(tabs)}
  ${kanbanHero()}
  <div class="kanban-board" id="kanbanBoard">${kanbanBoardHtml()}</div>`;
}
