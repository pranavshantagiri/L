/* Unified practice log — one place to log everything */
Views.practice = function () {
  const ui = (typeof UI !== "undefined") ? UI : { practiceKind: "dsa_problem", practiceFilter: "all" };
  const kind = ui.practiceKind || "dsa_problem";
  const filter = ui.practiceFilter || "all";
  const kinds = (typeof DATA !== "undefined" && DATA.practiceKinds) || [];
  const kindMeta = Store.practiceKindMeta(kind);
  const weekStart = dateStr(new Date(Date.now() - 6 * 86400000));

  const kindTiles = kinds.map((k) => {
    const n = Store.practiceEntries({ kind: k.id, since: weekStart }).length;
    return C.hubTile({
      id: k.id,
      title: `${k.icon} ${k.label}`,
      sub: "Tap to log",
      pct: Math.min(100, n * 12),
      meta: `${n} entries · 7d`,
      action: "setPracticeKind",
      active: kind === k.id,
      mega: true,
    });
  }).join("");

  const filterPills = [["all", "All"], ...kinds.map((k) => [k.id, k.label])].map(([id, label]) =>
    `<button class="pill sm ${filter === id ? "active" : ""}" data-action="setPracticeFilter" data-filter="${esc(id)}">${esc(label)}</button>`
  ).join("");

  const form = practiceFormHtml(kind, kindMeta);
  const entries = Store.practiceEntries({ kind: filter === "all" ? null : filter, limit: 40 });
  const weekCount = Store.practiceEntries({ since: weekStart }).length;

  const feed = entries.length
    ? entries.map((e) => practiceEntryRow(e)).join("")
    : C.empty("Nothing logged yet — pick a type above and add your first entry.");

  return typeof Exp !== "undefined" ? Exp.wrap("practice", `
  ${C.viewHead("Practice Log", "Tap a block to log — one place for everything.")}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${kindTiles}</div>
  <div class="grid grid-2" style="margin-bottom:18px">
    <div class="card block-card">${form}</div>
    <div class="card block-card">
      <h2>This week <span class="sub">${weekCount} entries</span></h2>
      <p class="note">Filter the feed below or switch kind to log something different. DSA problems still sync to re-solve queue stats.</p>
      <div class="grid grid-3" style="margin-top:12px">
        ${kinds.slice(0, 6).map((k) => {
          const n = Store.practiceEntries({ kind: k.id, since: weekStart }).length;
          return C.stat({ label: k.label, value: n, unit: "7d" });
        }).join("")}
      </div>
    </div>
  </div>
  <div class="card block-card">
    <h2>Recent <span class="sub">newest first</span></h2>
    <div class="pill-row" style="margin-bottom:12px">${filterPills}</div>
    <div class="practice-feed">${feed}</div>
  </div>`) : `
  ${C.viewHead("Practice Log", "Tap a block to log — one place for everything.")}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${kindTiles}</div>
  <div class="grid grid-2" style="margin-bottom:18px">
    <div class="card block-card">${form}</div>
    <div class="card block-card">
      <h2>This week <span class="sub">${weekCount} entries</span></h2>
      <p class="note">Filter the feed below or switch kind to log something different.</p>
    </div>
  </div>
  <div class="card block-card">
    <h2>Recent</h2>
    <div class="pill-row" style="margin-bottom:12px">${filterPills}</div>
    <div class="practice-feed">${feed}</div>
  </div>`;
};

function practiceFormHtml(kind, meta) {
  const fields = (meta && meta.fields) || ["note"];
  let extra = "";
  if (fields.includes("platform")) {
    extra += `<label class="field"><span>Platform</span>
      <select id="prPlatform"><option>LeetCode</option><option>Codeforces</option><option>CodeChef</option><option>HackerRank</option><option>Other</option></select></label>`;
  }
  if (fields.includes("difficulty")) {
    extra += `<label class="field"><span>Difficulty</span>
      <select id="prDiff"><option>Easy</option><option selected>Medium</option><option>Hard</option></select></label>`;
  }
  if (fields.includes("topic")) {
    const topics = [...new Set(Store.ensureDsaWeekPlan().map((d) => d.topic).filter(Boolean))];
    extra += `<label class="field"><span>Topic</span>
      <input type="text" id="prTopic" list="prTopicList" placeholder="Arrays, DP, …" />
      <datalist id="prTopicList">${topics.map((t) => `<option value="${esc(t)}">`).join("")}</datalist></label>`;
  }
  if (fields.includes("solo")) {
    extra += `<label class="field"><span>Solved solo?</span>
      <select id="prSolo"><option value="yes">Yes</option><option value="no">With help</option></select></label>`;
  }
  if (fields.includes("solved")) {
    extra += `<label class="field"><span>Problems solved</span><input type="number" id="prSolved" min="0" placeholder="3" /></label>`;
  }
  if (fields.includes("minutes")) {
    extra += `<label class="field"><span>Minutes</span><input type="number" id="prMinutes" min="1" placeholder="45" /></label>`;
  }
  if (fields.includes("subject")) {
    extra += `<label class="field"><span>Subject</span><input type="text" id="prSubject" placeholder="OS, DBMS, …" /></label>`;
  }
  if (fields.includes("routine")) {
    extra += `<label class="field"><span>Routine</span><input type="text" id="prRoutine" placeholder="Push day, cardio, …" /></label>`;
  }
  if (fields.includes("song")) {
    extra += `<label class="field"><span>Piece / focus</span><input type="text" id="prSong" placeholder="Scale, song name" /></label>`;
  }
  if (fields.includes("round")) {
    extra += `<label class="field"><span>Round</span><select id="prRound"><option>1</option><option>2</option><option>3</option></select></label>`;
  }
  if (fields.includes("pushups") || fields.includes("pullups") || fields.includes("plank") || fields.includes("weight")) {
    extra += `<div class="row">
      <label class="field" style="margin:0"><span>Pushups</span><input type="number" id="prPushups" min="0" /></label>
      <label class="field" style="margin:0"><span>Pull-ups</span><input type="number" id="prPullups" min="0" /></label>
      <label class="field" style="margin:0"><span>Plank (s)</span><input type="number" id="prPlank" min="0" /></label>
      <label class="field" style="margin:0"><span>Weight (kg)</span><input type="number" id="prWeight" min="0" step="0.5" /></label>
    </div>`;
  }

  const titlePh = kind === "contest" ? "Codeforces Round 998" : kind === "dsa_problem" ? "Two Sum" : "What did you practice?";
  return `
    <h2>Log · ${meta.icon || "✦"} ${esc(meta.label || kind)}</h2>
    <label class="field"><span>Title</span><input type="text" id="prTitle" placeholder="${esc(titlePh)}" /></label>
    ${extra}
    <label class="field"><span>Notes</span><textarea id="prNote" rows="3" placeholder="Patterns missed, tricks, how it felt…"></textarea></label>
    <button class="btn" data-action="logPractice" data-kind="${esc(kind)}" style="width:100%">Log entry</button>`;
}

function practiceEntryRow(e) {
  const meta = Store.practiceKindMeta(e.kind);
  const m = e.meta || {};
  const bits = [];
  if (m.platform) bits.push(m.platform);
  if (m.difficulty) bits.push(m.difficulty);
  if (m.topic) bits.push(m.topic);
  if (m.solved != null) bits.push(m.solved + " solved");
  if (m.minutes) bits.push(m.minutes + " min");
  if (m.subject) bits.push(m.subject);
  const desc = bits.length ? bits.join(" · ") : (e.note || "").slice(0, 80);
  return `<div class="list-item practice-entry">
    <div class="main">
      <div class="t">${meta.icon} ${esc(e.title)} <span class="tag">${esc(meta.label)}</span></div>
      <div class="d">${prettyDate(e.date)}${desc ? " · " + esc(desc) : ""}</div>
    </div>
    <button class="icon-btn" data-action="delPracticeEntry" data-id="${esc(e.id)}">✕</button>
  </div>`;
}
