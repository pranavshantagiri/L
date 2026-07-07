/* Projects — mega-tile home + per-project detail (isolated tasks/milestones) */
Views.project = function () {
  const ui = (typeof UI !== "undefined") ? UI : { projTab: "home" };
  if (ui.projDetailId) return typeof Exp !== "undefined" ? Exp.wrap("project", projectDetailView(ui.projDetailId)) : projectDetailView(ui.projDetailId);

  const tab = ui.projTab || "home";
  const tabs = [["home", "Home"], ["build", "Build"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setProjTab" data-tab="${k}">${l}</button>`).join("");

  const html = tab === "build" ? projectBuildView(tabs) : projectHomeView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("project", html) : html;
};

function projectTabsHtml(tabs) {
  return `<div class="pill-row">${tabs}</div>`;
}

function projectTaskIcon(kind) {
  if (kind === "video") return "▶";
  if (kind === "article") return "📄";
  if (kind === "obsidian") return "◈";
  return "•";
}

function projectSessionRows(sessions, showProject) {
  if (!sessions.length) return C.empty("No build blocks logged yet.");
  return sessions.map((s) => `<div class="list-item project-session-row">
    <div class="main">
      <div class="t">${showProject && s.projectName ? esc(s.projectName) + " · " : ""}${s.minutes} min</div>
      <div class="d">${prettyDate(s.date)}${s.note ? " · " + esc(s.note) : ""}</div>
    </div>
    <button class="icon-btn" data-action="delProjectSession" data-id="${esc(s.id)}">✕</button>
  </div>`).join("");
}

function projectHomeView(tabs) {
  const overview = Store.projectsOverview();
  const recent = Store.allProjectSessions({ limit: 10 });
  const sess = Store.get().activeProjectSession;
  const seeds = (typeof DATA !== "undefined" ? DATA.projectIdeas : [])
    .filter((s) => !overview.some((o) => o.id === s.id || o.name === s.name));

  let activeBanner = "";
  if (sess) {
    const p = sess.projectId ? Store.projectById(sess.projectId) : null;
    activeBanner = `<div class="card block-card active-session" style="margin-bottom:18px;border-color:var(--accent)">
      <span class="eyebrow">Build block running</span>
      <strong>${esc(p ? p.name : "Project")}</strong>
      <div class="fit-elapsed proj-elapsed" data-started-at="${sess.startedAt || Date.now()}">00:00</div>
      <div class="row" style="margin-top:10px;gap:8px">
        <button class="btn sm" data-action="setProjTab" data-tab="build">Open</button>
        <button class="btn ghost sm" data-action="completeProjectSession">Finish</button>
      </div>
    </div>`;
  }

  const tiles = overview.map((row) => {
    const pct = row.msTotal ? (row.msDone / row.msTotal) * 100 : (row.tasksTotal ? (row.tasksDone / row.tasksTotal) * 100 : 0);
    const meta = `${row.tasksDone}/${row.tasksTotal} tasks · ${row.weekMin}m · ${row.weekSessions} blocks`;
    return C.hubTile({
      id: row.id,
      title: row.name,
      sub: row.note || "Tap to open progress",
      pct,
      meta,
      action: "openProjectDetail",
      active: row.isActive,
      mega: true,
    });
  }).join("");

  const seedPills = seeds.map((s) =>
    `<button class="pill" data-action="addProjectFromSeed" data-id="${esc(s.id)}">+ ${esc(s.name)}</button>`).join("");

  return `
  ${C.viewHead("Projects", "Tap a project block to see everything for that build.")}
  ${projectTabsHtml(tabs)}
  ${activeBanner}
  <div class="hub-tile-grid project-mega-grid">${tiles || `<p class="note" style="grid-column:1/-1">No projects yet — add one below.</p>`}</div>
  <div class="card block-card" style="margin-top:18px">
    <h2>New project</h2>
    <div class="row" style="flex-wrap:wrap;gap:8px">
      <input type="text" id="newProjName" placeholder="Project name" style="flex:1;min-width:160px" />
      <input type="text" id="newProjNote" placeholder="One-line goal" style="flex:2;min-width:200px" />
      <input type="text" id="newProjObsidian" placeholder="Obsidian path (optional)" style="flex:2;min-width:200px" />
      <button class="btn shrink" data-action="addCustomProject">Create</button>
    </div>
    ${seeds.length ? `<p class="note" style="margin-top:12px;margin-bottom:8px">Or start from an idea:</p><div class="pill-row">${seedPills}</div>` : ""}
  </div>
  <div class="card block-card">
    <h2>Recent build blocks</h2>
    <div class="list">${projectSessionRows(recent, true)}</div>
  </div>`;
}

function projectDetailView(projectId) {
  const p = Store.projectById(projectId);
  if (!p || p.seed) {
    return `${C.viewHead("Project", "")}<p class="note">Project not found.</p>
      <button class="btn ghost" data-action="closeProjectDetail">← Back</button>`;
  }

  Store.ensureCustomProjects();
  const row = Store.projectsOverview().find((r) => r.id === projectId) || { msDone: 0, msTotal: 0, tasksDone: 0, tasksTotal: 0, weekMin: 0 };
  const ms = p.milestones || [];
  const tasks = p.tasks || [];
  const openTasks = tasks.filter((t) => !t.done);
  const doneTasks = tasks.filter((t) => t.done);
  const sessions = Store.projectSessionsFor(p.id, { limit: 12 });
  const msPct = ms.length ? Math.round((row.msDone / row.msTotal) * 100) : 0;

  const msRows = ms.map((m) => {
    const dotM = !m.done && m.dueDate && Store.isDueSoon(m.dueDate) ? Store.reminderDotHtml(m.dueDate) : "";
    return `<div class="project-milestone-row${m.done ? " done" : ""}" data-project="${esc(p.id)}">
      <button type="button" class="check-row${m.done ? " done" : ""}" data-action="toggleProjMilestone" data-pid="${esc(p.id)}" data-mid="${esc(m.id)}">
        <span class="checkbox">${m.done ? "✓" : ""}</span></button>
      <input type="text" value="${esc(m.text)}" data-action="blurProjMilestoneText" data-pid="${esc(p.id)}" data-mid="${esc(m.id)}" />
      <input type="date" value="${esc(m.dueDate || "")}" data-action="blurProjMilestoneDate" data-pid="${esc(p.id)}" data-mid="${esc(m.id)}" />
      ${dotM}
      <button class="icon-btn" data-action="delProjMilestone" data-pid="${esc(p.id)}" data-mid="${esc(m.id)}">✕</button>
    </div>`;
  }).join("");

  const taskList = (list, label) => list.map((t) => {
    const linkBtn = t.link
      ? (t.kind === "obsidian"
        ? `<button class="btn ghost xs" data-action="openObsidianPath" data-path="${esc(t.link)}">Open</button>`
        : `<a class="btn ghost xs" href="${esc(t.link)}" target="_blank" rel="noopener">Open</a>`)
      : "";
    return `<div class="list-item project-task-row${t.done ? " done" : ""}" data-project="${esc(p.id)}" data-task="${esc(t.id)}">
      <button type="button" class="check-row${t.done ? " done" : ""}" data-action="toggleProjTask" data-pid="${esc(p.id)}" data-tid="${esc(t.id)}">
        <span class="checkbox">${t.done ? "✓" : ""}</span>
        <span class="project-task-kind">${projectTaskIcon(t.kind)}</span>
        <span class="check-label">${esc(t.text)}</span>
      </button>
      ${linkBtn}
      <button class="icon-btn" data-action="delProjTask" data-pid="${esc(p.id)}" data-tid="${esc(t.id)}">✕</button>
    </div>`;
  }).join("") || `<p class="note">No ${label}.</p>`;

  return `
  <div class="project-detail-head">
    <button class="btn ghost sm" data-action="closeProjectDetail">← All projects</button>
    ${Store.activeProjectId() !== p.id ? `<button class="btn ghost sm" data-action="setProject" data-id="${esc(p.id)}">Set focus</button>` : C.tag("focus", "accent")}
  </div>
  <div class="fit-hero block-card project-detail-hero">
    <div class="fit-hero-main">
      <span class="eyebrow">Project</span>
      <h1 class="project-mega-title">${esc(p.name)}</h1>
      <p class="d">${esc(p.note || "")}</p>
    </div>
    <div class="fit-hero-actions">
      <button class="btn" data-action="startProjectSessionFor" data-id="${esc(p.id)}">Start build block</button>
      ${p.obsidianPath ? `<button class="btn ghost sm" data-action="openObsidian" data-id="${esc(p.id)}">Obsidian</button>` : ""}
      ${p.repoUrl ? `<a class="btn ghost sm" href="${esc(p.repoUrl)}" target="_blank" rel="noopener">Repo</a>` : ""}
    </div>
  </div>
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Milestones", value: row.msDone, unit: `/ ${row.msTotal}` })}
    ${C.stat({ label: "Tasks done", value: row.tasksDone, unit: `/ ${row.tasksTotal}` })}
    ${C.stat({ label: "Build min", value: row.weekMin, unit: "7d" })}
    ${C.stat({ label: "Blocks", value: sessions.length, unit: "logged" })}
  </div>
  <div class="progress-bar" style="margin-bottom:18px"><div class="progress-fill" style="width:${msPct}%"></div></div>
  <div class="grid grid-2">
    <div class="card block-card">
      <h2>Links &amp; notes</h2>
      <label class="field"><span>Obsidian path</span>
        <input type="text" id="projObs_${esc(p.id)}" value="${esc(p.obsidianPath || "")}" placeholder="Vault/Projects/…" /></label>
      <label class="field"><span>Repo URL</span>
        <input type="url" id="projRepo_${esc(p.id)}" value="${esc(p.repoUrl || "")}" placeholder="https://github.com/…" /></label>
      <label class="field"><span>Details</span>
        <textarea id="projDetails_${esc(p.id)}" rows="3">${esc(p.details || "")}</textarea></label>
      <button class="btn sm" data-action="saveProjectDetail" data-id="${esc(p.id)}">Save</button>
    </div>
    <div class="card block-card">
      <h2>Milestones</h2>
      ${msRows || C.empty("Add milestones below.")}
      <div class="row" style="margin-top:10px">
        <input type="text" id="newMsText_${esc(p.id)}" placeholder="Milestone" style="flex:1" />
        <input type="date" id="newMsDate_${esc(p.id)}" />
        <button class="btn sm shrink" data-action="addProjMilestone" data-id="${esc(p.id)}">Add</button>
      </div>
    </div>
  </div>
  <div class="grid grid-2" style="margin-top:18px">
    <div class="card block-card">
      <h2>To do <span class="sub">${openTasks.length}</span></h2>
      <div class="list project-task-list">${taskList(openTasks, "open tasks")}</div>
      <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:8px">
        <input type="text" id="newTaskText_${esc(p.id)}" placeholder="Task or resource" style="flex:2" />
        <input type="text" id="newTaskLink_${esc(p.id)}" placeholder="URL or Obsidian path" style="flex:2" />
        <select id="newTaskKind_${esc(p.id)}">
          <option value="task">Task</option><option value="video">Video</option>
          <option value="article">Article</option><option value="obsidian">Obsidian</option>
        </select>
        <button class="btn sm" data-action="addProjTask" data-id="${esc(p.id)}">Add</button>
      </div>
    </div>
    <div class="card block-card">
      <h2>Done <span class="sub">${doneTasks.length}</span></h2>
      <div class="list project-task-list">${taskList(doneTasks, "completed tasks")}</div>
    </div>
  </div>
  <div class="card block-card" style="margin-top:18px">
    <h2>Build log</h2>
    <div class="list">${projectSessionRows(sessions.map((s) => ({ ...s, projectName: p.name })), false)}</div>
  </div>
  <div class="row" style="margin-top:14px;justify-content:flex-end">
    <button class="btn ghost danger" data-action="delCustomProject" data-id="${esc(p.id)}">Delete project</button>
  </div>`;
}

function projectBuildView(tabs) {
  const sess = Store.get().activeProjectSession;
  const projects = Store.ensureCustomProjects();
  const activeId = Store.activeProjectId();
  const picker = projects.length ? `<label class="field"><span>Project</span>
    <select id="buildProjectPick">${projects.map((p) =>
      `<option value="${esc(p.id)}" ${(sess && sess.projectId === p.id) || (!sess && activeId === p.id) ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
    </select></label>` : "";

  const recent = Store.allProjectSessions({ limit: 15 });

  if (!sess) {
    return `
    ${C.viewHead("Projects · Build", "")}
    ${projectTabsHtml(tabs)}
    <div class="card block-card">
      ${picker || `<p class="note">Create a project on Home first.</p>`}
      <label class="field"><span>Working on</span>
        <input type="text" id="buildSessionNote" placeholder="Feature, bugfix, tutorial…" /></label>
      <button class="btn" data-action="startProjectSession"${projects.length ? "" : " disabled"}>Start build block</button>
    </div>
    <div class="card block-card">
      <h2>Build history</h2>
      <div class="list">${projectSessionRows(recent, true)}</div>
    </div>`;
  }

  const proj = sess.projectId ? Store.projectById(sess.projectId) : null;
  return `
  ${C.viewHead("Build · " + (proj ? esc(proj.name) : "Session"), "")}
  ${projectTabsHtml(tabs)}
  <div class="fit-hero block-card active-session">
    <div class="fit-elapsed proj-elapsed lg" data-started-at="${sess.startedAt || Date.now()}">00:00</div>
    <label class="field"><span>Working on</span>
      <input type="text" id="projSessionNote" value="${esc(sess.note || "")}" /></label>
    <div class="fit-hero-actions">
      <button class="btn" data-action="completeProjectSession">Finish &amp; log</button>
      <button class="btn ghost" data-action="cancelProjectSession">Cancel</button>
    </div>
  </div>
  <div class="card block-card">
    <h2>Recent blocks</h2>
    <div class="list">${projectSessionRows(recent, true)}</div>
  </div>`;
}
