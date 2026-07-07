/* L — Academics: college subjects, weekly timetable, syllabus, assignments, exams, marks & attendance */

function subjectOptions(selected, placeholder) {
  const subs = Store.acad().subjects;
  const opts = subs.map((s) => `<option value="${s.id}" ${selected === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("");
  return `<option value="">${placeholder || "— subject —"}</option>${opts}`;
}

function weekdaySelect(id) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `<select id="${id}" class="shrink" style="width:110px">${order.map((i) => `<option value="${i}">${weekdayName(i)}</option>`).join("")}</select>`;
}

function dueTag(date) {
  if (!date) return "";
  const days = Math.ceil((new Date(date + "T00:00:00") - new Date(todayStr())) / 86400000);
  if (days < 0) return C.tag("overdue", "bad");
  if (days === 0) return C.tag("today", "warn");
  return C.tag(days + "d", days <= 3 ? "warn" : "accent");
}

Views.academics = function () {
  const ui = (typeof UI !== "undefined") ? UI : { acadTab: "overview" };
  const tab = ui.acadTab || "overview";
  const tabs = [["overview", "Overview"], ["career", "Career hub"], ["plan", "Plan"], ["study", "Study"], ["timetable", "Timetable"], ["syllabus", "Syllabus"], ["work", "Assignments"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setAcadTab" data-tab="${k}">${l}</button>`).join("");

  const body = tab === "career" ? acadCareerView(tabs)
    : tab === "plan" ? acadPlanView(tabs)
    : tab === "study" ? acadStudyView(tabs)
    : tab === "timetable" ? acadTimetableBody()
    : tab === "syllabus" ? acadSyllabusBody()
    : tab === "work" ? acadWorkBody()
    : acadOverviewBody();

  const html = `
  ${C.viewHead("Academics & Career", "College, coding, projects — one plan for your learning life.")}
  <div class="pill-row" style="margin-bottom:16px">${tabs}</div>
  ${acadHero()}
  ${body}`;
  const sheet = acadDetailSheetHtml();
  return typeof Exp !== "undefined" ? Exp.wrap("academics", html, sheet) : html + sheet;
};

function acadDetailSheetHtml() {
  const ui = (typeof UI !== "undefined") ? UI : { detailSheet: null };
  const ds = ui.detailSheet;
  if (!ds || !ds.open || ds.kind !== "acadUnit" || typeof Exp === "undefined") return "";
  const unit = Store.acadUnitById(ds.id);
  if (!unit) return "";
  const sub = Store.subjectById(unit.subjectId);
  return Exp.detailSheet(unit, {
    section: "academics",
    kind: "acadUnit",
    eyebrow: sub ? sub.name : "Syllabus unit",
    showSchedule: false,
    footActions: `<button class="btn" data-action="toggleAcadUnit" data-id="${esc(unit.id)}">${unit.done ? "Mark incomplete" : "Mark done"}</button>`,
  });
}

function acadHero() {
  const st = Store.academicsStatus();
  let title = "All caught up";
  let sub = "No urgent assignments";
  let ring = "";
  if (st.nextExam && st.examDays != null && st.examDays <= 30) {
    title = st.nextExam.name;
    sub = st.examDays === 0 ? "Exam today" : st.examDays + " days · " + prettyDate(st.nextExam.date);
    ring = C.fitRing(Math.max(0, 100 - (st.examDays / 30) * 100), st.examDays + "d");
  } else if (st.nextAsg && st.asgDays != null) {
    title = st.nextAsg.title;
    sub = `Due ${prettyDate(st.nextAsg.due)} · ${st.asgDays === 0 ? "today" : st.asgDays + "d"}`;
  }
  return `<div class="fit-hero block-card${st.dueSoon ? " due-today" : ""}${st.examDays != null && st.examDays <= 7 ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">${st.dueSoon ? st.dueSoon + " due in 3 days" : st.nextExam ? "Exam countdown" : "Academics"}</span>
      <h2>${esc(title)}</h2>
      <p class="d">${esc(sub)}${st.syllabusPct ? " · Syllabus " + st.syllabusPct + "%" : ""}</p>
      ${ring}
    </div>
    <div class="fit-hero-actions">
      <button class="btn ghost sm" data-action="setAcadTab" data-tab="study">Study hub</button>
      <button class="btn ghost sm" data-action="setAcadTab" data-tab="work">Assignments</button>
    </div>
  </div>`;
}

function acadStudyView(tabs) {
  const st = Store.studyStatus();
  const sess = st.session;
  const openAsg = (Store.acad().assignments || []).filter((x) => !x.done).slice(0, 6);

  const sessionHero = sess
    ? `<div class="fit-hero block-card active-session">
      <div class="fit-hero-main">
        <span class="eyebrow">Study block active</span>
        <h2>${esc(sess.label || "Studying")}</h2>
        <div class="fit-elapsed study-elapsed" data-started-at="${sess.startedAt || Date.now()}">00:00</div>
        <p class="d">Target ${sess.targetMin || 45} min</p>
      </div>
      <button class="btn" data-action="completeStudySession">Finish block</button>
    </div>`
    : `<div class="card block-card">
      <h2>Start a study block</h2>
      <div class="row" style="flex-wrap:wrap;gap:8px">
        <select id="studySubject" class="shrink" style="min-width:160px">${subjectOptions("", "Any subject")}</select>
        <input type="number" id="studyMinutes" value="45" min="15" max="180" class="shrink" style="width:80px" />
        <button class="btn shrink" data-action="startStudySession">Start</button>
      </div>
    </div>`;

  const laneCards = `<div class="grid grid-3" style="margin-bottom:18px">
    <div class="card block-card"><h2>CSE / DSA</h2><p class="d">${esc(st.dsaDay)} · ${esc(st.dsaTopic)}</p>
      <button class="btn ghost sm" data-action="gotoView" data-view="cse">Open CSE</button></div>
    <div class="card block-card"><h2>Curriculum</h2><p class="d">${st.currTrack ? esc(st.currTrack) + " · " : ""}${st.currTopic ? esc(st.currTopic) : "No current topic"}</p>
      <button class="btn ghost sm" data-action="gotoView" data-view="curriculum">Open track</button></div>
    <div class="card block-card"><h2>Syllabus</h2><p class="d">${st.syllabusPct}% units · ${st.openAsg} assignments open</p>
      <button class="btn ghost sm" data-action="setAcadTab" data-tab="syllabus">Syllabus map</button></div>
  </div>`;

  const asgList = openAsg.length ? `<div class="card block-card"><h2>Open assignments</h2><div class="list">${openAsg.map((a) =>
    `<div class="list-item"><div class="main"><div class="t">${esc(a.title)}</div>
      <div class="d">${esc(Store.subjectName(a.subjectId))}${a.due ? " · due " + prettyDate(a.due) : ""}</div></div>
      ${a.due ? dueTag(a.due) : ""}
      <button class="btn ghost xs" data-action="pushAsgToToday" data-id="${esc(a.id)}">→ Task</button>
    </div>`).join("")}</div></div>` : "";

  return `
  ${C.viewHead("Academics · Study", "College + CSE + curriculum in one place.")}
  <div class="pill-row" style="margin-bottom:16px">${tabs}</div>
  ${sessionHero}
  ${laneCards}
  ${asgList}`;
}

function acadAddSubjectCard() {
  const a = Store.acad();
  return `<div class="card" style="margin-bottom:18px">
    <div class="row">
      <label class="field" style="margin:0;width:180px"><span>Semester</span>
        <input type="text" id="acadSemester" value="${esc(a.semester || "")}" data-action="setSemester" placeholder="Sem 4" /></label>
    </div>
    <div class="divider"></div>
    <h3 style="margin-top:0">Add subject</h3>
    <div class="row">
      <input type="text" id="subName" placeholder="DBMS" />
      <input type="text" id="subCode" class="shrink" style="width:100px" placeholder="Code" />
      <input type="number" id="subCredits" class="shrink" style="width:80px" placeholder="Cr" />
      <input type="text" id="subInstructor" class="shrink" style="width:140px" placeholder="Instructor" />
      <button class="btn shrink" data-action="addSubject">Add</button>
    </div>
  </div>`;
}

function acadOverviewBody() {
  const a = Store.acad();
  const subs = a.subjects;
  const allUnits = subs.reduce((n, s) => n + (s.units || []).length, 0);
  const doneUnits = subs.reduce((n, s) => n + (s.units || []).filter((u) => u.done).length, 0);
  const syllabusPct = allUnits ? Math.round((doneUnits / allUnits) * 100) : 0;
  const dueSoon = a.assignments.filter((x) => !x.done && x.due && x.due >= todayStr() && x.due <= dateStr(new Date(Date.now() + 7 * 86400000))).length;
  const openAsg = a.assignments.filter((x) => !x.done).length;
  const sectionTiles = [
    ["study", "Study hub", "Timed blocks", "setAcadTab"],
    ["timetable", "Timetable", `${a.classes.length} classes/wk`, "setAcadTab"],
    ["syllabus", "Syllabus", `${syllabusPct}% done`, "setAcadTab"],
    ["work", "Assignments", `${openAsg} open`, "setAcadTab"],
    ["career", "Career hub", "Coding + internships", "setAcadTab"],
    ["plan", "Weekly plan", "What to study when", "setAcadTab"],
  ].map(([tab, title, sub, action]) => C.hubTile({
    id: tab, title, sub, pct: tab === "syllabus" ? syllabusPct : tab === "work" && openAsg ? Math.min(100, openAsg * 15) : 0,
    meta: tab === "work" && dueSoon ? `${dueSoon} due in 7d` : "Tap to open",
    action, tab, mega: true,
  })).join("");
  const subjectTiles = subs.map((sub) => {
    const units = sub.units || [];
    const done = units.filter((u) => u.done).length;
    const pct = units.length ? (done / units.length) * 100 : 0;
    return C.hubTile({
      id: sub.id,
      title: sub.name,
      sub: `${done}/${units.length} units`,
      pct,
      meta: "Tap for syllabus",
      action: "openAcadSubject",
      mega: true,
    });
  }).join("");
  return `
  ${acadAddSubjectCard()}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${sectionTiles}</div>
  <div class="hub-tile-grid section-hub-mega">${subjectTiles || `<p class="note" style="grid-column:1/-1">Add subjects below to see syllabus blocks.</p>`}</div>`;
}

function acadTimetableBody() {
  const a = Store.acad();
  const subs = a.subjects;
  const byDay = Store.classesByDay();
  const order = [1, 2, 3, 4, 5, 6, 0];
  const todayWd = new Date().getDay();
  const ui = (typeof UI !== "undefined") ? UI : {};
  const pickDay = ui.acadTimetableDay != null ? +ui.acadTimetableDay : todayWd;
  const cols = order.map((wd) => {
    const list = byDay[wd] || [];
    const body = list.length
      ? list.map((c) => `<div class="tblock">
          <button class="tb-del icon-btn" data-action="delClass" data-id="${c.id}" title="Remove">✕</button>
          <div class="tb-time">${esc(c.start || "")}${c.end ? "–" + esc(c.end) : ""}${c.room ? " · " + esc(c.room) : ""}</div>
          <div class="tb-label">${esc(Store.subjectName(c.subjectId))}</div>
        </div>`).join("")
      : `<div class="week-empty">Click to add</div>`;
    const quickAdd = wd === pickDay ? `<div class="week-col-quick">
        <input type="text" id="acadQuickTitle" placeholder="Class, study block, or assignment…" />
        <select id="acadQuickType" class="shrink">
          <option value="class">Class</option>
          <option value="study">Study block</option>
          <option value="assignment">Assignment</option>
        </select>
        <div class="row" style="margin-top:6px;gap:6px">
          <select id="acadQuickSubject" class="shrink" style="flex:1">${subjectOptions("", "subject")}</select>
          <input type="time" id="acadQuickStart" class="shrink" style="width:100px" />
          <input type="time" id="acadQuickEnd" class="shrink" style="width:100px" />
        </div>
        <input type="text" id="acadQuickRoom" placeholder="Room (optional)" style="margin-top:6px" />
        <button class="btn sm" data-action="acadQuickAdd" data-day="${wd}" style="margin-top:8px;width:100%">Add to ${weekdayName(wd)}</button>
      </div>` : "";
    return `<div class="week-col${wd === todayWd ? " is-today" : ""}${wd === pickDay ? " is-pick" : ""}">
      <button type="button" class="week-col-head week-col-pick" data-action="pickAcadDay" data-day="${wd}">
        <span>${weekdayName(wd)}</span>
      </button>
      <div class="week-col-body">${body}${quickAdd}</div>
    </div>`;
  }).join("");

  return `<div class="card block-card">
    <h2>Weekly timetable <span class="sub">Click a day · add class, study block, or assignment</span></h2>
    <div class="week-grid acad-week-grid">${cols}</div>
    ${subs.length ? "" : `<p class="note">Add subjects on Overview first.</p>`}
  </div>`;
}

function acadWorkBody() {
  const a = Store.acad();
  const assignments = a.assignments.slice().sort((x, y) => {
    if (x.done !== y.done) return x.done ? 1 : -1;
    return (x.due || "9999").localeCompare(y.due || "9999");
  });
  const asgHtml = assignments.length
    ? assignments.map((x) => `<li class="check-row${x.done ? " done" : ""}">
        <span class="checkbox" data-action="toggleAssignment" data-id="${x.id}">${x.done ? "✓" : ""}</span>
        <span class="check-label">${esc(x.title)} <span class="check-meta">${esc(Store.subjectName(x.subjectId))}</span></span>
        ${x.due ? dueTag(x.due) : ""}
        <button class="icon-btn" data-action="delAssignment" data-id="${x.id}">✕</button>
      </li>`).join("")
    : C.empty("No assignments yet.");

  const exams = (Store.get().exams || []).slice().sort((x, y) => (x.date || "").localeCompare(y.date || ""));
  const examHtml = exams.length
    ? exams.map((e) => {
        const days = e.date ? Math.ceil((new Date(e.date + "T00:00:00") - new Date(todayStr())) / 86400000) : null;
        return `<div class="list-item"><div class="main"><div class="t">${esc(e.name)}</div><div class="d">${esc(prettyDate(e.date))}</div></div>
          ${days != null ? C.tag(days < 0 ? "passed" : days + "d", days <= 14 ? "warn" : "accent") : ""}
          <button class="icon-btn" data-action="delExam" data-id="${e.id}">✕</button></div>`;
      }).join("")
    : C.empty("No exams added.");

  return `<div class="grid grid-2">
    <div class="card">
      <h2>Assignments</h2>
      <ul class="checklist">${asgHtml}</ul>
      <div class="divider"></div>
      <div class="row">
        <input type="text" id="asgTitle" placeholder="Lab report…" />
        <select id="asgSubject" class="shrink" style="width:140px">${subjectOptions("", "subject")}</select>
        <input type="date" id="asgDue" class="shrink" style="width:150px" />
        <button class="btn shrink" data-action="addAssignment">Add</button>
      </div>
    </div>
    <div class="card">
      <h2>Exams</h2>
      <div class="list">${examHtml}</div>
      <div class="divider"></div>
      <div class="row">
        <input type="text" id="examName" placeholder="Mid-sem…" />
        <select id="examSubject" class="shrink" style="width:140px">${subjectOptions("", "optional")}</select>
        <input type="date" id="examDate" class="shrink" style="width:150px" />
        <button class="btn shrink" data-action="addExam">Add</button>
      </div>
    </div>
  </div>`;
}

function acadSyllabusBody() {
  const subs = Store.acad().subjects;
  const ui = (typeof UI !== "undefined") ? UI : {};
  const focusId = ui.acadSubjectFocus || null;
  if (!subs.length) return acadAddSubjectCard() + C.empty("Add subjects on Overview.");
  const filtered = focusId ? subs.filter((s) => s.id === focusId) : subs;
  const focusBanner = focusId ? `<div class="row" style="margin-bottom:12px">
    <span class="note">Showing ${esc(Store.subjectName(focusId))}</span>
    <button class="btn ghost sm" data-action="clearAcadSubject">Show all subjects</button>
  </div>` : "";

  const nodes = Store.academicsPathNodes();
  const map = typeof Exp !== "undefined" && nodes.length
    ? `<div class="card block-card" style="margin-bottom:18px"><h2>Syllabus map <span class="sub">tap a unit</span></h2>
      ${Exp.pathMap(nodes, { section: "academics", openAction: "openAcadUnit", kind: "acadUnit", width: Math.max(780, nodes.length * 92), height: 200 })}
    </div>`
    : "";

  const cards = filtered.map((sub) => {
    const sp = Math.round(Store.syllabusPct(sub));
    const ap = Math.round(Store.attendancePct(sub));
    const apVariant = ap >= 75 || !sub.total ? "good" : ap >= 65 ? "warn" : "bad";
    const units = (sub.units || []).map((u) => `<li class="check-row${u.done ? " done" : ""}">
      <span class="checkbox" data-action="toggleUnit" data-subject="${sub.id}" data-id="${u.id}">${u.done ? "✓" : ""}</span>
      <span class="check-label">${esc(u.title)}</span>
      <button class="icon-btn" data-action="delUnit" data-subject="${sub.id}" data-id="${u.id}">✕</button>
    </li>`).join("") || C.empty("No units yet.");

    return `<div class="card">
      <h2>${esc(sub.name)} ${C.tag(sp + "% syllabus", sp >= 100 ? "good" : "accent")}</h2>
      <div class="kpi-mini" style="margin-bottom:8px">Attendance ${C.tag((sub.total ? ap : 0) + "%", apVariant)}
        <button class="btn ghost xs" data-action="attend" data-id="${sub.id}" data-kind="present">+1</button>
        <button class="btn ghost xs" data-action="attend" data-id="${sub.id}" data-kind="absent">Absent</button>
      </div>
      ${C.bar(sub.total ? ap : 0, apVariant)}
      <h3>Syllabus units</h3>
      <ul class="checklist">${units}</ul>
      <div class="row" style="margin-top:10px">
        <input type="text" id="unit_${sub.id}" placeholder="Add unit / topic" />
        <button class="btn ghost sm shrink" data-action="addUnit" data-id="${sub.id}">Add</button>
      </div>
      <button class="icon-btn" data-action="delSubject" data-id="${sub.id}" style="margin-top:10px">Delete subject</button>
    </div>`;
  }).join("");

  return `${focusBanner}${map}<div class="grid grid-2">${cards}</div>`;
}

function acadCareerView(tabs) {
  const hub = Store.careerHubStatus();
  const topic = hub.topic;
  const todayPlans = hub.todayPlans;
  const proj = hub.activeProject;

  const planList = todayPlans.length ? todayPlans.map((p) => {
    const tag = p.track ? C.tag(p.track, "accent") : "";
    return `<div class="list-item"><div class="main"><div class="t">${esc(p.label || p.topic)} ${tag}</div>
      <div class="d">${esc(prettyDate(p.date))}${p.start ? ` · ${esc(p.start)}${p.end ? "–" + esc(p.end) : ""}` : ""}</div></div>
      ${p.track === "dsa" || p.track === "cse" ? `<button class="btn ghost xs" data-action="startDsaSession">Start</button>` : ""}
      ${p.track === "project" ? `<button class="btn ghost xs" data-action="startProjectSession">Build</button>` : ""}
    </div>`;
  }).join("") : C.empty("Nothing planned for today — add on the Plan tab.");

  return `
  ${C.viewHead("Career hub", "Academics + CSE + projects in one place.")}
  <div class="pill-row" style="margin-bottom:16px">${tabs}</div>
  <div class="view-stack">
  <div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Today · ${esc(topic.day)}</span>
      <h2>${esc(topic.topic)}</h2>
      <p class="d">${topic.fromPlan ? "From your date plan" : "Weekly template"} · ${hub.planCount} planned days ahead</p>
    </div>
    <div class="fit-hero-actions">
      <button class="btn ghost sm" data-action="setAcadTab" data-tab="plan">Edit plan</button>
      <button class="btn ghost sm" data-action="gotoView" data-view="cse">CSE</button>
      <button class="btn ghost sm" data-action="gotoView" data-view="project">Projects</button>
      ${typeof Obsidian !== "undefined" ? Obsidian.workflowBtn("academics", "Obsidian") : ""}
    </div>
  </div>
  <div class="grid grid-4" style="margin-bottom:0">
    ${C.stat({ label: "DSA min", value: hub.dsaMinWeek, unit: "7d" })}
    ${C.stat({ label: "Study min", value: hub.studyMinWeek, unit: "7d" })}
    ${C.stat({ label: "Project min", value: hub.projectMinWeek, unit: "7d" })}
    ${C.stat({ label: "Languages", value: hub.languages })}
  </div>
  <div class="card block-card">
    <h2>Today's plan</h2>
    <div class="list">${planList}</div>
  </div>
  ${proj ? `<div class="card"><h2>Active project</h2><p class="d">${esc(proj.name)}</p>
    <button class="btn ghost sm" data-action="gotoView" data-view="project">Open project</button></div>` : ""}
  </div>`;
}

function acadPlanView(tabs) {
  const ui = (typeof UI !== "undefined") ? UI : {};
  const focusDate = ui.planFocusDate || todayStr();
  const upcoming = Store.planEntriesUpcoming(21);
  const dayEntries = Store.planEntriesForDate(focusDate);
  const tracks = [["study", "Study"], ["dsa", "CSE / DSA"], ["project", "Project"], ["academics", "Class / exam"], ["other", "Other"]];

  const dayRows = dayEntries.map((p) => {
    const dot = p.remindDate && Store.isDueSoon(p.remindDate) ? Store.reminderDotHtml(p.remindDate) : "";
    const obsBtn = p.obsidianPath && typeof Obsidian !== "undefined"
      ? `<button class="btn ghost xs" data-action="openObsidianPath" data-path="${esc(p.obsidianPath)}">📓</button>` : "";
    return `<div class="list-item">
    <div class="main"><div class="t">${esc(p.label || p.topic)}${dot}</div>
      <div class="d">${p.track ? esc(p.track) : ""}${p.start ? ` · ${esc(p.start)}–${esc(p.end || "")}` : ""}${p.notes ? " · " + esc(p.notes) : ""}</div></div>
    ${obsBtn}
    <button class="icon-btn" data-action="delPlanEntry" data-id="${esc(p.id)}">✕</button></div>`;
  }).join("");

  const riverItems = upcoming.map((p) => ({
    id: p.id,
    date: p.date,
    dateLabel: prettyDate(p.date) + (p.start ? ` · ${p.start}` : ""),
    title: p.label || p.topic || "Plan entry",
    subtitle: [p.track, p.notes].filter(Boolean).join(" · "),
    accent: Store.isDueSoon(p.date),
    remindDot: (p.remindDate && Store.isDueSoon(p.remindDate)) ? Store.reminderDotHtml(p.remindDate) : "",
    deleteAction: "delPlanEntry",
  }));

  const timeline = typeof Exp !== "undefined"
    ? Exp.timelineRiver(riverItems, { section: "academics", openAction: "openPlanEntry", empty: "No upcoming plan entries." })
    : "";

  return `
  ${C.viewHead("Date plan", "Plan specific days — editable timeline with reminders.")}
  <div class="pill-row">${tabs}</div>
  <div class="view-stack">
  <div class="card block-card">
    <h2>Add to plan</h2>
    <div class="row plan-form-grid">
      <label class="field"><span>Date</span><input type="date" id="planDate" value="${esc(focusDate)}" /></label>
      <label class="field plan-grow"><span>Label</span><input type="text" id="planLabel" placeholder="Graphs deep dive, OS lab, …" /></label>
      <label class="field"><span>Track</span>
        <select id="planTrack">${tracks.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
      <label class="field"><span>Start</span><input type="time" id="planStart" /></label>
      <label class="field"><span>End</span><input type="time" id="planEnd" /></label>
      <label class="field plan-check"><span>Remind</span>
        <input type="checkbox" id="planRemind" checked /></label>
      <button class="btn shrink plan-add-btn" data-action="addPlanEntry">Add</button>
    </div>
    <label class="field" style="margin-top:10px"><span>Notes</span><input type="text" id="planNotes" placeholder="Optional" /></label>
    <label class="field"><span>Obsidian note (optional)</span><input type="text" id="planObsidian" placeholder="Career/Plans/2026-03-15.md" /></label>
  </div>
  <div class="card block-card">
    <h2>${esc(prettyDate(focusDate))}</h2>
    ${dayRows || C.empty("Nothing on this date yet.")}
  </div>
  <div class="card block-card">
    <h2>Next 3 weeks <span class="sub">${upcoming.length}</span></h2>
    ${timeline}
  </div>
  </div>`;
}
