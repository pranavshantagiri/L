/* Canvas — infinite flowchart / mind-map board */
const CANVAS_COLORS = ["#3ecf8e", "#6c8cff", "#ff9f4d", "#b07cff", "#e88494", "#3bb6b6"];

Views.canvas = function () {
  const ui = (typeof UI !== "undefined") ? UI : { canvasTab: "board" };
  const tab = ui.canvasTab || "board";
  const tabs = [["overview", "Overview"], ["board", "Board"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setCanvasTab" data-tab="${k}">${l}</button>`).join("");

  const html = tab === "board" ? canvasBoardView(tabs) : canvasOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("canvas", html) : html;
};

function canvasTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function canvasHero() {
  const st = Store.canvasStatus();
  return `<div class="fit-hero block-card${st.hasContent ? "" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Idea canvas</span>
      <h2>${st.nodes ? st.nodes + " cards · " + st.edges + " links" : "Map your ideas"}</h2>
      <p class="d">Pan, zoom, connect — double-click to add cards</p>
    </div>
    <button class="btn ghost sm" data-action="setCanvasTab" data-tab="board">${st.hasContent ? "Open board" : "Start mapping"}</button>
  </div>`;
}

function canvasOverviewView(tabs) {
  const st = Store.canvasStatus();
  const c = Store.canvasObj();
  const preview = (c.nodes || []).slice(0, 6);
  return `
  ${C.viewHead("Canvas", "Pan, zoom, connect cards. Double-click to add.")}
  ${canvasTabsHtml(tabs)}
  ${canvasHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Cards", value: st.nodes })}
    ${C.stat({ label: "Connections", value: st.edges, accent: st.edges > 0 })}
    ${C.stat({ label: "Export", value: ".canvas", accent: st.hasContent })}
  </div>
  ${preview.length ? `<div class="card block-card"><h2>Recent cards</h2><div class="pill-row">${preview.map((n) => `<span class="pill">${esc(n.text || "Untitled")}</span>`).join("")}</div></div>` : C.empty("Empty canvas — open the board and double-click to add.")}`;
}

function canvasBoardView(tabs) {
  const hint = "Scroll to zoom · drag background or hold Space to pan · drag nodes · drag ports to connect · double-click to add · right-click to promote · Delete to remove";
  return `
  ${C.viewHead("Canvas · Board", "")}
  ${canvasTabsHtml(tabs)}
  ${canvasHero()}
  <div class="card canvas-toolbar block-card">
    <div class="row" style="align-items:center;flex-wrap:wrap;gap:8px">
      <button class="btn shrink" data-action="canvasAddNode">+ Card</button>
      <button class="btn ghost shrink" data-action="canvasZoomIn">Zoom in</button>
      <button class="btn ghost shrink" data-action="canvasZoomOut">Zoom out</button>
      <button class="btn ghost shrink" data-action="canvasFit">Fit all</button>
      <button class="btn ghost shrink" data-action="canvasResetView">Reset view</button>
      <span class="cal-hint">${hint}</span>
    </div>
  </div>
  <div class="cv-host" id="ideaCanvas"></div>`;
}
