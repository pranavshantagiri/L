/* People — lightweight CRM */
Views.people = function () {
  const ui = (typeof UI !== "undefined") ? UI : { peopleTab: "overview" };
  const tab = ui.peopleTab || "overview";
  const tabs = [["overview", "Overview"], ["all", "All"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setPeopleTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "all") html = peopleAllView(tabs);
  else if (tab === "add") html = peopleAddView(tabs);
  else html = peopleOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("people", html) : html;
};

function peopleTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function peopleHero() {
  const st = Store.peopleStatus();
  return `<div class="fit-hero block-card${st.stale ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">People</span>
      <h2>${st.count ? st.count + " contacts" : "Track relationships"}</h2>
      <p class="d">${st.stale ? st.stale + " need a check-in" : "Birthdays, last contacted, gift ideas"}</p>
    </div>
    <button class="btn ghost sm" data-action="setPeopleTab" data-tab="add">Add person</button>
  </div>`;
}

function peopleRow(p) {
  const days = p.lastContact ? Math.floor((Date.now() - new Date(p.lastContact + "T00:00:00")) / 86400000) : null;
  const nudge = days != null && days > 30 ? C.tag("reach out", "warn") : "";
  return `<div class="list-item">
    <span class="people-avatar-stack"><span class="people-avatar">${esc((p.name || "?").trim().charAt(0).toUpperCase())}</span></span>
    <div class="main"><div class="t">${esc(p.name)} ${nudge}</div>
    <div class="d">${p.email ? esc(p.email) + " · " : ""}${p.birthday ? "bday " + prettyDate(p.birthday) + " · " : ""}${p.lastContact ? "last " + prettyDate(p.lastContact) : "never logged"}</div>
    ${p.note ? `<div class="d">${esc(p.note)}</div>` : ""}
    ${(p.giftIdeas || []).length ? `<div class="pill-row">${p.giftIdeas.map((g) => C.tag(g, "accent")).join("")}</div>` : ""}</div>
    <button class="btn ghost sm" data-action="touchPerson" data-id="${p.id}">Contacted</button>
    <button class="icon-btn" data-action="delPerson" data-id="${p.id}">✕</button>
  </div>`;
}

function peopleOverviewView(tabs) {
  const st = Store.peopleStatus();
  const stale = (Store.get().people || []).filter((p) => {
    if (!p.lastContact) return true;
    return Math.floor((Date.now() - new Date(p.lastContact + "T00:00:00")) / 86400000) > 30;
  }).slice(0, 5);
  return `
  ${C.viewHead("People", "Lightweight CRM — birthdays, last contacted, gift ideas.")}
  ${peopleTabsHtml(tabs)}
  ${peopleHero()}
  <div class="grid grid-2" style="margin-bottom:18px">
    ${C.stat({ label: "Contacts", value: st.count })}
    ${C.stat({ label: "Need reach-out", value: st.stale, accent: st.stale > 0 })}
  </div>
  ${stale.length ? `<div class="card block-card"><h2>Reach out</h2><div class="list">${stale.map(peopleRow).join("")}</div></div>` : C.empty("All contacts recently touched.")}`;
}

function peopleAllView(tabs) {
  const list = Store.get().people || [];
  return `
  ${C.viewHead("People · All", "")}
  ${peopleTabsHtml(tabs)}
  ${peopleHero()}
  <div class="card block-card">${list.length ? `<div class="list">${list.map(peopleRow).join("")}</div>` : C.empty("No contacts yet.")}</div>`;
}

function peopleAddView(tabs) {
  return `
  ${C.viewHead("People · Add", "")}
  ${peopleTabsHtml(tabs)}
  ${peopleHero()}
  <div class="card block-card">
    <div class="row">
      <input type="text" id="personName" placeholder="Name" />
      <input type="email" id="personEmail" placeholder="Email" style="flex:1" />
      <input type="date" id="personBday" class="shrink" style="width:150px" />
      <button class="btn shrink" data-action="addPerson">Add</button>
    </div>
  </div>`;
}
