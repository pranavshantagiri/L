/* Reviews — nested levels + guided wizard */
Views.reviews = function () {
  const ui = (typeof UI !== "undefined") ? UI : { reviewsTab: "overview", reviewLevel: "weekly" };
  const tab = ui.reviewsTab || "overview";
  const tabs = [["overview", "Overview"], ["wizard", "Wizard"], ["log", "Past reviews"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setReviewsTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "wizard") html = reviewsWizardView(tabs);
  else if (tab === "log") html = reviewsLogView(tabs);
  else html = reviewsOverviewView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("reviews", html) : html;
};

function reviewsTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function reviewLevelSeg() {
  const ui = (typeof UI !== "undefined") ? UI : { reviewLevel: "weekly" };
  const level = ui.reviewLevel || "weekly";
  const levels = ["daily", "weekly", "monthly", "quarterly", "yearly"];
  return `<div class="seg" style="margin-bottom:14px">${levels.map((l) =>
    `<button class="seg-btn${l === level ? " active" : ""}" data-action="setReviewLevel" data-level="${l}">${l}</button>`).join("")}</div>`;
}

function reviewsHero() {
  const st = Store.reviewStatus();
  const level = (typeof UI !== "undefined" && UI.reviewLevel) || "weekly";
  const m = Store.reviewMetrics(level);
  const dueList = st.dueLevels || [];
  let dueMsg = "Capture · Review · Plan";
  if (dueList.includes("yearly")) dueMsg = "Year review due — log it today";
  else if (dueList.includes("weekly")) dueMsg = st.isWeekend ? "Weekend review due" : "Weekly review pending";
  else if (dueList.includes("daily")) dueMsg = "Daily review due today";
  else if (st.doneThisWeek && level === "weekly") dueMsg = "Review logged this week";
  const obs = typeof Obsidian !== "undefined" ? Obsidian.workflowBtn("reviews", "Workflow") : "";
  return `<div class="fit-hero block-card${st.due ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">${esc(level)} review</span>
      <h2>${esc(dueMsg)}</h2>
      <p class="d">Execution ${m.execScore}% · ${m.focusMin} min focus · ${m.dsa} problems · ${m.workouts} workouts</p>
      ${C.fitRing(m.execScore, `${m.execScore}%`)}
    </div>
    <div class="fit-hero-actions">
      <button class="btn" data-action="setReviewsTab" data-tab="wizard">Start wizard</button>
      ${obs}
    </div>
  </div>`;
}

function reviewsOverviewView(tabs) {
  const ui = (typeof UI !== "undefined") ? UI : { reviewLevel: "weekly" };
  const level = ui.reviewLevel || "weekly";
  const m = Store.reviewMetrics(level);
  const isSunday = new Date().getDay() === 0;
  const opp = Store.opportunityAppliedThisWeek();
  const sundayBanner = (level === "weekly" && isSunday && !opp.ok)
    ? `<div class="card block-card" style="margin-bottom:18px;border-color:var(--warn)">
        <h2>Sunday · Opportunity hunt</h2>
        <p class="note">45 min block: apply, build, or participate.</p>
        <div class="pill-row">
          <button class="btn" data-action="markWeeklyApply">Mark applied this week</button>
          <button class="btn ghost" data-action="gotoView" data-view="opportunities">Open tracker</button>
        </div>
      </div>`
    : "";

  return `
  ${C.viewHead("Reviews", "Daily → weekly → monthly → quarterly → yearly.")}
  ${reviewsTabsHtml(tabs)}
  ${reviewLevelSeg()}
  ${reviewsHero()}
  ${sundayBanner}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Execution score", value: m.execScore + "<small>%</small>", accent: m.execScore >= 70 })}
    ${C.stat({ label: "Focus", value: m.focusMin, unit: "min" })}
    ${C.stat({ label: "Workouts", value: m.workouts })}
    ${C.stat({ label: "Problems", value: m.dsa })}
  </div>
  <div class="card block-card">
    <h2>Quick log <span class="sub">last ${m.days} day${m.days === 1 ? "" : "s"}</span></h2>
    <label class="field"><span>Capture</span><textarea id="rvCapture" placeholder="What happened…"></textarea></label>
    <label class="field"><span>Review</span><textarea id="rvReview" placeholder="What worked / didn't…"></textarea></label>
    <label class="field"><span>Plan</span><textarea id="rvPlan" placeholder="Changes next ${esc(level)}…"></textarea></label>
    <div class="row">
      <label class="field" style="margin:0"><span>Score (1-10)</span><input type="number" id="rvScore" min="1" max="10" value="${Math.max(1, Math.round(m.execScore / 10))}" /></label>
      <button class="btn shrink" data-action="saveLevelReview">Save ${esc(level)} review</button>
    </div>
  </div>`;
}

const REVIEW_WIZARD_STEPS = [
  { title: "Metrics", hint: "Auto-rolled stats for your review period" },
  { title: "Capture", hint: "Raw facts — what you did, what came up" },
  { title: "Reflect", hint: "Patterns, wins, misses, why" },
  { title: "Plan", hint: "Kill / Automate / Focus / Unblock / Experiment" },
  { title: "Score & save", hint: "Rate the period and commit" },
];

function reviewsWizardView(tabs) {
  const ui = (typeof UI !== "undefined") ? UI : { reviewLevel: "weekly", reviewWizardStep: 0 };
  const level = ui.reviewLevel || "weekly";
  const step = Math.min(Math.max(ui.reviewWizardStep || 0, 0), REVIEW_WIZARD_STEPS.length - 1);
  const m = Store.reviewMetrics(level);
  const pct = ((step + 1) / REVIEW_WIZARD_STEPS.length) * 100;
  const meta = REVIEW_WIZARD_STEPS[step];

  let body = "";
  if (step === 0) {
    body = `<div class="grid grid-4" style="margin-bottom:18px">
      ${C.stat({ label: "Execution", value: m.execScore, unit: "%", accent: m.execScore >= 70 })}
      ${C.stat({ label: "Focus", value: m.focusMin, unit: "min" })}
      ${C.stat({ label: "Workouts", value: m.workouts })}
      ${C.stat({ label: "DSA", value: m.dsa })}
    </div>
    <p class="note">${m.daysLogged} days logged in the last ${m.days} days · mood avg ${m.mood || "—"}</p>`;
  } else if (step === 1) {
    body = `<label class="field"><span>Capture — what happened?</span><textarea id="rvCapture" placeholder="The raw facts…" rows="6"></textarea></label>`;
  } else if (step === 2) {
    body = `<label class="field"><span>Review — what worked / what didn't?</span><textarea id="rvReview" placeholder="Patterns, wins, misses…" rows="6"></textarea></label>`;
  } else if (step === 3) {
    body = `<label class="field"><span>Plan — what changes next ${esc(level)}?</span><textarea id="rvPlan" placeholder="Concrete changes…" rows="6"></textarea></label>`;
  } else {
    body = `<label class="field"><span>Self score (1-10)</span><input type="number" id="rvScore" min="1" max="10" value="${Math.max(1, Math.round(m.execScore / 10))}" /></label>
      <p class="note">Saving will store capture, review, plan, score, and metrics snapshot.</p>`;
  }

  const stepDots = REVIEW_WIZARD_STEPS.map((s, i) =>
    `<span class="pill ${i === step ? "active" : i < step ? "" : ""}" style="opacity:${i <= step ? 1 : 0.45}">${i + 1}. ${esc(s.title)}</span>`).join("");

  return `
  ${C.viewHead("Reviews · Wizard", `${esc(level)} review`)}
  ${reviewsTabsHtml(tabs)}
  ${reviewLevelSeg()}
  <div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Step ${step + 1} of ${REVIEW_WIZARD_STEPS.length} · ${esc(meta.title)}</span>
      <h2>${esc(meta.title)}</h2>
      <p class="d">${esc(meta.hint)}</p>
      ${C.fitRing(pct, `${step + 1}/${REVIEW_WIZARD_STEPS.length}`)}
    </div>
  </div>
  <div class="pill-row" style="margin-bottom:16px;flex-wrap:wrap">${stepDots}</div>
  <div class="card block-card review-wizard-step">${body}
    <div class="pill-row" style="margin-top:16px">
      ${step > 0 ? `<button class="btn ghost" data-action="reviewWizardBack">Back</button>` : ""}
      ${step < REVIEW_WIZARD_STEPS.length - 1
        ? `<button class="btn" data-action="reviewWizardNext">Next</button>`
        : `<button class="btn" data-action="saveLevelReview">Save review</button>`}
      <button class="btn ghost sm" data-action="setReviewsTab" data-tab="overview">Exit wizard</button>
    </div>
  </div>`;
}

function reviewsLogView(tabs) {
  const ui = (typeof UI !== "undefined") ? UI : { reviewLevel: "weekly" };
  const level = ui.reviewLevel || "weekly";
  const past = Store.reviewsByLevel(level);
  const pastHtml = past.length ? past.map((r) => {
    const body = r.capture || r.review || r.plan
      ? `${r.capture ? `<div class="rv-sec"><b>Capture</b> ${esc(r.capture)}</div>` : ""}${r.review ? `<div class="rv-sec"><b>Review</b> ${esc(r.review)}</div>` : ""}${r.plan ? `<div class="rv-sec"><b>Plan</b> ${esc(r.plan)}</div>` : ""}`
      : `${r.wins ? `<div class="rv-sec"><b>Wins</b> ${esc(r.wins)}</div>` : ""}${r.fails ? `<div class="rv-sec"><b>Misses</b> ${esc(r.fails)}</div>` : ""}${r.changes ? `<div class="rv-sec"><b>Changes</b> ${esc(r.changes)}</div>` : ""}`;
    return `<div class="card block-card" style="margin-bottom:14px">
      <h2>${esc(prettyDate(r.date))} ${r.score ? C.tag(r.score + "/10", "accent") : ""}
        <span class="sub"><button class="icon-btn" data-action="delReview" data-id="${r.id}">✕</button></span></h2>
      ${body || C.empty("No notes.")}
    </div>`;
  }).join("") : C.empty("No " + level + " reviews yet.");

  return `
  ${C.viewHead("Reviews · Log", "")}
  ${reviewsTabsHtml(tabs)}
  ${reviewLevelSeg()}
  ${pastHtml}`;
}
