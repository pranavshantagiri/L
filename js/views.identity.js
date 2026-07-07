/* Identity — vision, wheel of life, identity statements */
Views.identity = function () {
  const ui = (typeof UI !== "undefined") ? UI : { identityTab: "overview" };
  const tab = ui.identityTab || "overview";
  const tabs = [["overview", "Overview"], ["wheel", "Wheel"], ["statements", "Statements"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setIdentityTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "wheel") html = identityWheelView(tabs);
  else if (tab === "statements") html = identityStatementsView(tabs);
  else html = identityOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("identity", html) : html;
};

function identityTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function identityHero() {
  const st = Store.identityStatus();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Wheel of life</span>
      <h2>${st.avg.toFixed(1)} / 10 avg</h2>
      <p class="d">${st.count} identities · ${st.integrated} integrated${st.hasVision ? " · vision set" : ""}</p>
      ${C.fitRing(st.avg * 10, `${Math.round(st.avg * 10)}%`)}
    </div>
    <button class="btn ghost sm" data-action="setIdentityTab" data-tab="wheel">Rate areas</button>
  </div>`;
}

function identityOverviewView(tabs) {
  const sf = Store.self_();
  const data = Store.wheelData();
  const ids = (sf.identities || []).slice(0, 4);
  return `
  ${C.viewHead("Identity", "Vision, wheel of life, and identity statements.")}
  ${identityTabsHtml(tabs)}
  ${identityHero()}
  <div class="grid grid-2" style="margin-bottom:18px">
    <div class="card block-card"><h2>Vision</h2><textarea data-action="setVision" placeholder="Where you're headed">${esc(sf.vision)}</textarea></div>
    <div class="card block-card"><h2>Anti-vision</h2><textarea data-action="setAntiVision" placeholder="What you're avoiding">${esc(sf.antiVision)}</textarea></div>
  </div>
  <div class="card block-card"><h2>Wheel snapshot</h2><div class="wheel-radar-motion">${Charts.radar(data)}</div></div>
  ${ids.length ? `<div class="card"><h2>Identity statements</h2>${ids.map((it) => `<div class="check-row"><span class="check-label">${esc(it.text)}</span>${C.tag(it.status || "aspirational", it.status === "integrated" ? "good" : "")}</div>`).join("")}</div>` : ""}`;
}

function identityWheelView(tabs) {
  const data = Store.wheelData();
  const sliders = data.map((d) => `
    <div class="wheel-slider">
      <div class="kpi-mini" style="justify-content:space-between;margin-bottom:4px"><span>${esc(d.label)}</span><b>${d.value || 0}</b></div>
      <input type="range" min="0" max="10" value="${d.value || 0}" data-action="setWheel" data-key="${d.key}" />
    </div>`).join("");
  return `
  ${C.viewHead("Identity · Wheel", "")}
  ${identityTabsHtml(tabs)}
  ${identityHero()}
  <div class="grid grid-2">
    <div class="card block-card"><div class="wheel-radar-motion">${Charts.radar(data)}</div></div>
    <div class="card block-card"><h2>Rate each area</h2>${sliders}</div>
  </div>`;
}

function identityStatementsView(tabs) {
  const sf = Store.self_();
  const statusVariant = { aspirational: "", developing: "warn", integrated: "good" };
  const idRows = (sf.identities || []).map((it) => `
    <div class="check-row">
      <span class="check-label">${esc(it.text)}</span>
      <button class="tag ${statusVariant[it.status] || ""}" data-action="cycleIdentity" data-id="${it.id}" style="cursor:pointer;border:none">${esc(it.status || "aspirational")}</button>
      <button class="icon-btn" data-action="delIdentity" data-id="${it.id}">✕</button>
    </div>`).join("");
  return `
  ${C.viewHead("Identity · Statements", "")}
  ${identityTabsHtml(tabs)}
  ${identityHero()}
  <div class="card block-card">
    ${idRows || C.empty("No statements yet.")}
    <div class="divider"></div>
    <div class="row">
      <input type="text" id="idText" placeholder="I am someone who…" style="flex:1" />
      <button class="btn shrink" data-action="addIdentity">Add</button>
    </div>
  </div>`;
}
