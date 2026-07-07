/* Journal — daily entry, mood, prompts, trends */
Views.journal = function () {
  const ui = (typeof UI !== "undefined") ? UI : { journalTab: "today" };
  const tab = ui.journalTab || "today";
  const tabs = [["today", "Today"], ["history", "History"], ["trends", "Trends"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setJournalTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "history") html = journalHistoryView(tabs);
  else if (tab === "trends") html = journalTrendsView(tabs);
  else html = journalTodayView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("journal", html) : html;
};

function journalTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function journalHero() {
  const st = Store.journalStatus();
  return `<div class="fit-hero block-card${st.dueToday ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Journal</span>
      <h2>${st.streak ? st.streak + " day streak" : "Start your streak"}</h2>
      <p class="d">${st.entries} entries · avg mood ${st.avgMood || "—"}/5 (14d)${st.todayDone ? " · logged today" : ""}</p>
      ${st.avgMood ? C.fitRing(st.avgMood * 20, `${st.avgMood}/5`) : ""}
    </div>
    ${st.dueToday ? `<button class="btn ghost sm" data-action="setJournalTab" data-tab="today">Write now</button>` : ""}
  </div>`;
}

function journalTodayView(tabs) {
  const log = Store.dayLog();
  const moodLabels = typeof MOOD_LABELS !== "undefined" ? MOOD_LABELS : ["—", "1", "2", "3", "4", "5"];
  const prompt = DATA.journalPrompts[Math.abs(hashStr(todayStr())) % DATA.journalPrompts.length];
  return `
  ${C.viewHead("Journal", "Daily entry, mood, prompts, and trends.")}
  ${journalTabsHtml(tabs)}
  ${journalHero()}
  <div class="journal-mood-wash">
  <div class="card block-card">
    <h2>Today — ${esc(prettyDate(todayStr()))}</h2>
    <p class="note" style="margin-top:0"><b>Prompt:</b> ${esc(prompt)}</p>
    <div class="pill-row" style="margin-bottom:12px">
      ${[1, 2, 3, 4, 5].map((m) => `<button class="pill ${log.mood === m ? "active" : ""}" data-action="setMood" data-m="${m}">${moodLabels[m]}</button>`).join("")}
    </div>
    <textarea data-action="saveJournal" placeholder="Write today's reflection…">${esc(log.journal || "")}</textarea>
  </div>
  </div>`;
}

function journalHistoryView(tabs) {
  const s = Store.get();
  const moodLabels = typeof MOOD_LABELS !== "undefined" ? MOOD_LABELS : ["—", "1", "2", "3", "4", "5"];
  const entries = Object.entries(s.dailyLog).filter(([, l]) => l.journal || l.mood).sort((a, b) => b[0].localeCompare(a[0]));
  return `
  ${C.viewHead("Journal · History", "")}
  ${journalTabsHtml(tabs)}
  ${journalHero()}
  <div class="card block-card">${entries.length ? `<div class="list">${entries.map(([d, l]) => `<div class="list-item">
    <div style="font-size:18px;font-weight:600">${moodLabels[l.mood || 0]}</div>
    <div class="main"><div class="t">${esc(prettyDate(d))}</div><div class="d">${esc(l.journal || "(mood only)")}</div></div>
  </div>`).join("")}</div>` : C.empty("No entries yet.")}</div>`;
}

function journalTrendsView(tabs) {
  const s = Store.get();
  const moodSeries = Object.keys(s.dailyLog).sort().slice(-30).map((d) => s.dailyLog[d].mood || 0).filter((m) => m > 0);
  const avg = moodSeries.length ? (moodSeries.reduce((a, b) => a + b, 0) / moodSeries.length).toFixed(1) : "—";
  return `
  ${C.viewHead("Journal · Trends", "")}
  ${journalTabsHtml(tabs)}
  ${journalHero()}
  <div class="card block-card">
    <h2>Mood trend <span class="sub">last 30 days</span></h2>
    ${Charts.line(moodSeries, { color: "var(--accent-2)" })}
    <p class="note">Average: ${avg} / 5</p>
  </div>`;
}
