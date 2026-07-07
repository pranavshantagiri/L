/* Ideas — backlog hero, capture, think-about, hard rules */
Views.ideas = function () {
  const ui = (typeof UI !== "undefined") ? UI : { ideasTab: "backlog" };
  const tab = ui.ideasTab || "backlog";
  const tabs = [["backlog", "Backlog"], ["capture", "Capture"], ["rules", "Rules"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setIdeasTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "capture") html = ideasCaptureView(tabs);
  else if (tab === "rules") html = ideasRulesView(tabs);
  else html = ideasBacklogView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("ideas", html) : html;
};

function ideasTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function ideasHero() {
  const st = Store.ideasStatus();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Ideas & someday</span>
      <h2>${st.ideas} ideas · ${st.think} open questions</h2>
      <p class="d">${st.hobbies} active hobbies this cycle (max 3)</p>
    </div>
    <div class="fit-hero-actions">
      <button class="btn ghost sm" data-action="setIdeasTab" data-tab="capture">Capture</button>
    </div>
  </div>`;
}

function ideasBacklogView(tabs) {
  const s = Store.get();
  const tagVariant = { idea: "accent", hobby: "good", note: "" };
  const ideaList = (s.ideas || []).slice().reverse();
  const listHtml = ideaList.length ? `<div class="list">${ideaList.map((it) => `<div class="list-item">
    <div class="main"><div class="t">${esc(it.text)}</div><div class="d">${prettyDate(it.date)}</div></div>
    ${C.tag(it.tag, tagVariant[it.tag] || "")}
    <button class="btn ghost xs" draggable="false" data-action="promoteIdeaToTask" data-id="${esc(it.id)}" title="→ Kanban">Task</button>
    <button class="btn ghost xs" draggable="false" data-action="promoteIdeaToGoal" data-id="${esc(it.id)}" title="→ Goal">Goal</button>
    <button class="icon-btn" data-action="delIdea" data-id="${esc(it.id)}" title="Delete">✕</button>
  </div>`).join("")}</div>` : C.empty("Nothing here yet.");

  return `
  ${C.viewHead("Ideas", "Backlog and someday-maybe.")}
  ${ideasTabsHtml(tabs)}
  ${ideasHero()}
  <div class="card block-card">
    <h2>Active this cycle</h2>
    <div class="pill-row">${s.activeHobbies.map((h) => `<span class="pill active">${esc(h)}</span>`).join("")}</div>
  </div>
  <div class="grid grid-2">
    <div class="card">${listHtml}</div>
    <div class="card">
      <h2>Think about</h2>
      ${C.list((s.thinkAbout || []).slice().reverse(), (it) => ({
        title: esc(it.text), desc: prettyDate(it.date),
      }), "delThink")}
    </div>
  </div>`;
}

function ideasCaptureView(tabs) {
  const hobbies = DATA.somedayHobbies.map((h) =>
    `<button class="pill" data-action="addHobbyIdea" data-name="${esc(h)}">+ ${esc(h)}</button>`).join("");
  return `
  ${C.viewHead("Ideas · Capture", "")}
  ${ideasTabsHtml(tabs)}
  <div class="grid grid-2">
    <div class="card block-card">
      <h2>New idea</h2>
      <div class="row">
        <input type="text" id="ideaText" placeholder="Explore later…" style="flex:1" />
        <select id="ideaTag" class="shrink"><option value="idea">idea</option><option value="hobby">hobby</option><option value="note">note</option></select>
        <button class="btn shrink" data-action="addIdea">Add</button>
      </div>
    </div>
    <div class="card block-card">
      <h2>Think about</h2>
      <div class="row">
        <input type="text" id="thinkText" placeholder="Open question…" style="flex:1" />
        <button class="btn shrink" data-action="addThink">Add</button>
      </div>
    </div>
  </div>
  <div class="card"><h2>Someday hobbies</h2><div class="pill-row">${hobbies}</div></div>`;
}

function ideasRulesView(tabs) {
  const s = Store.get();
  return `
  ${C.viewHead("Ideas · Rules", "")}
  ${ideasTabsHtml(tabs)}
  <div class="grid grid-2">
    <div class="card block-card"><h2>Hard rules</h2>
      <ul style="margin:8px 0 0 18px;line-height:1.7">${DATA.hardRules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>
    <div class="card block-card"><h2>Anti-doomscroll</h2>
      <ul style="list-style:none;padding:0">${DATA.antiDoom.map((r) => `<li class="kpi-mini">› ${esc(r)}</li>`).join("")}</ul></div>
  </div>
  <div class="card"><h2>Active hobbies</h2>
    <div class="pill-row">${s.activeHobbies.map((h) => `<span class="pill active">${esc(h)}</span>`).join("")}</div></div>`;
}
