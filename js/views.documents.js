/* Documents — local file vault with expiry tracking */
Views.documents = function () {
  const ui = (typeof UI !== "undefined") ? UI : { documentsTab: "overview" };
  const tab = ui.documentsTab || "overview";
  const tabs = [["overview", "Overview"], ["all", "All"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setDocumentsTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "all") html = documentsAllView(tabs);
  else if (tab === "add") html = documentsAddView(tabs);
  else html = documentsOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("documents", html) : html;
};

function documentsTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function documentsHero() {
  const st = Store.documentsStatus();
  const dueClass = st.expiring || st.expired ? " due-today" : "";
  return `<div class="fit-hero block-card${dueClass}">
    <div class="fit-hero-main">
      <span class="eyebrow">Document vault</span>
      <h2>${st.count ? st.count + " files · " + st.totalMb + " MB" : "Store scans & PDFs"}</h2>
      <p class="d">${st.expiring ? st.expiring + " expiring soon" : st.expired ? st.expired + " expired" : "Local backup · 2 MB per file"}</p>
    </div>
    <button class="btn ghost sm" data-action="setDocumentsTab" data-tab="add">Add file</button>
  </div>`;
}

function documentsRow(d) {
  const exp = d.expiry ? Store.daysUntil(d.expiry) : null;
  const expTag = exp != null && exp <= 30 ? C.tag(exp < 0 ? "expired" : exp + "d", exp < 0 ? "bad" : "warn") : "";
  return `<div class="list-item doc-row">
    <div class="main">
      <div class="t">${esc(d.title)} ${C.tag(d.category || "Other", "accent")} ${expTag}</div>
      <div class="d">${d.mime ? esc(d.mime) + " · " : ""}${d.size ? Math.round(d.size / 1024) + " KB · " : ""}${d.added ? prettyDate(dateStr(new Date(d.added))) : ""}</div>
      ${d.note ? `<div class="d">${esc(d.note)}</div>` : ""}
    </div>
    ${(d.data || d.blobId) ? `<button class="btn ghost sm" data-action="downloadDoc" data-id="${esc(d.id)}">Download</button>` : ""}
    <button class="icon-btn" data-action="delDoc" data-id="${d.id}">✕</button>
  </div>`;
}

function documentsOverviewView(tabs) {
  const st = Store.documentsStatus();
  const docs = (Store.get().documents || []).slice().sort((a, b) => (b.added || 0) - (a.added || 0)).slice(0, 6);
  const expiring = (Store.get().documents || []).filter((d) => d.expiry && Store.daysUntil(d.expiry) >= 0 && Store.daysUntil(d.expiry) <= 30);
  const recentGrid = typeof Exp !== "undefined"
    ? Exp.fileGrid(docs.map((d) => ({
        id: d.id,
        title: d.title,
        subtitle: [d.category, d.mime, d.size ? Math.round(d.size / 1024) + " KB" : ""].filter(Boolean).join(" · "),
        mime: d.mime,
        data: d.data,
        blobId: d.blobId,
      })), { section: "documents", empty: "No documents yet." })
    : "";
  return `
  ${C.viewHead("Documents", "Local file storage — PDF, images, text. 2 MB per file.")}
  ${documentsTabsHtml(tabs)}
  ${documentsHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Documents", value: st.count })}
    ${C.stat({ label: "Vault size", value: st.totalMb, unit: "MB" })}
    ${C.stat({ label: "Expiring", value: st.expiring, accent: st.expiring > 0 })}
  </div>
  ${expiring.length ? `<div class="card block-card" style="margin-bottom:16px"><h2>Renewal due</h2><div class="list">${expiring.map(documentsRow).join("")}</div></div>` : ""}
  <div class="card block-card"><h2>Recent</h2>${recentGrid || (docs.length ? `<div class="list">${docs.map(documentsRow).join("")}</div>` : C.empty("No documents yet."))}</div>`;
}

function documentsAllView(tabs) {
  const docs = (Store.get().documents || []).slice().sort((a, b) => (b.added || 0) - (a.added || 0));
  return `
  ${C.viewHead("Documents · All", "")}
  ${documentsTabsHtml(tabs)}
  ${documentsHero()}
  <div class="card block-card">${docs.length ? `<div class="list">${docs.map(documentsRow).join("")}</div>` : C.empty("No documents yet.")}</div>`;
}

function documentsAddView(tabs) {
  const cats = DATA.docCategories || ["Other"];
  return `
  ${C.viewHead("Documents · Add", "")}
  ${documentsTabsHtml(tabs)}
  ${documentsHero()}
  <div class="card block-card">
    <h2>Add document</h2>
    <p class="note">Files are stored locally in your backup. Lock this section in Settings on shared devices.</p>
    <div class="row">
      <input type="text" id="docTitle" placeholder="Title (e.g. Passport scan)" style="flex:1" />
      <select id="docCategory" class="shrink" style="width:140px">${cats.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
    </div>
    <div class="row" style="margin-top:8px">
      <input type="date" id="docExpiry" class="shrink" style="width:150px" title="Expiry / renewal" />
      <input type="text" id="docNote" placeholder="Note (optional)" style="flex:1" />
    </div>
    <div class="row" style="margin-top:8px">
      <input type="file" id="docFile" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/*,text/plain,text/markdown" />
      <button class="btn shrink" data-action="addDocument">Save to vault</button>
    </div>
  </div>`;
}
