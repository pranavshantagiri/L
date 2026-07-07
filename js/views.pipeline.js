/* Pipeline — job / internship tracker */
Views.pipeline = function () {
  const ui = (typeof UI !== "undefined") ? UI : { pipelineTab: "overview" };
  const tab = ui.pipelineTab || "overview";
  const tabs = [["overview", "Overview"], ["board", "Board"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setPipelineTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "board") html = pipelineBoardView(tabs);
  else if (tab === "add") html = pipelineAddView(tabs);
  else html = pipelineOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("pipeline", html) : html;
};

const PIPELINE_STAGES = ["Applied", "OA", "Interview", "Offer", "Rejected"];

function pipelineTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function pipelineHero() {
  const st = Store.pipelineStatus();
  return `<div class="fit-hero block-card${st.interviews ? " active-session" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Job pipeline</span>
      <h2>${st.active ? st.active + " active" : "Track applications"}</h2>
      <p class="d">${st.interviews ? st.interviews + " in interview" : ""}${st.offers ? (st.interviews ? " · " : "") + st.offers + " offer(s)" : st.total ? st.total + " total" : " Internships & full-time"}</p>
    </div>
    <button class="btn ghost sm" data-action="setPipelineTab" data-tab="add">Add application</button>
  </div>`;
}

function pipelineBoardHtml() {
  const jobs = Store.get().jobPipeline || [];
  return PIPELINE_STAGES.map((stage) => {
    const items = jobs.filter((j) => (j.stage || "Applied") === stage);
    return `<div class="kanban-col block-card">
      <h3>${esc(stage)} <span class="sub">${items.length}</span></h3>
      ${items.map((j) => `<div class="kanban-card">
        <div class="t">${esc(j.company)}</div><div class="d">${esc(j.role || "")}${j.date ? " · " + prettyDate(j.date) : ""}</div>
        ${j.link ? `<a href="${safeUrl(j.link)}" target="_blank" rel="noopener" class="note">link</a>` : ""}
        <button class="icon-btn" data-action="delJob" data-id="${j.id}">✕</button>
      </div>`).join("")}
    </div>`;
  }).join("");
}

function pipelineOverviewView(tabs) {
  const st = Store.pipelineStatus();
  const jobs = (Store.get().jobPipeline || []).filter((j) => j.stage !== "Rejected" && j.stage !== "Offer").slice(0, 6);
  return `
  ${C.viewHead("Pipeline", "Track internships and job applications stage by stage.")}
  ${pipelineTabsHtml(tabs)}
  ${pipelineHero()}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Active", value: st.active, accent: true })}
    ${C.stat({ label: "Interview", value: st.interviews })}
    ${C.stat({ label: "Offers", value: st.offers, accent: st.offers > 0 })}
    ${C.stat({ label: "Total", value: st.total })}
  </div>
  ${jobs.length ? `<div class="card block-card"><h2>In flight</h2><div class="list">${jobs.map((j) => `<div class="list-item"><div class="main"><div class="t">${esc(j.company)}</div><div class="d">${esc(j.role || "")} · ${esc(j.stage || "Applied")}</div></div>${C.tag(j.stage || "Applied", "accent")}</div>`).join("")}</div></div>` : C.empty("No applications yet.")}`;
}

function pipelineBoardView(tabs) {
  return `
  ${C.viewHead("Pipeline · Board", "")}
  ${pipelineTabsHtml(tabs)}
  ${pipelineHero()}
  <div class="kanban-board">${pipelineBoardHtml()}</div>`;
}

function pipelineAddView(tabs) {
  return `
  ${C.viewHead("Pipeline · Add", "")}
  ${pipelineTabsHtml(tabs)}
  ${pipelineHero()}
  <div class="card block-card">
    <div class="row">
      <input type="text" id="jobCompany" placeholder="Company" />
      <input type="text" id="jobRole" placeholder="Role" style="flex:1" />
      <select id="jobStage" class="shrink">${PIPELINE_STAGES.map((s) => `<option>${s}</option>`).join("")}</select>
      <button class="btn shrink" data-action="addJob">Add</button>
    </div>
  </div>`;
}
