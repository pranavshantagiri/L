/* Custom sections — user-defined modules */
const SECTION_FIELD_TYPES = ["text", "number", "date", "note", "checkbox"];

Views.sections = function () {
  const ui = (typeof UI !== "undefined") ? UI : { sectionsTab: "overview" };
  const tab = ui.sectionsTab || "overview";
  const tabs = [["overview", "Overview"], ["all", "All"], ["add", "Create"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setSectionsTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "all") html = sectionsAllView(tabs);
  else if (tab === "add") html = sectionsAddView(tabs);
  else html = sectionsOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("sections", html) : html;
};

function sectionsTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function sectionsHero() {
  const st = Store.sectionsStatus();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Custom sections</span>
      <h2>${st.count ? st.count + " modules" : "Build your own"}</h2>
      <p class="d">${st.entries} total entries${st.recent ? " · latest " + esc(st.recent.name) : ""}</p>
    </div>
    <button class="btn ghost sm" data-action="setSectionsTab" data-tab="add">Create</button>
  </div>`;
}

function sectionCard(sec) {
  return `<div class="card block-card" style="margin-bottom:14px">
    <h2>${esc(sec.name)} <span class="sub">${(sec.fields || []).length} field${(sec.fields || []).length === 1 ? "" : "s"} · ${(sec.items || []).length} entries</span></h2>
    <div class="row">
      <button class="btn shrink" data-action="openSection" data-id="${sec.id}">Open</button>
      <button class="btn ghost shrink" data-action="delSection" data-id="${sec.id}">Delete</button>
    </div>
  </div>`;
}

function sectionsOverviewView(tabs) {
  const st = Store.sectionsStatus();
  const list = (Store.get().customSections || []).slice(-3).reverse();
  return `
  ${C.viewHead("Sections", "Custom modules with your own fields and layout.")}
  ${sectionsTabsHtml(tabs)}
  ${sectionsHero()}
  <div class="grid grid-2" style="margin-bottom:18px">
    ${C.stat({ label: "Sections", value: st.count })}
    ${C.stat({ label: "Entries", value: st.entries, accent: st.entries > 0 })}
  </div>
  ${list.length ? list.map(sectionCard).join("") : C.empty("No custom sections yet.")}`;
}

function sectionsAllView(tabs) {
  const list = Store.get().customSections || [];
  return `
  ${C.viewHead("Sections · All", "")}
  ${sectionsTabsHtml(tabs)}
  ${sectionsHero()}
  ${list.length ? list.map(sectionCard).join("") : C.empty("No custom sections yet.")}`;
}

function sectionsAddView(tabs) {
  return `
  ${C.viewHead("Sections · Create", "")}
  ${sectionsTabsHtml(tabs)}
  ${sectionsHero()}
  <div class="card block-card">
    <h2>New section</h2>
    <div class="row">
      <input type="text" id="secName" placeholder="Section name (e.g. Cold plunge log)" style="flex:1" />
      <select id="secLayout" class="shrink" style="width:150px">
        <option value="log">Daily log (dated entries)</option>
        <option value="list">Simple list</option>
      </select>
      <button class="btn shrink" data-action="addSection">Create</button>
    </div>
    <p class="note">After creating, open it to add custom fields and start logging.</p>
  </div>`;
}

Views.section = function () {
  const ui = (typeof UI !== "undefined") ? UI : {};
  const sec = Store.sectionById(ui.sectionId);
  if (!sec) return `${C.viewHead("Section")}${C.empty("Section not found. Go back to Sections.")}<button class="btn ghost" data-action="gotoSections">← All sections</button>`;
  const fields = sec.fields || [];
  const items = (sec.items || []).slice().reverse();

  const fieldInput = (f) => {
    const id = `si_${sec.id}_${f.key}`;
    if (f.type === "number") return `<input type="number" id="${id}" placeholder="${esc(f.label)}" />`;
    if (f.type === "date") return `<input type="date" id="${id}" title="${esc(f.label)}" />`;
    if (f.type === "note") return `<textarea id="${id}" placeholder="${esc(f.label)}"></textarea>`;
    if (f.type === "checkbox") return `<label class="inline-check"><input type="checkbox" id="${id}" /> ${esc(f.label)}</label>`;
    return `<input type="text" id="${id}" placeholder="${esc(f.label)}" />`;
  };

  const renderVal = (f, v) => {
    if (v == null || v === "") return "";
    if (f.type === "checkbox") return `${esc(f.label)}: ${v ? "yes" : "no"}`;
    return `<b>${esc(f.label)}:</b> ${esc(String(v))}`;
  };

  const itemsHtml = items.map((it) => {
    const parts = fields.map((f) => renderVal(f, (it.values || {})[f.key])).filter(Boolean).join(" · ");
    return `<div class="list-item">
      <div class="main">${sec.layout === "log" ? `<div class="t">${esc(prettyDate(it.date))}</div>` : ""}<div class="d">${parts || "—"}</div></div>
      <button class="icon-btn" data-action="delSectionItem" data-section="${sec.id}" data-id="${it.id}">✕</button>
    </div>`;
  }).join("");

  return `
  <button class="btn ghost sm" data-action="gotoSections" style="margin-bottom:14px">← All sections</button>
  ${C.viewHead(sec.name, sec.layout === "log" ? "Dated log entries." : "Your custom list.")}
  <div class="fit-hero block-card" style="margin-bottom:16px">
    <div class="fit-hero-main">
      <span class="eyebrow">Custom section</span>
      <h2>${(sec.items || []).length} entries</h2>
      <p class="d">${fields.length} fields · ${sec.layout} layout</p>
    </div>
  </div>
  ${fields.length ? `
  <div class="card block-card" style="margin-bottom:18px">
    <h2>Add entry</h2>
    <div class="row">${fields.map((f) => `<div style="flex:1;min-width:140px">${fieldInput(f)}</div>`).join("")}</div>
    <button class="btn" data-action="addSectionItem" data-id="${sec.id}" style="width:100%;margin-top:10px">Add entry</button>
  </div>` : `<div class="callout block-card" style="margin-bottom:18px">Add at least one field below to start logging.</div>`}
  <div class="card block-card" style="margin-bottom:18px">
    <h2>Fields</h2>
    ${fields.length ? `<div class="pill-row" style="margin-bottom:12px">${fields.map((f) => `<span class="pill">${esc(f.label)} · ${esc(f.type)} <button class="icon-btn" data-action="delSectionField" data-section="${sec.id}" data-id="${f.key}">✕</button></span>`).join("")}</div>` : ""}
    <div class="row">
      <input type="text" id="fldLabel_${sec.id}" placeholder="Field label" style="flex:1" />
      <select id="fldType_${sec.id}" class="shrink" style="width:130px">${SECTION_FIELD_TYPES.map((t) => `<option value="${t}">${t}</option>`).join("")}</select>
      <button class="btn ghost shrink" data-action="addSectionField" data-id="${sec.id}">+ Field</button>
    </div>
  </div>
  <div class="card block-card">
    <h2>Entries</h2>
    ${items.length ? `<div class="list">${itemsHtml}</div>` : C.empty("No entries yet.")}
  </div>`;
};
