/* Vault — wiki-linked notes */
Views.vault = function () {
  const ui = (typeof UI !== "undefined") ? UI : { vaultTab: "overview" };
  const tab = ui.vaultTab || "overview";
  const tabs = [["overview", "Overview"], ["browse", "Browse"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setVaultTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "browse") html = vaultBrowseView(tabs);
  else if (tab === "add") html = vaultAddView(tabs);
  else html = vaultOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("vault", html) : html;
};

function vaultTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function vaultRenderBody(body) {
  return esc(body).replace(/\[\[([^\]]+)\]\]/g, (m, name) => `<span class="tag accent">🔗 ${esc(name)}</span>`);
}

function vaultNoteCard(n) {
  return `<div class="card block-card" style="margin-bottom:14px">
    <h2>${esc(n.title)} <span class="sub">${esc(prettyDate(n.date))} <button class="icon-btn" data-action="delNote" data-id="${n.id}">✕</button></span></h2>
    <div style="font-size:14px;line-height:1.7;white-space:pre-wrap">${vaultRenderBody(n.body || "")}</div>
  </div>`;
}

function vaultHero() {
  const st = Store.vaultStatus();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Knowledge vault</span>
      <h2>${st.count ? st.count + " notes" : "Capture insights"}</h2>
      <p class="d">${st.linked ? st.linked + " with [[links]]" : "Use [[concept]] to link notes"}${st.recent ? " · latest " + esc(st.recent.title) : ""}</p>
    </div>
    <button class="btn ghost sm" data-action="setVaultTab" data-tab="add">New note</button>
  </div>`;
}

function vaultOverviewView(tabs) {
  const st = Store.vaultStatus();
  const recent = (Store.get().notes || []).slice().reverse().slice(0, 3);
  return `
  ${C.viewHead("Vault", "Notes with [[wiki links]]. Searchable from the top bar.")}
  ${vaultTabsHtml(tabs)}
  ${vaultHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Notes", value: st.count })}
    ${C.stat({ label: "Linked", value: st.linked, accent: st.linked > 0 })}
    ${C.stat({ label: "Searchable", value: "⌘K", accent: true })}
  </div>
  ${recent.length ? recent.map(vaultNoteCard).join("") : C.empty("No notes yet — add your first insight.")}`;
}

function vaultBrowseView(tabs) {
  const notes = (Store.get().notes || []).slice().reverse();
  return `
  ${C.viewHead("Vault · Browse", "")}
  ${vaultTabsHtml(tabs)}
  ${vaultHero()}
  ${notes.length ? notes.map(vaultNoteCard).join("") : C.empty("No notes yet.")}`;
}

function vaultAddView(tabs) {
  return `
  ${C.viewHead("Vault · Add", "")}
  ${vaultTabsHtml(tabs)}
  ${vaultHero()}
  <div class="card block-card">
    <h2>New note</h2>
    <label class="field"><span>Title</span><input type="text" id="noteTitle" placeholder="e.g. Why prefix sums work" /></label>
    <label class="field"><span>Body — use [[concept]] to link</span><textarea id="noteBody" style="min-height:120px" placeholder="A prefix sum lets you answer range-sum queries in O(1)... related: [[sliding window]], [[binary search]]"></textarea></label>
    <button class="btn" data-action="addNote" style="width:100%">Save note</button>
  </div>`;
}
