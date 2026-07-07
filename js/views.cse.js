/* Coding — competitive stats, DSA practice, NeetCode plan (Arena merged here) */
Views.cse = function () {
  const ui = (typeof UI !== "undefined") ? UI : { cseTab: "dashboard" };
  const tab = ui.cseTab || "dashboard";
  const tabs = [["dashboard", "Dashboard"], ["plan", "Plan"], ["setup", "Setup"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setCseTab" data-tab="${k}">${l}</button>`).join("");

  let html = "";
  if (tab === "plan") html = csePlanView(tabs);
  else if (tab === "setup") html = cseSetupView(tabs);
  else html = cseDashboardView(tabs);

  return typeof Exp !== "undefined" ? Exp.wrap("cse", html) : html;
};

function cseTabsHtml(tabs) {
  return `<div class="cse-tabs pill-row">${tabs}</div>`;
}

function cfTierColor(rating) {
  if (rating == null) return "var(--faint)";
  if (rating < 1200) return "#9aa0a6";
  if (rating < 1400) return "#5cc88f";
  if (rating < 1600) return "#3bb6b6";
  if (rating < 1900) return "#6c8cff";
  if (rating < 2100) return "#b07cff";
  if (rating < 2400) return "#ff9f4d";
  return "#ff6b6b";
}

function csePlatformStat(label, handle, stat, opts = {}) {
  const solved = stat && stat.solved != null ? stat.solved : "—";
  const sub = handle ? `@${esc(handle)}` : "not set";
  const extra = opts.rating != null ? ` · ${opts.rating} rating` : "";
  return C.stat({ label, value: solved, unit: sub + extra, accent: !!(stat && stat.solved) });
}

function cseDashboardView(tabs) {
  const s = Store.get();
  const c = Store.coding();
  const st = Store.cseStatus();
  const stats = Store.dsaStats();
  const due = Store.dsaReSolveDue();
  const sess = s.activeDsaSession;
  const synced = c.lastSync ? `Synced ${timeAgo(c.lastSync)}` : "Not synced yet";
  const dsaTopic = Store.dsaTopicToday();

  const myCf = Store.cfStat(c.cfHandle);
  const myLc = Store.lcStat(c.lcUser);
  const myCc = Store.ccStat(c.ccHandle);
  const myHr = Store.hrStat(c.hrHandle);

  let hero = "";
  if (sess) {
    const prog = Store.dsaSessionProgress(sess);
    const probs = (sess.problemIds || []).map((pid) => {
      const p = (s.dsaLog || []).find((x) => x.id === pid);
      const done = (sess.done || []).includes(pid);
      return `<button type="button" class="check-row${done ? " done" : ""}" data-action="toggleDsaSessionProb" data-id="${esc(pid)}">
        <span class="checkbox">${done ? "✓" : ""}</span><span>${p ? esc(p.title) : esc(pid)}</span></button>`;
    }).join("");
    hero = `<div class="fit-hero block-card active-session cse-hero">
      <div class="fit-hero-main">
        <span class="eyebrow">Practice block active</span>
        <h2>${esc(sess.topic || "DSA block")}</h2>
        ${C.fitRing(prog.pct, `${prog.done}/${prog.total}`)}
        <div class="fit-elapsed cse-elapsed lg" data-started-at="${sess.startedAt || Date.now()}">00:00</div>
      </div>
      <div class="fit-hero-actions">
        <button class="btn" data-action="completeDsaSession">Finish block</button>
        <button class="btn ghost" data-action="cancelDsaSession">Cancel</button>
      </div>
      ${probs ? `<div class="cse-session-queue">${probs}</div>` : ""}
    </div>`;
  } else {
    const topic = Store.dsaTopicToday();
    hero = `<div class="fit-hero block-card cse-hero">
      <div class="fit-hero-main">
        <span class="eyebrow">Coding hub</span>
        <h2>${st.cfRating != null ? `<span style="color:${cfTierColor(st.cfRating)}">${st.cfRating}</span> CF` : "Platform scores & DSA"}</h2>
        <p class="d">${esc(synced)} · ${st.totalSolved} solved · rank #${st.leaderboardRank || "?"} of ${st.leaderboardSize}</p>
      </div>
      <div class="fit-hero-actions">
        <button class="btn" data-action="startDsaSession">Start 90 min block</button>
        <button class="btn ghost sm" data-action="refreshCoding" id="cfRefreshBtn">↻ Refresh</button>
        <button class="btn ghost sm" data-action="gotoView" data-view="practice">Log practice</button>
      </div>
    </div>`;
  }

  const dueHtml = due.length ? `<div class="card block-card" style="border-color:var(--warn)">
    <h2>Re-solve queue <span class="sub">${due.length} due</span></h2>
    ${due.slice(0, 6).map((d) => `<div class="list-item"><div class="main"><div class="t">${esc(d.title)}</div>
      <div class="d">${esc(d.topic || "")}</div></div>
      <button class="btn ghost sm" data-action="markDsaReSolved" data-id="${esc(d.id)}">Done</button></div>`).join("")}
  </div>` : "";

  const rows = Store.codingRows();
  const lbRows = rows.map((r, i) => {
    const place = i + 1;
    const medal = place <= 3 ? `<span class="lb-place lb-${place}">${place}</span>` : `<span class="lb-place">${place}</span>`;
    const ratingTxt = r.rating != null
      ? `<b style="color:${cfTierColor(r.rating)}">${r.rating}</b>`
      : `<span class="check-meta">—</span>`;
    return `<tr class="${r.me ? "lb-me" : ""}">
      <td class="lb-rank">${medal}</td>
      <td><div class="lb-name">${esc(r.name)}${r.me ? ' <span class="tag accent" style="padding:1px 7px">you</span>' : ""}</div>
        <div class="check-meta">${[r.cf, r.lc, r.cc, r.hr].filter(Boolean).map((h, idx) => {
          const labels = ["CF", "LC", "CC", "HR"];
          const vals = [r.cf, r.lc, r.cc, r.hr];
          return vals[idx] ? labels[idx] + ": " + esc(vals[idx]) : "";
        }).filter(Boolean).join(" · ") || "no handles"}</div></td>
      <td style="text-align:right">${ratingTxt}</td>
      <td style="text-align:right">${r.cf && r.cf.solved != null ? r.cf.solved : "—"}</td>
      <td style="text-align:right">${r.lc && r.lc.solved != null ? r.lc.solved : "—"}</td>
      <td style="text-align:right">${r.cc && r.cc.solved != null ? r.cc.solved : "—"}</td>
      <td style="text-align:right">${r.hr && r.hr.solved != null ? r.hr.solved : "—"}</td>
      <td style="text-align:right"><b>${r.totalSolved || 0}</b></td>
      ${r.me ? "<td></td>" : `<td style="text-align:right"><button class="icon-btn" data-action="delFriend" data-id="${r.id}">✕</button></td>`}
    </tr>`;
  }).join("");

  const nc = Store.neetcodeProgress();

  const hubTiles = [
    C.hubTile({ id: "lc", title: "LeetCode", sub: c.lcUser ? `@${c.lcUser}` : "Set handle", pct: myLc && myLc.solved ? Math.min(100, myLc.solved / 3) : 0, meta: myLc && myLc.solved != null ? `${myLc.solved} solved` : "—", action: "setCseTab", tab: "setup", mega: true }),
    C.hubTile({ id: "cf", title: "Codeforces", sub: c.cfHandle ? `@${c.cfHandle}` : "Set handle", pct: myCf && myCf.rating ? Math.min(100, (myCf.rating - 800) / 16) : 0, meta: myCf && myCf.rating != null ? `${myCf.rating} · ${myCf.solved || 0} solved` : "—", action: "setCseTab", tab: "setup", mega: true }),
    C.hubTile({ id: "cc", title: "CodeChef", sub: c.ccHandle ? `@${c.ccHandle}` : "Set handle", pct: myCc && myCc.solved ? Math.min(100, myCc.solved * 2) : 0, meta: myCc && myCc.solved != null ? `${myCc.solved} solved` : "—", action: "setCseTab", tab: "setup", mega: true }),
    C.hubTile({ id: "hr", title: "HackerRank", sub: c.hrHandle ? `@${c.hrHandle}` : "Set handle", pct: myHr && myHr.solved ? Math.min(100, myHr.solved * 3) : 0, meta: myHr && myHr.solved != null ? `${myHr.solved} solved` : "—", action: "setCseTab", tab: "setup", mega: true }),
    C.hubTile({ id: "plan", title: "NeetCode 150", sub: "DSA curriculum", pct: nc.total ? (nc.done / nc.total) * 100 : 0, meta: `${nc.done}/${nc.total} done`, action: "setCseTab", tab: "plan", mega: true }),
    C.hubTile({ id: "practice", title: "Practice log", sub: "Log problems & contests", pct: Math.min(100, stats.week * 15), meta: `${stats.week} this week`, action: "gotoView", view: "practice", mega: true }),
    C.hubTile({ id: "dsa", title: "DSA block", sub: sess ? (sess.topic || "Active") : dsaTopic, pct: sess ? Store.dsaSessionProgress(sess).pct : 0, meta: sess ? "Finish block" : "90 min session", action: sess ? "completeDsaSession" : "startDsaSession", mega: true, active: !!sess }),
  ].join("");

  return `
  ${C.viewHead("Coding", "Tap a platform block — scores, plan, practice.")}
  ${cseTabsHtml(tabs)}
  ${hero}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${hubTiles}</div>
  <div class="grid grid-4" style="margin-bottom:18px">
    ${csePlatformStat("LeetCode", c.lcUser, myLc)}
    ${csePlatformStat("Codeforces", c.cfHandle, myCf, { rating: myCf && myCf.rating })}
    ${csePlatformStat("CodeChef", c.ccHandle, myCc)}
    ${csePlatformStat("HackerRank", c.hrHandle, myHr)}
  </div>
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "DSA logged", value: stats.total, unit: "problems" })}
    ${C.stat({ label: "This week", value: stats.week })}
    ${C.stat({ label: "Contests (7d)", value: st.contestsWeek })}
    ${C.stat({ label: "NeetCode 150", value: nc.done, unit: `/ ${nc.total}`, accent: nc.done > 0 })}
  </div>
  ${dueHtml}
  <div class="card block-card">
    <h2>Friends leaderboard <span class="sub">CF rating · all platforms</span></h2>
    <div style="overflow-x:auto">
      <table class="lb">
        <thead><tr><th></th><th>Name</th><th style="text-align:right">CF rating</th>
          <th style="text-align:right">CF</th><th style="text-align:right">LC</th>
          <th style="text-align:right">CC</th><th style="text-align:right">HR</th>
          <th style="text-align:right">Total</th><th></th></tr></thead>
        <tbody>${lbRows}</tbody>
      </table>
    </div>
    <div class="divider"></div>
    <div class="row">
      <input type="text" id="frName" placeholder="Friend's name" />
      <input type="text" id="frCf" class="shrink" style="width:110px" placeholder="CF" />
      <input type="text" id="frLc" class="shrink" style="width:110px" placeholder="LC" />
      <input type="text" id="frCc" class="shrink" style="width:110px" placeholder="CC" />
      <input type="text" id="frHr" class="shrink" style="width:110px" placeholder="HR" />
      <button class="btn shrink" data-action="addFriend">Add friend</button>
    </div>
    <p class="note" style="margin-top:10px;margin-bottom:0">Log problems and contests in <button class="btn ghost sm" data-action="gotoView" data-view="practice">Practice Log</button> — one place for all practice types.</p>
  </div>`;
}

function csePlanView(tabs) {
  const nc = Store.neetcodeProgress();
  const tree = (typeof DATA !== "undefined" && DATA.neetcodeTree) || [];
  const cats = tree.map((cat) => {
    const probs = (cat.problems || []);
    const done = probs.filter((p) => nc.doneMap[p.slug]).length;
    const rows = probs.map((p) => {
      const on = !!nc.doneMap[p.slug];
      return `<button type="button" class="check-row neetcode-row${on ? " done" : ""}" data-action="toggleNeetcode" data-slug="${esc(p.slug)}">
        <span class="checkbox">${on ? "✓" : ""}</span>
        <span class="neetcode-title">${esc(p.title)}</span>
        ${C.tag(p.diff, p.diff === "Hard" ? "warn" : "")}
      </button>`;
    }).join("");
    return `<details class="neetcode-cat block-card" ${done < probs.length ? "open" : ""}>
      <summary><strong>${esc(cat.name)}</strong> <span class="sub">${done}/${probs.length}</span></summary>
      <div class="neetcode-list">${rows}</div>
    </details>`;
  }).join("");

  return `
  ${C.viewHead("Coding · Plan", "NeetCode 150 tree — tap to mark done.")}
  ${cseTabsHtml(tabs)}
  <div class="card block-card" style="margin-bottom:18px">
    <h2>NeetCode 150 progress</h2>
    <div class="progress-bar" style="margin:10px 0"><div class="progress-fill" style="width:${nc.pct}%"></div></div>
    <p class="note" style="margin:0">${nc.done} of ${nc.total} marked complete (${Math.round(nc.pct)}%)</p>
  </div>
  <div class="view-stack">${cats || C.empty("NeetCode tree not loaded.")}</div>
  <p class="note">When you solve a problem, log it in <button class="btn ghost sm" data-action="gotoView" data-view="practice">Practice Log</button> with kind <b>Coding problem</b>.</p>`;
}

function cseSetupView(tabs) {
  const langs = Store.ensureCodingLanguages();
  const weekPlan = Store.ensureDsaWeekPlan();
  const c = Store.coding();
  const myCf = Store.cfStat(c.cfHandle);
  const myLc = Store.lcStat(c.lcUser);
  const myCc = Store.ccStat(c.ccHandle);
  const myHr = Store.hrStat(c.hrHandle);
  const langRows = langs.map((l) => `<div class="list-item">
    <div class="main"><div class="t">${esc(l.name)}</div><div class="d">${esc(l.note || "")} · ${Store.skillMinutes("dsa", l.id)} min this week</div></div>
    <button class="icon-btn" data-action="delCodingLanguage" data-id="${esc(l.id)}" title="Remove">✕</button></div>`).join("");
  const weekRows = weekPlan.map((d) => `<div class="list-item">
    <label class="field" style="margin:0;width:70px"><span>Day</span>
      <select data-action="saveDsaWeekDay" data-id="${esc(d.id)}" class="dsa-week-day">
        ${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => `<option value="${day}" ${d.day === day ? "selected" : ""}>${day}</option>`).join("")}
      </select></label>
    <label class="field" style="margin:0;flex:1"><span>Topic</span>
      <input type="text" data-action="saveDsaWeekTopic" data-id="${esc(d.id)}" value="${esc(d.topic)}" /></label>
    <button class="icon-btn" data-action="delDsaWeekDay" data-id="${esc(d.id)}">✕</button></div>`).join("");

  return `
  ${C.viewHead("Coding · Setup", "Handles, languages, weekly template.")}
  ${cseTabsHtml(tabs)}
  <div class="view-stack">
  <div class="card block-card">
    <h2>Your handles</h2>
    <div class="grid grid-2">
      <label class="field"><span>Codeforces</span>
        <input type="text" id="cfHandle" value="${esc(c.cfHandle)}" data-action="setCfHandle" placeholder="handle" /></label>
      <label class="field"><span>LeetCode</span>
        <input type="text" id="lcUser" value="${esc(c.lcUser)}" data-action="setLcUser" placeholder="username" /></label>
      <label class="field"><span>CodeChef</span>
        <input type="text" id="ccHandle" value="${esc(c.ccHandle)}" data-action="setCcHandle" placeholder="username" /></label>
      <label class="field"><span>HackerRank</span>
        <input type="text" id="hrHandle" value="${esc(c.hrHandle)}" data-action="setHrHandle" placeholder="username" /></label>
    </div>
    <details style="margin-top:12px">
      <summary class="check-meta" style="cursor:pointer">Advanced: LeetCode data source</summary>
      <label class="field" style="margin:10px 0 0"><span>LeetCode proxy base URL</span>
        <input type="text" id="lcApi" value="${esc(c.lcApi)}" data-action="setLcApi" placeholder="https://alfa-leetcode-api.onrender.com" /></label>
    </details>
    <div class="divider"></div>
    <h2 style="margin-top:0">Manual stats (CodeChef &amp; HackerRank)</h2>
    <p class="note">No public API — enter solved counts yourself after checking your profile.</p>
    <div class="row">
      <label class="field" style="margin:0"><span>CC solved</span>
        <input type="number" id="ccSolvedManual" min="0" value="${myCc && myCc.solved != null ? myCc.solved : ""}" /></label>
      <label class="field" style="margin:0"><span>HR solved</span>
        <input type="number" id="hrSolvedManual" min="0" value="${myHr && myHr.solved != null ? myHr.solved : ""}" /></label>
      <button class="btn shrink" data-action="saveManualPlatformStats">Save counts</button>
      <button class="btn ghost shrink" data-action="refreshCoding">↻ Sync CF/LC</button>
    </div>
  </div>
  <div class="card block-card">
    <h2>Programming languages</h2>
    <p class="note">Add every language you study — time tracked per language.</p>
    <div class="list">${langRows || C.empty("No languages yet.")}</div>
    <div class="divider"></div>
    <div class="row">
      <input type="text" id="newLangName" placeholder="Language name" style="flex:1" />
      <input type="text" id="newLangNote" placeholder="Note (optional)" style="flex:2" />
      <button class="btn shrink" data-action="addCodingLanguage">Add</button>
    </div>
  </div>
  <div class="card block-card">
    <h2>Weekly template</h2>
    <p class="note">Fallback topic when no date-specific plan exists. Override on Academics → Plan.</p>
    <div class="list">${weekRows}</div>
    <button class="btn ghost sm" data-action="addDsaWeekDay" style="margin-top:10px">+ Add weekday row</button>
    <button class="btn ghost sm" data-action="gotoAcadPlan" style="margin-top:10px;margin-left:8px">Plan specific dates →</button>
  </div>
  </div>`;
}

/* Legacy route — Arena merged into Coding */
Views.arena = Views.cse;
