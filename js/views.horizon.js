/* Horizon — milestones, countdowns, prep checklists */
function countdownChip(deadline, opts) {
  const o = opts || {};
  return `<span class="live-countdown${o.big ? " big" : ""}" data-deadline="${esc(deadline || "")}"${o.countup ? ' data-countup="1"' : ""}>…</span>`;
}

function milestoneStage(d, lead) {
  if (d == null) return "";
  if (d < 0) return "passed";
  if (d === 0) return "today";
  if (d <= 7) return "final week · daily nudges";
  if (d <= 30) return "weekly nudges";
  if (d <= (lead || 60)) return "heads-up window";
  return "scheduled";
}

Views.horizon = function () {
  const ui = (typeof UI !== "undefined") ? UI : { horizonTab: "overview" };
  const tab = ui.horizonTab || "overview";
  const tabs = [["overview", "Overview"], ["milestones", "All"], ["add", "Add"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setHorizonTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "add") html = horizonAddView(tabs);
  else if (tab === "milestones") html = horizonListView(tabs);
  else html = horizonOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("horizon", html) : html;
};

function horizonTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function horizonHero() {
  const st = Store.horizonStatus();
  const next = st.next;
  if (!next) {
    return `<div class="fit-hero block-card"><div class="fit-hero-main">
      <span class="eyebrow">Horizon</span><h2>No upcoming milestones</h2>
      <p class="d">Add deadlines you're counting down to</p></div>
      <button class="btn ghost sm" data-action="setHorizonTab" data-tab="add">Add</button></div>`;
  }
  const pct = Store.milestonePct(next);
  return `<div class="fit-hero block-card${st.daysUntil != null && st.daysUntil <= 7 ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Next milestone</span>
      <h2>${esc(next.title)}</h2>
      <p class="d">${countdownChip(next.date, { big: false })} · ${st.daysUntil != null ? st.daysUntil + "d left" : ""}</p>
      ${C.fitRing(pct, `${Math.round(pct)}% prep`)}
    </div>
    <button class="btn ghost sm" data-action="setHorizonTab" data-tab="milestones">All</button>
  </div>`;
}

function milestoneCard(m) {
  const d = Store.daysUntil(m.date);
  const stage = milestoneStage(d, m.lead);
  const pct = Store.milestonePct(m);
  const cl = m.checklist || [];
  const clHtml = cl.map((c) => `
    <div class="check-row${c.done ? " done" : ""}">
      <span class="checkbox" data-action="toggleMsItem" data-ms="${m.id}" data-id="${c.id}">${c.done ? "✓" : ""}</span>
      <span class="check-label">${esc(c.text)}</span>
      <button class="icon-btn" data-action="delMsItem" data-ms="${m.id}" data-id="${c.id}">✕</button>
    </div>`).join("");
  const stageClass = d != null && d < 0 ? "bad" : d != null && d <= 7 ? "warn" : "";
  return `<div class="card milestone-card block-card${d != null && d <= 7 && d >= 0 ? " hot" : ""}" style="margin-bottom:14px">
    <div class="ms-head">
      <div>
        <div class="ms-title">${esc(m.title)}</div>
        <div class="check-meta">${m.date ? prettyDate(m.date) : "no date"} ${stage ? `· <span class="tag ${stageClass}">${esc(stage)}</span>` : ""}</div>
      </div>
      <div class="ms-count">${countdownChip(m.date, { big: true })}</div>
    </div>
    ${m.note ? `<p class="note">${esc(m.note)}</p>` : ""}
    ${cl.length ? `${C.bar(pct, pct >= 100 ? "good" : "")}${clHtml}` : ""}
    <div class="row" style="margin-top:8px">
      <input type="text" id="msi_${m.id}" placeholder="Add prep step…" style="flex:1" />
      <button class="btn ghost sm shrink" data-action="addMsItem" data-ms="${m.id}">+ Step</button>
      <button class="btn ghost sm shrink" data-action="delMs" data-id="${m.id}">Delete</button>
    </div>
  </div>`;
}

function horizonOverviewView(tabs) {
  const st = Store.horizonStatus();
  const hot = Store.milestonesSorted().filter((m) => Store.milestoneActive(m)).slice(0, 3);
  const upcoming = (Store.upcomingMilestones ? Store.upcomingMilestones(90) : Store.milestonesSorted()).slice(0, 8);
  const timeline = typeof Exp !== "undefined" && upcoming.length
    ? `<div class="card block-card" style="margin-bottom:18px"><h2>Horizon track</h2>
        ${Exp.horizonTimeline(upcoming.map((m) => ({
          title: m.title,
          subtitle: m.date ? prettyDate(m.date) + (Store.daysUntil(m.date) != null ? ` · ${Store.daysUntil(m.date)}d` : "") : "",
          accent: Store.daysUntil(m.date) != null && Store.daysUntil(m.date) <= 7,
        })), { section: "horizon" })}
      </div>`
    : "";
  return `
  ${C.viewHead("Horizon", "Milestones with countdowns and prep checklists.")}
  ${horizonTabsHtml(tabs)}
  ${horizonHero()}
  ${timeline}
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Milestones", value: st.count })}
    ${C.stat({ label: "In nudge window", value: st.hot, accent: st.hot > 0 })}
    ${C.stat({ label: "Next 30 days", value: st.upcoming })}
  </div>
  ${hot.length ? hot.map(milestoneCard).join("") : C.empty("Nothing in the heads-up window yet.")}`;
}

function horizonListView(tabs) {
  const ms = Store.milestonesSorted();
  return `
  ${C.viewHead("Horizon · All", "")}
  ${horizonTabsHtml(tabs)}
  ${horizonHero()}
  ${ms.length ? ms.map(milestoneCard).join("") : C.empty("No milestones yet.")}`;
}

function horizonAddView(tabs) {
  const s = Store.get();
  const oppOptions = (s.opportunities || []).filter((o) => o.deadline).map((o) => `<option value="opp:${o.id}">${esc(o.title)} (${o.deadline})</option>`).join("");
  const examOptions = (s.exams || []).filter((e) => e.date).map((e) => `<option value="exam:${e.id}">${esc(e.name)} (${e.date})</option>`).join("");
  return `
  ${C.viewHead("Horizon · Add", "")}
  ${horizonTabsHtml(tabs)}
  <div class="card block-card">
    <div class="row">
      <label class="field" style="margin:0;flex:2"><span>Countdown to</span><input type="text" id="msTitle" placeholder="GSoC proposal deadline" /></label>
      <label class="field" style="margin:0"><span>Date</span><input type="date" id="msDate" /></label>
      <label class="field" style="margin:0"><span>Heads-up days</span><input type="number" id="msLead" value="60" min="1" /></label>
    </div>
    <label class="field"><span>Note</span><input type="text" id="msNote" placeholder="Why it matters" /></label>
    ${(oppOptions || examOptions) ? `<div class="row"><select id="msFrom" class="shrink" style="flex:1"><option value="">— promote opportunity / exam —</option>${oppOptions}${examOptions}</select><button class="btn ghost shrink" data-action="promoteMilestone">Promote</button></div>` : ""}
    <button class="btn" data-action="addMilestoneTop" style="width:100%;margin-top:10px">Add to horizon</button>
  </div>`;
}
