/* History — heatmap, day detail, export */
Views.history = function () {
  const ui = (typeof UI !== "undefined") ? UI : { historyTab: "overview" };
  const tab = ui.historyTab || "overview";
  const tabs = [["overview", "Overview"], ["browse", "Browse"], ["highlights", "Cool spots"], ["export", "Export"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setHistoryTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "browse") html = historyBrowseView(tabs);
  else if (tab === "highlights") html = historyHighlightsView(tabs);
  else if (tab === "export") html = historyExportView(tabs);
  else html = historyOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("history", html) : html;
};

function historyTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function historyHero() {
  const st = Store.historyStatus();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">History</span>
      <h2>${st.streak} day streak</h2>
      <p class="d">${st.logged} days logged · ${st.consistency14}% avg checks (14d)</p>
      ${C.fitRing(st.consistency14, `${st.consistency14}%`)}
    </div>
    <button class="btn ghost sm" data-action="setHistoryTab" data-tab="browse">Browse</button>
  </div>`;
}

function historyHeatmapHtml() {
  const s = Store.get();
  const totalChecks = Store.checklist().length || 1;
  const days = [];
  const d = new Date(todayStr());
  for (let i = 83; i >= 0; i--) {
    const dd = new Date(d); dd.setDate(d.getDate() - i);
    days.push(dateStr(dd));
  }
  const selected = s._historyDate || todayStr();
  const cells = days.map((date) => {
    const log = s.dailyLog[date];
    const cnt = log ? Object.values(log.checks).filter(Boolean).length : 0;
    const pct = cnt / totalChecks;
    const bg = cnt === 0 ? "var(--panel-2)" : pct < 0.4 ? "rgba(255,206,92,.35)" : pct < 0.8 ? "rgba(58,210,159,.5)" : "var(--good)";
    const isSel = date === selected;
    return `<div title="${date}: ${cnt}/${totalChecks}" data-action="openHistoryDay" data-date="${date}"
      style="width:16px;height:16px;border-radius:4px;background:${bg};cursor:pointer;${isSel ? "outline:2px solid var(--accent);outline-offset:1px" : ""}"></div>`;
  });
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks.map((w) => `<div style="display:flex;flex-direction:column;gap:4px">${w.join("")}</div>`).join("");
}

function historyDayDetail(selected) {
  const s = Store.get();
  const log = s.dailyLog[selected];
  const checks = Store.checklist();
  if (!log) return C.empty("No data logged for this day.");
  const doneChecks = checks.filter((c) => log.checks[c.id]);
  return `
    <div class="grid grid-3" style="margin-bottom:14px">
      ${C.stat({ label: "Checks", value: `${doneChecks.length}<small>/${checks.length}</small>` })}
      ${C.stat({ label: "Protein", value: log.proteinG || 0, unit: "g" })}
      ${C.stat({ label: "Steps", value: (log.steps || 0).toLocaleString() })}
    </div>
    <div class="pill-row">${doneChecks.length ? doneChecks.map((c) => `<span class="tag good">${esc(c.label)}</span>`).join("") : C.empty("None")}</div>
    ${log.journal ? `<div class="callout" style="margin-top:12px">${esc(log.journal)}</div>` : ""}
    ${historyCoolSpotSnippet(selected)}`;
}

function historyCoolSpotSnippet(date) {
  const spot = Store.coolSpotByDate(date);
  if (!spot || (!spot.text && !spot.blobId && !spot.data)) return "";
  const hasPhoto = spot.blobId || spot.data;
  return `<div class="callout cool-spot-callout" style="margin-top:12px">
    <span class="eyebrow">Coolest thing</span>
    ${spot.text ? `<p>${esc(spot.text)}</p>` : ""}
    ${hasPhoto ? `<button type="button" class="btn ghost sm cool-spot-thumb"${spot.blobId ? ` data-blob-id="${esc(spot.blobId)}"` : ""} data-action="viewCoolSpot" data-id="${esc(spot.id)}">View photo</button>` : ""}
  </div>`;
}

function historyHighlightsView(tabs) {
  const spots = Store.coolSpotsSorted();
  const cards = spots.length
    ? `<div class="cool-spot-gallery">${spots.map((s) => {
        const hasPhoto = s.blobId || s.data;
        const inlineSrc = s.data && !s.blobId ? `data:${s.mime || "image/jpeg"};base64,${s.data}` : "";
        const thumb = hasPhoto
          ? `<button type="button" class="cool-spot-gallery-thumb cool-spot-thumb"${s.blobId ? ` data-blob-id="${esc(s.blobId)}"` : ""} data-action="viewCoolSpot" data-id="${esc(s.id)}" title="View photo">
              ${inlineSrc ? `<img src="${inlineSrc}" alt="" loading="lazy" />` : `<span class="fit-photo-placeholder">…</span>`}
             </button>`
          : `<div class="cool-spot-gallery-thumb cool-spot-no-photo"><span>✦</span></div>`;
        return `<article class="cool-spot-gallery-item">
          <div class="cool-spot-gallery-date">${esc(prettyDate(s.date))}</div>
          ${thumb}
          <p class="cool-spot-gallery-text">${esc(s.text || (hasPhoto ? "Photo only" : ""))}</p>
          <button class="btn ghost xs" data-action="delCoolSpot" data-id="${esc(s.id)}">Delete</button>
        </article>`;
      }).join("")}</div>`
    : C.empty("Nothing saved yet — log today's coolest thing on the Today tab.");
  return `
  ${C.viewHead("History · Cool spots", "Revisit the best things you've noticed each day.")}
  ${historyTabsHtml(tabs)}
  <div class="card block-card">
    <div class="cool-spot-head">
      <div>
        <h2>Daily highlights</h2>
        <span class="sub">${spots.length} saved · one per day</span>
      </div>
      <button class="btn ghost sm" data-action="gotoView" data-view="today">Log today</button>
    </div>
    ${cards}
  </div>`;
}

function historyOverviewView(tabs) {
  const st = Store.historyStatus();
  const selected = Store.get()._historyDate || todayStr();
  return `
  ${C.viewHead("History", "Past daily logs — browse by date.")}
  ${historyTabsHtml(tabs)}
  ${historyHero()}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Days logged", value: st.logged })}
    ${C.stat({ label: "Streak", value: st.streak, unit: "d", accent: true })}
    ${C.stat({ label: "14d consistency", value: st.consistency14, unit: "%" })}
  </div>
  <div class="card block-card">
    <h2>${esc(prettyDate(selected))}</h2>
    ${historyDayDetail(selected)}
  </div>`;
}

function historyLoggedRiverItems() {
  const s = Store.get();
  const totalChecks = Store.checklist().length || 1;
  return Object.keys(s.dailyLog || {})
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 14)
    .reverse()
    .map((date) => {
      const log = s.dailyLog[date];
      const cnt = log ? Object.values(log.checks || {}).filter(Boolean).length : 0;
      return {
        id: date,
        date,
        dateLabel: prettyDate(date),
        title: `${cnt}/${totalChecks} checks`,
        subtitle: log && log.journal ? "journal logged" : log && log.proteinG ? `${log.proteinG}g protein` : "",
        accent: date === (s._historyDate || todayStr()),
      };
    });
}

function historyBrowseView(tabs) {
  const selected = Store.get()._historyDate || todayStr();
  const river = typeof Exp !== "undefined"
    ? Exp.timelineRiver(historyLoggedRiverItems(), { section: "history", openAction: "openHistoryDay", empty: "No logged days yet." })
    : "";
  return `
  ${C.viewHead("History · Browse", "")}
  ${historyTabsHtml(tabs)}
  ${historyHero()}
  ${river ? `<div class="card block-card" style="margin-bottom:16px"><h2>Recent days</h2>${river}</div>` : ""}
  <div class="card block-card">
    <h2>Consistency <span class="sub">12 weeks · tap a day</span></h2>
    <div style="display:flex;gap:4px;overflow-x:auto;padding-bottom:4px">${historyHeatmapHtml()}</div>
  </div>
  <div class="card"><h2>${esc(prettyDate(selected))}</h2>${historyDayDetail(selected)}</div>`;
}

function historyExportView(tabs) {
  return `
  ${C.viewHead("History · Export", "")}
  ${historyTabsHtml(tabs)}
  ${historyHero()}
  <div class="card block-card">
    <h2>Obsidian / Markdown</h2>
    <p class="note">Export ideas, tasks, curriculum, and recent daily logs as Markdown for your vault.</p>
    <div class="pill-row" style="margin-top:12px">
      <button class="btn" data-action="exportObsidian">Download .md</button>
      <button class="btn ghost" data-action="exportData">Download .json</button>
    </div>
  </div>`;
}
