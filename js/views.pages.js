/* Template-based Pages — Kanban, CRM, Pipeline, Notes as documents you create */
DATA.pageTemplates = [
  { id: "kanban", name: "Kanban board", desc: "Drag cards across columns. Each page is its own board.", icon: "kanban" },
  { id: "crm", name: "People CRM", desc: "Contacts, birthdays, last contacted, gift ideas.", icon: "people" },
  { id: "pipeline", name: "Job pipeline", desc: "Track applications stage by stage.", icon: "pipeline" },
  { id: "notes", name: "Notes doc", desc: "Freeform markdown-style page for plans and writeups.", icon: "pages" },
];

function ensurePageData(p) {
  p.data = p.data || {};
  if (p.template === "kanban" && !p.data.columns) {
    p.data.columns = (DATA.kanbanCols || []).map((c) => ({ id: c.id, label: c.label, wip: c.wip, cards: [] }));
  }
  if (p.template === "crm" && !p.data.people) p.data.people = [];
  if (p.template === "pipeline" && !p.data.jobs) p.data.jobs = [];
  if (p.template === "notes" && p.data.body === undefined) p.data.body = "";
  return p;
}

function pageKanbanHtml(p) {
  ensurePageData(p);
  const cardHtml = (card) => {
    const accent = safeCssColor(card.color) || "";
    return `<div class="kanban-card" draggable="true" data-card-id="${esc(card.id)}"${tileAccentStyle(accent)}>
      <div class="kanban-card-top">${C.priorityBadge(card.priority || 2)}</div>
      <div class="t">${esc(card.text)}</div>
      <div class="kanban-card-actions">
        <button type="button" class="btn ghost xs" data-action="pageKanbanDelCard" data-page="${esc(p.id)}" data-col="${esc(card._col || "")}" data-id="${esc(card.id)}">Delete</button>
      </div>
    </div>`;
  };
  const cols = p.data.columns.map((col) => {
    const items = (col.cards || []).map((c) => Object.assign({}, c, { _col: col.id }));
    const wip = col.wip != null ? ` · WIP ${items.length}/${col.wip}` : "";
    const over = col.wip != null && items.length > col.wip;
    return `<div class="kanban-col block-card${over ? " kanban-over" : ""}" data-kanban-col="${col.id}">
      <h3>${esc(col.label)} <span class="sub">${items.length}${wip}</span></h3>
      <div class="kanban-add row">
        <input type="text" id="pageKanban_${p.id}_${col.id}" placeholder="Add card…" autocomplete="off" />
        <button type="button" class="btn shrink" data-action="pageKanbanAdd" data-page="${esc(p.id)}" data-col="${col.id}">+</button>
      </div>
      <div class="kanban-list" data-drop-col="${col.id}" data-page="${esc(p.id)}">${items.map(cardHtml).join("") || `<div class="empty kanban-empty">Drop cards here</div>`}</div>
    </div>`;
  }).join("");
  return `<div class="kanban-board page-kanban" id="pageKanbanBoard" data-page="${esc(p.id)}">${cols}</div>`;
}

function pageCrmHtml(p) {
  ensurePageData(p);
  const cards = p.data.people.map((person) => {
    const days = person.lastContact ? Math.floor((Date.now() - new Date(person.lastContact + "T00:00:00")) / 86400000) : null;
    const nudge = days != null && days > 30 ? C.tag("reach out", "warn") : "";
    return `<div class="list-item">
      <div class="main"><div class="t">${esc(person.name)} ${nudge}</div>
      <div class="d">${person.email ? esc(person.email) + " · " : ""}${person.birthday ? "bday " + prettyDate(person.birthday) + " · " : ""}${person.lastContact ? "last " + prettyDate(person.lastContact) : "never logged"}</div>
      ${person.note ? `<div class="d">${esc(person.note)}</div>` : ""}</div>
      <button class="btn ghost sm" data-action="pageCrmTouch" data-page="${esc(p.id)}" data-id="${person.id}">Contacted</button>
      <button class="icon-btn" data-action="pageCrmDel" data-page="${esc(p.id)}" data-id="${person.id}">✕</button>
    </div>`;
  }).join("");
  return `<div class="card"><div class="row">
    <input type="text" id="pageCrmName_${p.id}" placeholder="Name" />
    <input type="email" id="pageCrmEmail_${p.id}" placeholder="Email" style="flex:1" />
    <input type="date" id="pageCrmBday_${p.id}" class="shrink" style="width:150px" />
    <button class="btn shrink" data-action="pageCrmAdd" data-page="${esc(p.id)}">Add</button>
  </div></div>
  <div class="card" style="margin-top:16px"><h2>Contacts</h2>${cards ? `<div class="list">${cards}</div>` : C.empty("No contacts yet.")}</div>`;
}

function pagePipelineHtml(p) {
  ensurePageData(p);
  const stages = ["Applied", "OA", "Interview", "Offer", "Rejected"];
  const cols = stages.map((stage) => {
    const items = p.data.jobs.filter((j) => (j.stage || "Applied") === stage);
    return `<div class="kanban-col block-card">
      <h3>${esc(stage)} <span class="sub">${items.length}</span></h3>
      ${items.map((j) => `<div class="kanban-card">
        <div class="t">${esc(j.company)}</div><div class="d">${esc(j.role || "")}${j.date ? " · " + prettyDate(j.date) : ""}</div>
        ${j.link ? `<a href="${safeUrl(j.link)}" target="_blank" rel="noopener" class="note">link</a>` : ""}
        <button class="icon-btn" data-action="pageJobDel" data-page="${esc(p.id)}" data-id="${j.id}">✕</button>
      </div>`).join("")}
    </div>`;
  }).join("");
  return `<div class="card"><div class="row">
    <input type="text" id="pageJobCo_${p.id}" placeholder="Company" />
    <input type="text" id="pageJobRole_${p.id}" placeholder="Role" style="flex:1" />
    <select id="pageJobStage_${p.id}" class="shrink">${stages.map((s) => `<option>${s}</option>`).join("")}</select>
    <button class="btn shrink" data-action="pageJobAdd" data-page="${esc(p.id)}">Add</button>
  </div></div>
  <div class="kanban-board" style="margin-top:16px">${cols}</div>`;
}

function pageNotesHtml(p) {
  ensurePageData(p);
  return `<div class="card page-notes-card">
    <textarea id="pageNotesBody_${p.id}" class="page-notes-body" rows="18" placeholder="Write freely — plans, specs, meeting notes…">${esc(p.data.body)}</textarea>
    <div class="row" style="margin-top:12px;justify-content:flex-end">
      <button class="btn" data-action="pageNotesSave" data-page="${esc(p.id)}">Save</button>
    </div>
  </div>`;
}

Views.pages = function () {
  const pages = Store.pages();
  const tplCards = (DATA.pageTemplates || []).map((t) => `
    <button type="button" class="page-tpl-card" data-action="createPage" data-template="${t.id}">
      <span class="page-tpl-ico" data-icon="${t.icon}"></span>
      <strong>${esc(t.name)}</strong>
      <span class="d">${esc(t.desc)}</span>
    </button>`).join("");

  const list = pages.length ? pages.map((p) => {
    const tpl = (DATA.pageTemplates || []).find((t) => t.id === p.template);
    return `<div class="list-item page-row">
      <div class="main">
        <div class="t">${esc(p.title)} ${C.tag(tpl ? tpl.name : p.template, "accent")}</div>
        <div class="d">Created ${prettyDate(p.created || todayStr())}</div>
      </div>
      <button class="btn sm" data-action="openPage" data-id="${p.id}">Open</button>
      <button class="icon-btn" data-action="deletePage" data-id="${p.id}" title="Delete page">✕</button>
    </div>`;
  }).join("") : "";

  const html = `${C.viewHead("Pages", "Template documents — kanban, CRM, pipeline, notes.")}
  <div class="card" style="margin-bottom:20px">
    <h2>New from template</h2>
    <div class="page-tpl-grid">${tplCards}</div>
  </div>
  <div class="card">
    <h2>Your pages</h2>
    ${list ? `<div class="list">${list}</div>` : C.empty("No pages yet — pick a template above.")}
  </div>`;
  return typeof Exp !== "undefined" ? Exp.wrap("pages", html) : html;
};

Views.page = function () {
  const id = (typeof UI !== "undefined" && UI.pageId) || null;
  const p = id ? Store.pageById(id) : null;
  if (!p) return Views.pages();
  ensurePageData(p);
  const tpl = (DATA.pageTemplates || []).find((t) => t.id === p.template);
  let body = "";
  if (p.template === "kanban") body = pageKanbanHtml(p);
  else if (p.template === "crm") body = pageCrmHtml(p);
  else if (p.template === "pipeline") body = pagePipelineHtml(p);
  else body = pageNotesHtml(p);

  return `${C.viewHead(p.title, tpl ? tpl.desc : "Document")}
  <div class="row" style="margin-bottom:18px;align-items:center">
    <button class="btn ghost sm" data-action="backToPages">← All pages</button>
    <input type="text" id="pageTitleEdit" value="${esc(p.title)}" style="flex:1;max-width:360px" />
    <button class="btn ghost sm" data-action="renamePage" data-id="${esc(p.id)}">Rename</button>
  </div>
  ${body}`;
};
