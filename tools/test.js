/* L — headless smoke + feature test harness.
   Run:  node tools/test.js
   Concatenates the browser modules into one VM context (shared lexical scope,
   like <script> tags) with minimal DOM/browser stubs, then:
     Phase A: render every view on an EMPTY state (catch null/undefined crashes)
     Phase B: seed a realistic dataset
     Phase C: render every view again WITH data (catch data-driven crashes)
     Phase D: assert correctness of derived calculations, search and views */
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FILES = [
  "js/utils.js", "js/data.js", "js/data-neetcode.js", "js/storage.js", "js/store.js", "js/blob-store.js", "js/presets.js",
  "js/reminder-bridge.js", "js/components.js", "js/sounds.js", "js/experience.js", "js/gl-backdrop.js", "js/charts.js",
  "js/views.js",   "js/views.goals.js", "js/views.inbox.js", "js/views.curriculum.js", "js/views.ideas.js",
  "js/views.calendar.js", "js/views.reviews.js", "js/views.focus.js",
  "js/views.matrix.js", "js/views.horizon.js", "js/views.identity.js", "js/views.reminders.js",
  "js/views.trackers.js", "js/views.history.js", "js/views.coach.js",
  "js/views.journal.js", "js/views.vault.js", "js/views.analytics.js", "js/views.documents.js",
  "js/views.kanban.js", "js/views.people.js", "js/views.pipeline.js",
  "js/views.nutrition.js", "js/views.sections.js", "js/views.canvas.js",
  "js/views.more.js", "js/views.academics.js",
  "js/views.finance.js",   "js/views.fitness.js", "js/views.flute.js", "js/views.cse.js", "js/views.practice.js",
  "js/views.project.js", "js/views.opportunities.js", "js/views.phases.js", "js/views.resources.js", "js/views.life.js",
  "js/views.pages.js", "js/canvas.js",
  "js/ics.js", "js/sync.js",
];

let src = "";
for (const f of FILES) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) continue;
  src += `\n/* ===== ${f} ===== */\n` + fs.readFileSync(p, "utf8") + "\n;\n";
}

// ---- minimal browser stubs ----
const mem = {};
const localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
};
const noop = () => {};
const fakeEl = () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop, appendChild: noop, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, textContent: "", innerHTML: "", checked: false, value: "" });
const ctx = {
  localStorage, console,
  document: { querySelector: () => null, querySelectorAll: () => [], getElementById: () => fakeEl(), createElement: fakeEl, addEventListener: noop, body: fakeEl() },
  navigator: {}, location: { protocol: "file:" },
  addEventListener: noop,
  Blob: function () {}, FileReader: function () {},
  setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, JSON,
};
ctx.window = ctx;
vm.createContext(ctx);

const tests = `
(async function () {
  await Store.ready;
  const report = { totalViews: 0, emptyRendered: 0, emptyErrors: [], dataRendered: 0, dataErrors: [], asserts: [] };
  globalThis.UI = { calMode: "week", calMonth: null, calWeek: null, finTab: "overview", fitTab: "overview", fluteTab: "overview", cseTab: "dashboard", practiceKind: "dsa_problem", practiceFilter: "all", projTab: "home", projDetailId: null, oppTab: "pipeline", acadTab: "overview", journalTab: "today", goalsTab: "overview", inboxTab: "inbox", inboxTriageIdx: 0, currTab: "overview", ideasTab: "backlog", reviewsTab: "overview", reviewWizardStep: 0, focusTab: "overview", matrixTab: "overview", horizonTab: "overview", identityTab: "overview", remindersTab: "today", trackersTab: "overview", historyTab: "overview", coachTab: "chat", vaultTab: "overview", analyticsTab: "overview", documentsTab: "overview", kanbanTab: "overview", peopleTab: "overview", pipelineTab: "overview", nutriTab: "overview", resourcesTab: "overview", sectionsTab: "overview", canvasTab: "overview", reviewLevel: "weekly", sectionId: null, detailSheet: null, planFocusDate: null };

  const viewNames = () => Object.keys(Views).filter((k) => typeof Views[k] === "function");
  function renderAll() {
    let n = 0; const errs = [];
    viewNames().forEach((v) => {
      try { const h = Views[v](); if (typeof h === "string" && h.length) n++; else errs.push(v + ": non-string/empty"); }
      catch (e) { errs.push(v + ": " + e.message); }
    });
    return { n, errs, total: viewNames().length };
  }

  // ---------- Phase A: empty ----------
  Store.reset();
  let a = renderAll();
  report.totalViews = a.total; report.emptyRendered = a.n; report.emptyErrors = a.errs;

  // ---------- Phase B: seed realistic data ----------
  const today = todayStr();
  const future = dateStr(new Date(Date.now() + 40 * 86400000));
  Store.update((s) => {
    s.customTasks.push({ id: "t1", text: "DP problems", cat: "coding", done: false, created: today, urgent: true, important: true, energy: "charging", money: "high" });
    s.customTasks.push({ id: "t3", text: "Old done task", cat: "general", done: true, created: today });
    s.customTasks.push({ id: "t2", text: "Walk", cat: "general", done: false, created: today });
    s.dsaLog.push({ id: "d1", date: today, title: "Two Sum", topic: "arrays", difficulty: "easy", platform: "LeetCode", solvedAlone: true, errorNote: "" });
    s.goals.push({ id: "g1", title: "Crack GATE", problem: "weak DSA", solution: "100 problems", priority: 9, created: today, milestones: [{ id: "m1", text: "DM", done: true }, { id: "m2", text: "OS", done: false }] });
    s.reminders.push({ id: "r1", text: "CF round", kind: "daily", time: "20:00" });
    s.inbox.push({ id: "i1", text: "random thought", date: today });
    s.followUps.push({ id: "f1", text: "internship offer letter", who: "Acme", due: today, done: false });
    s.milestones.push({ id: "ms1", title: "GSoC proposal", date: future, lead: 60, checklist: [{ id: "c1", text: "draft", done: true }, { id: "c2", text: "submit", done: false }] });
    s.opportunities.push({ id: "o1", title: "Smart India Hackathon", type: "Hackathon", status: "Spotted", deadline: future, link: "", note: "" });
    s.focusSessions.push({ id: "fs1", date: today, minutes: 50, task: "DSA", distractions: 1 });
  });
  Store.update(() => { const n = Store.nutri(); n.meals.push({ id: "ml1", date: today, slot: "lunch", name: "Paneer bowl", protein: 30, kcal: 500, note: "" }); n.meals.push({ id: "ml2", date: today, slot: "snack", name: "Whey", protein: 20, kcal: 120, note: "" }); n.water[today] = 1500; });
  Store.update(() => { const a2 = Store.acad(); a2.subjects.push({ id: "s1", name: "Operating Systems", code: "CS301", credits: 4, instructor: "Prof", units: [{ id: "u1", title: "Processes", done: true }, { id: "u2", title: "Memory", done: false }], attended: 1, total: 2, marks: [{ id: "k1", label: "Mid", score: 18, max: 20 }] }); a2.classes.push({ id: "cl1", subjectId: "s1", weekday: 1, start: "09:00", end: "10:00", room: "101" }); a2.assignments.push({ id: "as1", subjectId: "s1", title: "Lab 1", due: today, done: false }); });
  Store.update(() => { const c = Store.coding(); c.cfHandle = "me"; c.lcUser = "melc"; c.friends.push({ id: "fr1", name: "Alice", cf: "alice", lc: "alicelc" }); c.stats["cf:me"] = { rating: 1600, rank: "expert", maxRating: 1700, solved: 300, ts: Date.now() }; c.stats["cf:alice"] = { rating: 1900, rank: "candidate master", maxRating: 2000, solved: 500, ts: Date.now() }; c.stats["lc:melc"] = { solved: 200, easy: 100, medium: 80, hard: 20, ts: Date.now() }; });
  Store.update((s) => { s.finance.accounts.push({ id: "a1", name: "Bank", type: "bank", opening: 1000 }); s.finance.txns.push({ id: "x1", date: today, type: "income", amount: 500, accountId: "a1" }); s.finance.txns.push({ id: "x2", date: today, type: "expense", amount: 200, accountId: "a1", category: "Food" }); s.finance.ious.push({ id: "iou1", person: "Bob", amount: 500, kind: "lent", date: today, settled: false }); s.finance.ious.push({ id: "iou2", person: "Carol", amount: 200, kind: "borrowed", date: today, settled: true }); });
  Store.update(() => { const sf = Store.self_(); sf.vision = "ship weekly"; sf.identities.push({ id: "id1", text: "I am a builder", status: "developing" }); sf.wheel.career = 8; sf.wheel.health = 6; sf.wheel.money = 4; sf.wheel.mind = 6; });
  Store.update((s) => { s.customSections.push({ id: "cs1", name: "Meditation Log", icon: "", layout: "log", fields: [{ key: "f1", label: "Minutes", type: "number" }], items: [{ id: "it1", date: today, values: { f1: "15" } }] }); });
  Store.update(() => { const c = Store.canvasObj(); c.nodes.push({ id: "n1", x: 10, y: 10, text: "Hackathon idea", color: "#3ecf8e" }); c.nodes.push({ id: "n2", x: 200, y: 120, text: "Backend", color: "#6c8cff" }); c.edges.push({ id: "e1", from: "n1", to: "n2" }); });
  Store.update(() => { const l = Store.dayLog(); ["nophone_am", "meditate", "journal", "steps", "dsa"].forEach((k) => { l.checks[k] = true; }); l.mood = 4; l.steps = 9000; });
  globalThis.UI.sectionId = "cs1";

  // ---------- Phase C: render with data ----------
  let b = renderAll();
  report.dataRendered = b.n; report.dataErrors = b.errs;

  // ---------- Phase D: correctness assertions ----------
  const A = [];
  const ck = (cond, msg) => A.push([!!cond, msg]);

  // finance math
  ck(Store.accountBalance("a1") === 1300, "accountBalance = opening+income-expense (1300)");
  ck(Store.netWorth() === 1300, "netWorth = 1300");
  ck(Store.monthSpend(today.slice(0, 7)) === 200, "monthSpend = 200");
  ck(Store.monthIncome(today.slice(0, 7)) === 500, "monthIncome = 500");
  // finance IOUs
  const iou = Store.iouTotals();
  ck(iou.theyOwe === 500 && iou.iOwe === 0 && iou.count === 1, "iouTotals: open lent 500, settled borrowed excluded");
  globalThis.UI.finTab = "ious";
  ck(Views.finance().indexOf("Bob") !== -1, "Finance IOUs tab renders");
  globalThis.UI.finTab = "overview";
  // nutrition math
  ck(Store.proteinToday() === 50, "proteinToday = 50 (30+20)");
  ck(Store.kcalToday() === 620, "kcalToday = 620 (500+120)");
  ck(Store.waterToday() === 1500, "waterToday = 1500");
  // milestones / countdown
  const du = Store.daysUntil(future);
  ck(du >= 39 && du <= 41, "daysUntil(future) ~ 40 (got " + du + ")");
  ck(Store.milestonePct(Store.get().milestones[0]) === 50, "milestonePct = 50 (1/2 steps)");
  ck(Store.upcomingMilestones().length >= 1, "upcomingMilestones >= 1");
  // wheel
  ck(Math.abs(Store.wheelAverage() - 6) < 0.001, "wheelAverage = 6 ((8+6+4+6)/4)");
  ck(Store.wheelData().length === DATA.lifeDomains.length, "wheelData covers all domains");
  // coding leaderboard ordering (Alice 1900 > me 1600)
  const rows = Store.codingRows();
  ck(rows[0].name === "Alice" && rows[0].rating === 1900, "leaderboard sorts by CF rating desc");
  ck(rows.some((r) => r.me), "leaderboard includes you");
  // academics
  ck(Store.syllabusPct(Store.subjectById("s1")) === 50, "syllabusPct = 50 (1/2 units)");
  ck(Store.attendancePct(Store.subjectById("s1")) === 50, "attendancePct = 50 (1/2)");
  // reviews
  const rm = Store.reviewMetrics("weekly");
  ck(rm.execScore >= 0 && rm.execScore <= 100, "execScore within 0..100 (" + rm.execScore + ")");
  ck(rm.focusMin === 50, "review focusMin = 50");
  // xp / streak
  ck(Store.xp() > 0, "xp > 0 after activity");
  ck(Store.streak() >= 1, "streak >= 1 with 5 checks today");
  // reminders
  ck(Store.remindersDueOn().some((r) => r.id === "r1"), "daily reminder due today");
  // search across modules
  const has = (q, pred) => Store.search(q).some(pred);
  ck(has("Paneer", (r) => r.type === "Meal"), "search finds meal");
  ck(has("internship", (r) => r.view === "inbox"), "search finds follow-up");
  ck(has("GSoC", (r) => r.view === "horizon"), "search finds milestone");
  ck(has("Meditation", (r) => String(r.view).indexOf("section:") === 0), "search finds custom section");
  ck(has("Crack GATE", (r) => r.type === "Goal"), "search finds goal");
  ck(has("Operating", (r) => r.view === "academics"), "search finds subject");
  // key view contents with data
  ck(Views.today().indexOf("internship") !== -1 || Views.today().indexOf("Waiting") !== -1, "Today surfaces inbox/waiting block");
  ck(Views.horizon().indexOf("GSoC proposal") !== -1, "Horizon shows milestone");
  ck(Views.nutrition().indexOf("Paneer bowl") !== -1, "Nutrition shows meal");
  ck(Views.matrix().indexOf("DP problems") !== -1, "Matrix shows tagged task");
  ck(Views.identity().indexOf("I am a builder") !== -1, "Identity shows statement");
  ck(Views.inbox().indexOf("random thought") !== -1, "Inbox shows capture");
  ck(Views.canvas().indexOf("Hackathon idea") !== -1 || Views.canvas().indexOf("cv-host") !== -1, "Canvas view renders");
  ck(Views.pages().indexOf("Kanban board") !== -1, "Pages hub shows templates");
  Store.update((s) => { s.pages.push({ id: "pg1", title: "Test board", template: "kanban", created: today, data: { columns: [{ id: "todo", label: "To do", cards: [{ id: "c1", text: "Ship it", priority: 2 }] }] } }); });
  globalThis.UI.pageId = "pg1";
  ck(Views.page().indexOf("Ship it") !== -1, "Page kanban renders cards");
  globalThis.UI.pageId = null;
  ck(Views.section().indexOf("Meditation Log") !== -1, "Custom section renders");
  ck(Views.fitness().indexOf("fit-week") !== -1 || Views.fitness().indexOf("fit-hero") !== -1, "Fitness block UI renders");
  ck(Views.fitness().indexOf("Weekly progress photo") !== -1, "Fitness weekly photo panel renders");
  ck(Views.project().indexOf("hub-tile") !== -1 || Views.project().indexOf("Project hub") !== -1 || Views.project().indexOf("Tap a project") !== -1, "Project home mega tiles render");
  ck(typeof Store.projectsOverview === "function", "projectsOverview helper");
  ck(typeof Store.projectSessionsFor === "function", "projectSessionsFor helper");
  globalThis.UI.currTab = "manage";
  ck(Views.curriculum().indexOf("AI track generator") !== -1, "Curriculum AI track UI renders");
  globalThis.UI.currTab = "overview";
  ck(Views.curriculum().indexOf("hub-tile") !== -1, "Curriculum hub tiles render");
  ck(Views.opportunities().indexOf("Pipeline") !== -1, "Opportunities pipeline renders");
  ck(Views.nutrition().indexOf("fit-ring") !== -1, "Nutrition protein ring hero");
  ck(Views.academics().indexOf("fit-hero") !== -1, "Academics hero renders");
  ck(Views.journal().indexOf("streak") !== -1, "Journal streak hero");
  ck(Views.flute().indexOf("fit-week") !== -1, "Flute week bar renders");
  ck(typeof Store.projectStats === "function" && Store.projectStats().total > 0, "projectStats helper");
  ck(typeof Store.nutritionStatus === "function", "nutritionStatus helper");
  ck(typeof Store.academicsStatus === "function", "academicsStatus helper");
  ck(typeof Store.journalStats === "function", "journalStats helper");
  ck(typeof Store.opportunitiesStatus === "function", "opportunitiesStatus helper");
  ck(typeof Store.goalsStatus === "function", "goalsStatus helper");
  ck(typeof Store.inboxStatus === "function", "inboxStatus helper");
  ck(typeof Store.curriculumFocus === "function", "curriculumFocus helper");
  ck(typeof Store.financeStatus === "function", "financeStatus helper");
  ck(typeof Store.dsaTopicStreak === "function", "dsaTopicStreak helper");
  ck(typeof Store.ideasStatus === "function", "ideasStatus helper");
  ck(Views.goals().indexOf("fit-hero") !== -1, "Goals hero renders");
  ck(Views.inbox().indexOf("fit-hero") !== -1, "Inbox hero renders");
  ck(Views.curriculum().indexOf("fit-hero") !== -1, "Curriculum hero renders");
  ck(Views.ideas().indexOf("fit-hero") !== -1, "Ideas hero renders");
  ck(Views.finance().indexOf("fit-hero") !== -1, "Finance hero renders");
  ck(Views.cse().indexOf("LeetCode") !== -1 || Views.cse().indexOf("Friends leaderboard") !== -1, "Coding dashboard stats render");
  ck(typeof Store.practiceEntries === "function", "practiceEntries helper");
  ck(typeof Store.neetcodeProgress === "function", "neetcodeProgress helper");
  ck(Views.practice().indexOf("Practice Log") !== -1, "Practice log view renders");
  ck(typeof Store.calendarStatus === "function", "calendarStatus helper");
  ck(typeof Store.cseStatus === "function", "cseStatus helper");
  ck(typeof Store.arenaStatus === "function", "arenaStatus alias");
  ck(typeof Store.focusStatus === "function", "focusStatus helper");
  ck(typeof Store.reviewStatus === "function", "reviewStatus helper");
  ck(Views.arena() === Views.cse(), "Arena route aliases Coding");
  ck(Views.calendar().indexOf("fit-hero") !== -1, "Calendar hero renders");
  ck(Views.reviews().indexOf("fit-hero") !== -1, "Reviews hero renders");
  ck(Views.focus().indexOf("fit-hero") !== -1, "Focus hero renders");
  ck(typeof Store.matrixStatus === "function", "matrixStatus helper");
  ck(typeof Store.horizonStatus === "function", "horizonStatus helper");
  ck(typeof Store.identityStatus === "function", "identityStatus helper");
  ck(typeof Store.remindersStatus === "function", "remindersStatus helper");
  ck(typeof Store.trackersStatus === "function", "trackersStatus helper");
  ck(typeof Store.historyStatus === "function", "historyStatus helper");
  ck(Views.matrix().indexOf("fit-hero") !== -1, "Matrix hero renders");
  ck(Views.horizon().indexOf("fit-hero") !== -1, "Horizon hero renders");
  ck(Views.identity().indexOf("fit-hero") !== -1, "Identity hero renders");
  ck(Views.reminders().indexOf("fit-hero") !== -1, "Reminders hero renders");
  ck(Views.trackers().indexOf("fit-hero") !== -1, "Trackers hero renders");
  ck(Views.history().indexOf("fit-hero") !== -1, "History hero renders");
  ck(Views.coach().indexOf("fit-hero") !== -1, "Coach hero renders");
  globalThis.UI.coachTab = "settings";
  ck(Views.coach().indexOf("Ollama") !== -1, "Coach settings tab renders");
  globalThis.UI.coachTab = "chat";
  ck(typeof Store.journalStatus === "function", "journalStatus helper");
  ck(typeof Store.vaultStatus === "function", "vaultStatus helper");
  ck(typeof Store.analyticsStatus === "function", "analyticsStatus helper");
  ck(typeof Store.documentsStatus === "function", "documentsStatus helper");
  ck(typeof Store.kanbanStatus === "function", "kanbanStatus helper");
  ck(typeof Store.peopleStatus === "function", "peopleStatus helper");
  ck(typeof Store.pipelineStatus === "function", "pipelineStatus helper");
  ck(Views.journal().indexOf("fit-hero") !== -1, "Journal hero renders");
  ck(Views.vault().indexOf("fit-hero") !== -1, "Vault hero renders");
  ck(Views.analytics().indexOf("fit-hero") !== -1, "Analytics hero renders");
  ck(Views.documents().indexOf("fit-hero") !== -1, "Documents hero renders");
  ck(Views.kanban().indexOf("fit-hero") !== -1, "Kanban hero renders");
  ck(Views.people().indexOf("fit-hero") !== -1, "People hero renders");
  ck(Views.pipeline().indexOf("fit-hero") !== -1, "Pipeline hero renders");
  globalThis.UI.vaultTab = "add";
  ck(Views.vault().indexOf("noteTitle") !== -1, "Vault add tab renders");
  globalThis.UI.vaultTab = "overview";
  globalThis.UI.kanbanTab = "board";
  ck(Views.kanban().indexOf("kanbanBoard") !== -1, "Kanban board renders");
  globalThis.UI.kanbanTab = "overview";
  ck(typeof Store.resourcesStatus === "function", "resourcesStatus helper");
  ck(typeof Store.sectionsStatus === "function", "sectionsStatus helper");
  ck(typeof Store.canvasStatus === "function", "canvasStatus helper");
  ck(Views.nutrition().indexOf("fit-hero") !== -1, "Nutrition hero renders");
  ck(Views.resources().indexOf("fit-hero") !== -1, "Resources hero renders");
  ck(Views.sections().indexOf("fit-hero") !== -1, "Sections hero renders");
  ck(Views.canvas().indexOf("fit-hero") !== -1, "Canvas hero renders");
  globalThis.UI.nutriTab = "log";
  ck(Views.nutrition().indexOf("mealName") !== -1, "Nutrition log tab renders");
  globalThis.UI.nutriTab = "overview";
  globalThis.UI.canvasTab = "board";
  ck(Views.canvas().indexOf("ideaCanvas") !== -1, "Canvas board renders");
  globalThis.UI.canvasTab = "overview";
  ck(typeof Store.goalsPathNodes === "function", "goalsPathNodes helper");
  ck(typeof Store.curriculumPathNodes === "function", "curriculumPathNodes helper");
  globalThis.UI.goalsTab = "map";
  ck(Views.goals().indexOf("path-trail") !== -1, "Goals map tab renders");
  globalThis.UI.goalsTab = "overview";
  globalThis.UI.currTab = "path";
  Store.reseedCurriculum();
  ck(Views.curriculum().indexOf("path-trail") !== -1 || Views.curriculum().indexOf("Add a track") !== -1, "Curriculum path tab renders");
  globalThis.UI.currTab = "overview";
  ck(Views.nutrition().indexOf("card-tray") !== -1, "Nutrition protein tray renders");
  Store.update((s) => { s.ideas.push({ id: "i1", text: "Side project", tag: "idea", date: todayStr() }); });
  ck(Views.ideas().indexOf("promoteIdeaToTask") !== -1, "Ideas promote actions render");
  ck(typeof Store.academicsPathNodes === "function", "academicsPathNodes helper");
  globalThis.UI.acadTab = "syllabus";
  Store.update((s) => { const sub = Store.acad().subjects[0]; if (sub) { sub.units = sub.units || []; sub.units.push({ id: "u1", title: "Intro", done: false }); } });
  ck(Views.academics().indexOf("path-trail") !== -1, "Academics syllabus map renders");
  globalThis.UI.acadTab = "overview";
  Store.update((s) => { s.documents = s.documents || []; s.documents.push({ id: "doc1", title: "Resume", category: "Other", mime: "application/pdf", size: 1024, added: Date.now() }); });
  ck(Views.documents().indexOf("file-grid") !== -1, "Documents file grid renders");
  globalThis.UI.focusTab = "timer";
  ck(Views.focus().indexOf("pomodoro-ring") !== -1, "Focus pomodoro ring renders");
  ck(Views.today().indexOf("today-sunrise") !== -1 || Views.today().indexOf("Action center") !== -1, "Today experience renders");
  ck(typeof Exp.wrap === "function", "Exp.wrap helper");
  ck(typeof Store.exportPayload === "function", "exportPayload helper");
  ck(typeof Store.storageStats === "function", "storageStats helper");
  ck(typeof Store.studyStatus === "function", "studyStatus helper");
  globalThis.UI.acadTab = "study";
  ck(Views.academics().indexOf("Study block") !== -1 || Views.academics().indexOf("studySubject") !== -1, "Academics study tab renders");
  globalThis.UI.acadTab = "overview";
  const exp = Store.exportPayload();
  ck(exp.format === "l-os-v2" && exp.hot && !exp.hot.ideaCanvas, "Export splits canvas from hot JSON");
  ck(!exp.hot.dailyLog, "Export splits dailyLog from hot JSON");
  ck(exp.dailyLog && typeof exp.dailyLog === "object", "Export includes dailyLog sidecar");
  Store.update((s) => { s.dailyLog = s.dailyLog || {}; s.dailyLog["2020-01-01"] = { checks: {}, proteinG: 0, steps: 0 }; });
  const st2 = Store.storageStats();
  ck(st2.dailyKb >= 0, "storageStats reports dailyKb");
  ck(Views.review().indexOf("fit-hero") !== -1 || Views.review().indexOf("Wizard") !== -1, "Legacy review alias works");
  globalThis.UI.reviewsTab = "wizard";
  ck(Views.reviews().indexOf("Wizard") !== -1 || Views.reviews().indexOf("Step") !== -1, "Reviews wizard renders");
  globalThis.UI.reviewsTab = "overview";
  ck(Views.fitness().indexOf("Strength PRs") !== -1 || Views.fitness().indexOf("Calisthenics") !== -1, "Fitness strength/calisthenics panels render");
  ck(Views.today().indexOf("Action center") !== -1 || Views.today().indexOf("DSA") !== -1, "Today action hub renders");
  Store.update((s) => {
    s.coolSpots = [{ id: "cs1", date: today, text: "Neon alley at midnight", createdAt: new Date().toISOString() }];
  });
  ck(Views.today().indexOf("Coolest thing today") !== -1, "Today cool spot card renders");
  ck(Store.coolSpotToday()?.text === "Neon alley at midnight", "coolSpotToday returns today's entry");
  globalThis.UI.historyTab = "highlights";
  ck(Views.history().indexOf("Neon alley") !== -1, "History cool spots tab renders");
  globalThis.UI.historyTab = "overview";
  ck(typeof Store.careerHubStatus === "function", "careerHubStatus helper");
  Store.ensureCodingLanguages();
  ck(Store.ensureCodingLanguages().length >= 3, "coding languages seeded");
  Store.update((s) => { s.planEntries.push({ id: "pe1", date: today, label: "Graph revision", track: "dsa" }); });
  ck(Store.dsaTopicToday().fromPlan === true, "dsaTopicToday prefers date plan");
  globalThis.UI.acadTab = "career";
  ck(Views.academics().indexOf("Career hub") !== -1 || Views.academics().indexOf("Today's plan") !== -1, "Academics career tab renders");
  globalThis.UI.acadTab = "plan";
  ck(Views.academics().indexOf("Add to plan") !== -1, "Academics plan tab renders");
  globalThis.UI.cseTab = "plan";
  ck(Views.cse().indexOf("NeetCode") !== -1, "CSE plan tab renders");
  globalThis.UI.cseTab = "setup";
  ck(Views.cse().indexOf("Programming languages") !== -1, "CSE setup tab renders");
  globalThis.UI.cseTab = "dashboard";
  globalThis.UI.acadTab = "overview";
  ck(Views.finance().indexOf("Subscriptions") !== -1, "Finance subscriptions tab renders");
  ck(Charts.radar(Store.wheelData()).indexOf("polygon") !== -1, "radar chart renders polygon");
  // import validation + storage
  ck(validateImport({ customTasks: [] }).ok, "validateImport accepts minimal object");
  ck(!validateImport(null).ok, "validateImport rejects null");
  ck(!validateImport([]).ok, "validateImport rejects array root");
  ck(!validateImport({ customTasks: "bad" }).ok, "validateImport rejects bad customTasks");
  ck(typeof Storage !== "undefined", "Storage module loaded");

  report.asserts = A;
  globalThis.__REPORT__ = report;
})();
`;

async function main() {
  vm.runInContext(src + "\n" + tests, ctx, { timeout: 15000 });
  // async IIFE above — wait until report is set
  for (let i = 0; i < 200 && !ctx.__REPORT__; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  if (!ctx.__REPORT__) throw new Error("Tests did not finish (Store.ready hung?)");
  const r = ctx.__REPORT__;
  let passed = 0, failed = 0; const fails = [];
  function ok(cond, msg) { if (cond) passed++; else { failed++; fails.push(msg); } }
  ok(r.emptyErrors.length === 0, "EMPTY render errors: " + JSON.stringify(r.emptyErrors));
  ok(r.emptyRendered === r.totalViews, `empty render ${r.emptyRendered}/${r.totalViews}`);
  ok(r.dataErrors.length === 0, "DATA render errors: " + JSON.stringify(r.dataErrors));
  ok(r.dataRendered === r.totalViews, `data render ${r.dataRendered}/${r.totalViews}`);
  r.asserts.forEach(([c, m]) => ok(c, m));
  console.log(`\nViews rendered — empty: ${r.emptyRendered}/${r.totalViews}, with data: ${r.dataRendered}/${r.totalViews}`);
  console.log(`Correctness assertions: ${r.asserts.filter((x) => x[0]).length}/${r.asserts.length} passed`);
  console.log(`Storage backend: ${typeof ctx.Storage !== "undefined" && ctx.Storage.isUsingIndexedDB && ctx.Storage.isUsingIndexedDB() ? "IndexedDB" : "localStorage (test)"}`);
  console.log(`\n${failed === 0 ? "PASS" : "FAIL"} — ${passed} passed, ${failed} failed`);
  if (fails.length) { console.log("\\nFailures:"); fails.forEach((f) => console.log("  - " + f)); process.exit(1); }
}

main().catch((e) => {
  console.error("\nFATAL:", e.message);
  if (e.stack) console.error(e.stack);
  process.exit(1);
});
