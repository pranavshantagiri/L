/* Resources — links / images / videos / notes attached to tasks, topics, goals */
function resourceTargets() {
  const s = Store.get();
  const groups = [];
  const tasks = (s.customTasks || []).filter((t) => !t.done).map((t) => ({ v: "task:" + t.id, label: t.text }));
  if (tasks.length) groups.push(["Tasks", tasks]);
  const topics = [];
  (s.curriculum.tracks || []).forEach((tr) => tr.topics.forEach((tp) => topics.push({ v: "topic:" + tp.id, label: `${tr.name}: ${tp.title}` })));
  if (topics.length) groups.push(["Curriculum topics", topics]);
  const goals = (s.goals || []).map((g) => ({ v: "goal:" + g.id, label: g.title }));
  if (goals.length) groups.push(["Goals", goals]);
  const opps = (s.opportunities || []).map((o) => ({ v: "opp:" + o.id, label: o.title }));
  if (opps.length) groups.push(["Opportunities", opps]);
  return groups;
}

function resourceTargetLabel(linkType, linkId) {
  const s = Store.get();
  if (linkType === "task") { const t = (s.customTasks || []).find((x) => x.id === linkId); return t ? "Task: " + t.text : null; }
  if (linkType === "topic") {
    for (const tr of (s.curriculum.tracks || [])) { const tp = tr.topics.find((x) => x.id === linkId); if (tp) return tr.name + ": " + tp.title; }
    return null;
  }
  if (linkType === "goal") { const g = (s.goals || []).find((x) => x.id === linkId); return g ? "Goal: " + g.title : null; }
  if (linkType === "opp") { const o = (s.opportunities || []).find((x) => x.id === linkId); return o ? "Opportunity: " + o.title : null; }
  return null;
}

function youtubeEmbed(url) {
  try {
    const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : null;
  } catch (e) { return null; }
}

Views.resources = function () {
  const ui = (typeof UI !== "undefined") ? UI : { resourcesTab: "overview" };
  const tab = ui.resourcesTab || "overview";
  const tabs = [["overview", "Overview"], ["browse", "Browse"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setResourcesTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "browse") html = resourcesBrowseView(tabs);
  else if (tab === "add") html = resourcesAddView(tabs);
  else html = resourcesOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("resources", html) : html;
};

function resourcesTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function resourcesHero() {
  const st = Store.resourcesStatus();
  return `<div class="fit-hero block-card${st.loose >= 3 ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Resources</span>
      <h2>${st.count ? st.count + " saved" : "Collect links & files"}</h2>
      <p class="d">${st.attached} attached · ${st.loose} unfiled</p>
    </div>
    <button class="btn ghost sm" data-action="setResourcesTab" data-tab="add">Add</button>
  </div>`;
}

function resourceCard(r) {
  const typeIcon = { link: "🔗", image: "🖼", video: "🎬", note: "📝" };
  let media = "";
  if (r.type === "image" && r.url) {
    media = `<img src="${esc(r.url)}" alt="${esc(r.title)}" style="max-width:100%;border-radius:10px;margin-top:8px;display:block" />`;
  } else if (r.type === "video" && r.url) {
    const emb = youtubeEmbed(r.url);
    const safe = safeUrl(r.url);
    media = emb
      ? `<div style="position:relative;padding-top:56%;margin-top:8px"><iframe src="${esc(emb)}" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:10px" allowfullscreen loading="lazy"></iframe></div>`
      : safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener" style="color:var(--accent)">▶ Open video</a>` : "";
  } else if (r.type === "link" && r.url) {
    const safe = safeUrl(r.url);
    media = safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener" style="color:var(--accent);word-break:break-all">${esc(r.url)}</a>` : `<span class="check-meta" style="word-break:break-all">${esc(r.url)}</span>`;
  }
  const attached = resourceTargetLabel(r.linkType, r.linkId);
  return `<div class="card block-card" style="margin-bottom:14px">
    <h2>${typeIcon[r.type] || "•"} ${esc(r.title)} <span class="sub">${C.tag(r.type, "accent")} <button class="icon-btn" data-action="delResource" data-id="${r.id}">✕</button></span></h2>
    ${attached ? `<div class="check-meta" style="margin-bottom:4px">↳ ${esc(attached)}</div>` : ""}
    ${r.note ? `<div style="font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(r.note)}</div>` : ""}
    ${media}
  </div>`;
}

function resourcesTargetOptions() {
  const targets = resourceTargets();
  return `<option value="">— attach to (optional) —</option>` +
    targets.map(([label, opts]) => `<optgroup label="${esc(label)}">${opts.map((o) => `<option value="${o.v}">${esc(o.label)}</option>`).join("")}</optgroup>`).join("");
}

function resourcesOverviewView(tabs) {
  const st = Store.resourcesStatus();
  const list = Store.get().resources || [];
  const attached = list.filter((r) => r.linkType && r.linkId).slice(-3).reverse();
  const loose = list.filter((r) => !r.linkType || !r.linkId).slice(-3).reverse();
  const typeIcon = { link: "🔗", image: "🖼", video: "🎬", note: "📝" };
  const recentTray = typeof Exp !== "undefined"
    ? Exp.cardTray(list.slice().reverse().slice(0, 6).map((r) => ({
        id: r.id,
        title: r.title,
        subtitle: r.type || "resource",
        icon: typeIcon[r.type] || "•",
      })), { section: "resources", openAction: "openTrayCard", kind: "resource", empty: "No resources yet." })
    : "";
  return `
  ${C.viewHead("Resources", "Links and files attached to tasks, topics, or goals.")}
  ${resourcesTabsHtml(tabs)}
  ${resourcesHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Total", value: st.count })}
    ${C.stat({ label: "Attached", value: st.attached, accent: st.attached > 0 })}
    ${C.stat({ label: "Unfiled", value: st.loose, accent: st.loose >= 3 })}
  </div>
  ${recentTray ? `<div class="card block-card" style="margin-bottom:18px"><h2>Recent resources</h2>${recentTray}</div>` : ""}
  ${attached.length ? `<div class="section-title">Attached</div>${attached.map(resourceCard).join("")}` : ""}
  ${loose.length ? `<div class="section-title">Unfiled</div>${loose.map(resourceCard).join("")}` : C.empty("No resources yet.")}`;
}

function resourcesBrowseView(tabs) {
  const list = (Store.get().resources || []).slice().reverse();
  const attached = list.filter((r) => r.linkType && r.linkId);
  const loose = list.filter((r) => !r.linkType || !r.linkId);
  return `
  ${C.viewHead("Resources · Browse", "")}
  ${resourcesTabsHtml(tabs)}
  ${resourcesHero()}
  ${attached.length ? `<div class="section-title">Attached (${attached.length})</div>${attached.map(resourceCard).join("")}` : ""}
  ${loose.length ? `<div class="section-title">Unfiled (${loose.length})</div>${loose.map(resourceCard).join("")}` : ""}
  ${list.length ? "" : C.empty("No resources yet.")}`;
}

function resourcesAddView(tabs) {
  return `
  ${C.viewHead("Resources · Add", "")}
  ${resourcesTabsHtml(tabs)}
  ${resourcesHero()}
  <div class="card block-card">
    <h2>Add a resource</h2>
    <div class="row">
      <label class="field" style="margin:0;flex:2"><span>Title</span><input type="text" id="resTitle" placeholder="Strang lecture 1 / cheat sheet" /></label>
      <label class="field" style="margin:0"><span>Type</span>
        <select id="resType"><option value="link">Link</option><option value="image">Image</option><option value="video">Video</option><option value="note">Note</option></select></label>
    </div>
    <div class="row">
      <label class="field" style="margin:0;flex:2"><span>URL</span><input type="url" id="resUrl" placeholder="https://..." /></label>
      <label class="field" style="margin:0"><span>or upload</span><input type="file" id="resFile" accept="image/*" /></label>
    </div>
    <label class="field"><span>Note</span><textarea id="resNote" placeholder="Why this matters"></textarea></label>
    <div class="row">
      <select id="resTarget" style="flex:1">${resourcesTargetOptions()}</select>
      <button class="btn shrink" data-action="addResource">Save</button>
    </div>
  </div>`;
}
