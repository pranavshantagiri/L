/* Curriculum — current topic hero, track progress, full topic trees */
Views.curriculum = function () {
  const ui = (typeof UI !== "undefined") ? UI : { currTab: "overview" };
  const tab = ui.currTab || "overview";
  const tabs = [["overview", "Overview"], ["path", "Path"], ["tracks", "Tracks"], ["manage", "Manage"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setCurrTab" data-tab="${k}">${l}</button>`).join("");

  let html = "";
  if (tab === "path") html = curriculumPathView(tabs);
  else if (tab === "tracks") html = curriculumTracksView(tabs);
  else if (tab === "manage") html = curriculumManageView(tabs);
  else html = curriculumOverviewView(tabs);

  return typeof Exp !== "undefined" ? Exp.wrap("curriculum", html) : html;
};

function currTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function monthOptions(selected) {
  const base = monthOf();
  const opts = [];
  for (let i = -12; i <= 24; i++) {
    const m = addMonths(base, i);
    opts.push(`<option value="${m}" ${m === selected ? "selected" : ""}>${prettyMonth(m)}</option>`);
  }
  return opts.join("");
}

function curriculumHero() {
  const foc = Store.curriculumFocus();
  const cur = foc.current;
  if (!cur || !cur.current) {
    return `<div class="fit-hero block-card"><div class="fit-hero-main">
      <span class="eyebrow">Curriculum</span><h2>No current topic</h2>
      <p class="d">Add tracks or mark topics done to advance</p></div>
      <button class="btn ghost sm" data-action="setCurrTab" data-tab="manage">Add track</button></div>`;
  }
  const tp = cur.current.topic;
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">${esc(cur.track.icon)} ${esc(cur.track.name)}</span>
      <h2>${esc(tp.title)}</h2>
      <p class="d">${cur.current.hours}h · ${esc(prettyDate(cur.current.startDate))}–${esc(prettyDate(cur.current.endDate))}</p>
    </div>
    <div class="fit-hero-actions">
      <button class="btn" data-action="setCurrTab" data-tab="tracks">Open track</button>
    </div>
  </div>`;
}

function curriculumPathView(tabs) {
  const nodes = Store.curriculumPathNodes();
  const map = typeof Exp !== "undefined" && nodes.length
    ? Exp.pathMap(nodes, { section: "curriculum", openAction: "openCurrNode", kind: "currTopic", width: Math.max(780, nodes.length * 92), height: 200 })
    : C.empty("Add a track in Manage to see the path.");
  return `
  ${C.viewHead("Curriculum · Path", "Topic progression for your active track.")}
  ${currTabsHtml(tabs)}
  ${curriculumHero()}
  <div class="card block-card">${map}</div>`;
}

function curriculumOverviewView(tabs) {
  const foc = Store.curriculumFocus();
  const tracks = Store.get().curriculum.tracks || [];
  const tiles = tracks.map((t) => {
    const rows = Store.trackStatus(t);
    const done = rows.filter((r) => r.status === "done").length;
    const total = rows.length;
    const pct = total ? (done / total) * 100 : 0;
    const cur = rows.find((r) => r.status === "current");
    return C.hubTile({
      id: t.id,
      title: `${t.icon || "◆"} ${t.name}`,
      sub: cur ? `Now: ${cur.topic.title}` : `${done}/${total} topics`,
      pct,
      meta: `${t.weeklyHours || 6}h/wk`,
      action: "openCurrTrack",
      icon: t.icon,
      mega: true,
    });
  }).join("");

  return `
  ${C.viewHead("Curriculum", "Tap a track to open progress.")}
  ${currTabsHtml(tabs)}
  ${curriculumHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Tracks", value: foc.tracks })}
    ${C.stat({ label: "Topics done", value: foc.done, unit: `/ ${foc.total}` })}
    ${C.stat({ label: "Progress", value: Math.round(foc.pct), unit: "%", accent: foc.pct >= 50 })}
  </div>
  <div class="hub-tile-grid section-hub-mega">${tiles || `<p class="note" style="grid-column:1/-1">No tracks — add manually or use AI in Manage.</p>`}</div>
  <div class="card block-card" style="margin-top:18px">
    <button class="btn ghost sm" data-action="setCurrTab" data-tab="manage">+ Add track / AI generator</button>
  </div>`;
}

function curriculumTrackCard(t) {
  const statusTag = { done: "good", current: "accent", upcoming: "" };
  const statusLabel = { done: "done", current: "current", upcoming: "upcoming" };
  const rows = Store.trackStatus(t);
  const totalH = Store.trackTotalHours(t);
  const doneH = rows.filter((r) => r.status === "done").reduce((a, r) => a + r.hours, 0);
  const weeks = t.weeklyHours ? (totalH / t.weeklyHours) : 0;

  const topicsHtml = rows.map((r, i) => {
    const tp = r.topic;
    const subDone = (tp.subtopics || []).filter((x) => x.done).length;
    const subs = (tp.subtopics || []).map((st) => `
      <div class="list-item" style="padding:7px 10px;background:var(--bg-2)">
        <span class="checkbox" data-action="toggleSub" data-track="${esc(t.id)}" data-topic="${esc(tp.id)}" data-id="${esc(st.id)}" style="width:18px;height:18px">${st.done ? "✓" : ""}</span>
        <div class="main"><div class="t" style="font-weight:500${st.done ? ";text-decoration:line-through;opacity:.6" : ""}">${esc(st.title)}</div></div>
        <input type="number" min="0" step="0.5" value="${st.hours}" data-action="editSubHours" data-track="${esc(t.id)}" data-topic="${esc(tp.id)}" data-id="${esc(st.id)}" style="width:64px;text-align:right" />
        <button class="icon-btn" data-action="delSub" data-track="${esc(t.id)}" data-topic="${esc(tp.id)}" data-id="${esc(st.id)}">✕</button>
      </div>`).join("");

    return `<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:10px">
        <div class="rm-step ${r.status}" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border-2);display:grid;place-items:center;font-size:11px">${r.status === "done" ? "✓" : i + 1}</div>
        <div class="main" style="flex:1">
          <div class="t">${esc(tp.title)} ${C.tag(statusLabel[r.status], statusTag[r.status])}
            <span class="check-meta">${r.hours}h · ${subDone}/${(tp.subtopics || []).length} subs</span></div>
          <div class="d">${esc(tp.detail || "")}</div>
        </div>
        <button class="icon-btn" data-action="toggleTopicDone" data-track="${esc(t.id)}" data-id="${esc(tp.id)}">${Store.topicDone(tp) ? "↺" : "✓"}</button>
      </div>
      <div class="list" style="margin-top:10px">${subs}</div>
      <div class="row" style="margin-top:8px">
        <input type="text" id="ns_${esc(tp.id)}" placeholder="Subtopic…" />
        <input type="number" id="nh_${esc(tp.id)}" class="shrink" style="width:70px" placeholder="hrs" />
        <button class="btn ghost sm shrink" data-action="addSub" data-track="${esc(t.id)}" data-topic="${esc(tp.id)}">+ Sub</button>
      </div>
    </div>`;
  }).join("");

  return `<div class="card block-card" style="margin-bottom:18px">
    <h2>${esc(t.icon)} ${esc(t.name)} <button class="icon-btn" data-action="delTrack" data-track="${esc(t.id)}">✕</button></h2>
    <div class="kpi-mini">${totalH}h · ≈${Math.round(weeks)}w · ${t.weeklyHours}h/wk</div>
    ${C.bar(totalH ? (doneH / totalH) * 100 : 0, "good")}
    ${topicsHtml || C.empty("No topics.")}
    <div class="divider"></div>
    <div class="row">
      <input type="text" id="tt_${esc(t.id)}" placeholder="New topic" />
      <input type="text" id="td_${esc(t.id)}" placeholder="Detail" />
      <button class="btn shrink" data-action="addTopic" data-track="${esc(t.id)}">Add</button>
    </div>
  </div>`;
}

function curriculumTracksView(tabs) {
  const tracks = Store.get().curriculum.tracks || [];
  return `
  ${C.viewHead("Curriculum · Tracks", "")}
  ${currTabsHtml(tabs)}
  ${curriculumHero()}
  ${tracks.map(curriculumTrackCard).join("") || C.empty("No tracks yet.")}`;
}

function curriculumManageView(tabs) {
  const draft = (typeof UI !== "undefined" && UI.aiTrackDraft) || null;
  const preview = (typeof UI !== "undefined" && UI.aiTrackPreview) || "";
  const applyBtn = draft ? `<button class="btn" data-action="applyAiTrack" style="margin-top:10px">Add generated track</button>` : "";
  return `
  ${C.viewHead("Curriculum · Manage", "")}
  ${currTabsHtml(tabs)}
  <div class="grid grid-2">
    <div class="card block-card">
      <h2>Add track manually</h2>
      <div class="row">
        <input type="text" id="newTrackName" placeholder="Machine Learning" />
        <input type="text" id="newTrackIcon" class="shrink" style="width:70px" placeholder="📘" />
        <button class="btn shrink" data-action="addTrack">Create</button>
      </div>
    </div>
    <div class="card block-card">
      <h2>Optional templates</h2>
      <p class="note">Curriculum starts empty. Load GATE templates only if you want a pre-built syllabus.</p>
      <button class="btn ghost sm" data-action="reseedCurriculum">Load GATE templates</button>
    </div>
  </div>
  <div class="card block-card" style="margin-top:18px">
    <h2>AI track generator <span class="sub">local Llama · same as Coach</span></h2>
    <p class="note">Describe what you want to study — Ollama builds a track with topics and hour estimates.</p>
    <label class="field"><span>Prompt</span>
      <textarea id="aiTrackPrompt" rows="3" placeholder="e.g. GATE Digital Logic + Computer Org, 5h/week, finish in 10 weeks with subtopics"></textarea></label>
    <div class="row">
      <button class="btn" data-action="aiGenerateTrack">Generate track</button>
      <button class="btn ghost sm" data-action="gotoView" data-view="coach">Coach settings</button>
    </div>
    <pre id="aiTrackReply" class="ai-track-reply" style="margin-top:12px;white-space:pre-wrap;font-size:13px;color:var(--muted)">${esc(preview)}</pre>
    ${applyBtn}
  </div>`;
}
