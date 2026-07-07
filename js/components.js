/* Life OS — reusable UI render helpers (return HTML strings) */
const C = {};

C.toast = function (msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(C._toastTimer);
  C._toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
};

C.viewHead = function (title, desc) {
  return `<div class="view-head"><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ""}</div>`;
};

C.stat = function ({ label, value, unit, accent, delta }) {
  return `<div class="stat${accent ? " accent" : ""}">
    <div class="label">${esc(label)}</div>
    <div class="value">${value}${unit ? `<small> ${esc(unit)}</small>` : ""}</div>
    ${delta ? `<div class="delta">${delta}</div>` : ""}
  </div>`;
};

C.bar = function (pct, variant) {
  const p = clamp(Math.round(pct), 0, 100);
  return `<div class="bar ${variant || ""}"><span style="width:${p}%"></span></div>`;
};

C.tag = function (text, variant) {
  return `<span class="tag ${variant || ""}">${esc(text)}</span>`;
};

C.empty = function (msg) {
  return `<div class="empty">${esc(msg)}</div>`;
};

/* Large clickable section tile — used on hub/overview pages */
C.hubTile = function ({ id, title, sub, pct, meta, action, active, icon, tab, view, mega, dataMl }) {
  const p = clamp(Math.round(pct || 0), 0, 100);
  const attrs = [];
  if (id) { attrs.push(`data-id="${esc(id)}"`); attrs.push(`data-kind="${esc(id)}"`); }
  if (tab) attrs.push(`data-tab="${esc(tab)}"`);
  if (view) attrs.push(`data-view="${esc(view)}"`);
  if (dataMl != null) attrs.push(`data-ml="${esc(String(dataMl))}"`);
  return `<button type="button" class="hub-tile block-card${mega ? " hub-tile-mega" : ""}${active ? " is-active" : ""}" data-action="${esc(action || "noop")}" ${attrs.join(" ")}>
    ${icon ? `<span class="hub-tile-icon">${icon}</span>` : ""}
    <span class="hub-tile-title">${esc(title)}</span>
    ${sub ? `<span class="hub-tile-sub">${esc(sub)}</span>` : ""}
    <div class="progress-bar hub-tile-bar"><div class="progress-fill" style="width:${p}%"></div></div>
    ${meta ? `<span class="hub-tile-meta">${esc(meta)}</span>` : ""}
  </button>`;
};

/* Password lock gate — shown when a view/section is locked */
C.lockScreen = function (lockId, label) {
  return `
  ${C.viewHead("Locked", "This section is password-protected. Unlock it for this browser session.")}
  <div class="card lock-card">
    <h2>${esc(label || lockId)}</h2>
    <p class="note">Passwords are stored as salted hashes on this device only. They are not sent anywhere.</p>
    <label class="field"><span>Password</span>
      <input type="password" id="unlockPw" placeholder="Enter password" autocomplete="current-password" /></label>
    <button class="btn" data-action="unlockSection" data-lock="${esc(lockId)}" style="width:100%">Unlock</button>
  </div>`;
};

/* Render a list of items with a delete button.
   items: array; render: fn(item)->{title, desc, right}; onDelete handled via data-del */
C.list = function (items, render, delAction) {
  if (!items || !items.length) return C.empty("Nothing here yet.");
  return `<div class="list">` + items.map((it) => {
    const r = render(it);
    return `<div class="list-item">
      <div class="main"><div class="t">${r.title}</div>${r.desc ? `<div class="d">${r.desc}</div>` : ""}</div>
      ${r.right || ""}
      ${delAction ? `<button class="icon-btn" data-action="${delAction}" data-id="${esc(it.id)}" title="Delete">✕</button>` : ""}
    </div>`;
  }).join("") + `</div>`;
};

C.scheduleGrid = function (days, todayName) {
  return `<div class="schedule-grid">` + days.map((d) => {
    const isToday = d.day === todayName;
    return `<div class="schedule-day${isToday ? " is-today" : ""}">
      <div class="day-name">${esc(d.day)}${isToday ? " · today" : ""}</div>
      <ul>${d.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
    </div>`;
  }).join("") + `</div>`;
};

C.priorityBadge = function (p, colors) {
  const info = priorityInfo(p);
  const st = colors || (Store.get().settings && Store.get().settings.colors) || {};
  const bg = info.key === "high" ? (st.high || "#fca5a5")
    : info.key === "low" ? (st.low || "#93c5fd") : (st.med || "#fcd34d");
  const icon = priorityIcon(p);
  return `<span class="prio-badge ${info.cls}" style="--prio-bg:${safeCssColor(bg) || bg}"><span class="prio-icon" aria-hidden="true">${icon}</span>${esc(info.text)}</span>`;
};

/** Inline priority picker: icon + label + per-level color swatch (updates settings on change). */
C.priorityPicker = function (opts) {
  const o = opts || {};
  const prefix = o.idPrefix || "newTask";
  const selected = o.selected != null ? +o.selected : PRIORITY.MED;
  const st = (Store.get().settings && Store.get().settings.colors) || {};
  const levels = [
    { p: PRIORITY.HIGH, key: "high", label: "High" },
    { p: PRIORITY.MED, key: "med", label: "Med" },
    { p: PRIORITY.LOW, key: "low", label: "Low" },
  ];
  const selLevel = levels.find((l) => l.p === selected) || levels[1];
  const selColor = safeCssColor(o.color) || st[selLevel.key] || priorityColor(selected);
  const btns = levels.map((l) => {
    const col = safeCssColor(st[l.key]) || priorityColor(l.p);
    const icon = priorityIcon(l.p);
    return `<div class="prio-pick-wrap${l.p === selected ? " active" : ""}" data-prio="${l.p}" data-prefix="${esc(prefix)}">
      <button type="button" class="prio-pick${l.p === selected ? " active" : ""}" data-action="pickTaskPriority" data-prio="${l.p}" data-prefix="${esc(prefix)}">
        <span class="prio-pick-icon" style="color:${col}">${icon}</span>
        <span class="prio-pick-label">${esc(l.label)}</span>
      </button>
      <input type="color" class="prio-pick-swatch" data-action="pickPriorityLevelColor" data-level="${l.key}" data-prio="${l.p}" data-prefix="${esc(prefix)}" value="${col}" title="${esc(l.label)} color" />
    </div>`;
  }).join("");
  return `<div class="prio-picker" data-prefix="${esc(prefix)}">${btns}</div>
    <input type="hidden" id="${esc(prefix)}Prio" value="${selected}" />
    <input type="hidden" id="${esc(prefix)}Color" value="${selColor}" />`;
};

C.habitTile = function (item, opts) {
  const o = opts || {};
  const meta = Store.checkMeta(item.id);
  const isDone = !!o.done;
  const streak = Store.habitStreak(item.id);
  const total = Store.habitTotalDays(item.id);
  const since = meta.since ? `since ${prettyDate(meta.since)}` : "";
  const accent = meta.color || (DATA.tileColors && DATA.tileColors[Math.abs(hashStr(item.id)) % DATA.tileColors.length]);
  return `<div class="habit-tile${isDone ? " done" : ""}"${tileAccentStyle(accent)}>
    <button type="button" class="habit-tile-main" data-action="toggleCheck" data-id="${esc(item.id)}" title="${esc(item.label)}">
      ${C.priorityBadge(meta.priority)}
      <span class="habit-tile-label">${esc(item.label)}</span>
      <span class="habit-tile-meta">${esc(item.meta || "")}${since ? " · " + esc(since) : ""}</span>
      <span class="habit-tile-streak">${streak > 0 ? `${streak}d streak` : "0d"} · ${total} logged</span>
    </button>
    ${o.editable ? `<button type="button" class="habit-tile-edit icon-btn" data-action="editHabitMeta" data-id="${esc(item.id)}" title="Color & priority">⚙</button>` : ""}
    ${o.editable ? `<button type="button" class="habit-tile-hide icon-btn" data-action="hideCheck" data-id="${esc(item.id)}" title="Remove">✕</button>` : ""}
  </div>`;
};

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i);
  return h;
}

C.taskTile = function (t, opts) {
  const o = opts || {};
  const accent = safeCssColor(t.color) || "";
  const tags = [];
  if (t.urgent) tags.push("urgent");
  if (t.important) tags.push("important");
  if (t.kanban === "doing") tags.push("doing");
  return `<div class="task-tile-wrap">
    <button type="button" class="task-tile${t.done ? " done" : ""}" data-action="toggleCustomTask" data-id="${esc(t.id)}"${tileAccentStyle(accent)}>
      ${C.priorityBadge(t.priority || 2)}
      <span class="task-tile-text">${esc(t.text)}</span>
      <span class="task-tile-cat">${esc(t.cat || "general")}${tags.length ? " · " + esc(tags.join(", ")) : ""}</span>
    </button>
    ${o.editable ? `<button type="button" class="task-tile-edit icon-btn" data-action="editCustomTask" data-id="${esc(t.id)}" title="Edit">✎</button>` : ""}
  </div>`;
};

C.fitRing = function (pct, inner) {
  const p = clamp(Math.round(pct), 0, 100);
  return `<div class="fit-ring" style="--pct:${p}"><div class="fit-ring-inner">${inner}</div></div>`;
};

C.fitWeekBar = function (routines, todayDow) {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `<div class="fit-week">${names.map((n, i) => {
    const r = routines.find((rt) => (rt.days || []).includes(i));
    const isToday = i === todayDow;
    const short = r ? esc(r.name.split(" ")[0]) : "Rest";
    if (!r) {
      return `<div class="fit-week-day rest${isToday ? " today" : ""}"><span class="fit-week-label">${n}</span><span class="fit-week-routine">${short}</span></div>`;
    }
    return `<button type="button" class="fit-week-day scheduled${isToday ? " today" : ""}" data-action="startFitSession" data-id="${esc(r.id)}" title="${esc(r.name)}">
      <span class="fit-week-label">${n}</span><span class="fit-week-routine">${short}</span>
    </button>`;
  }).join("")}</div>`;
};

C.fitExerciseBlock = function (ex, opts) {
  const o = opts || {};
  const kind = ex.kind || Store.inferExerciseKind(ex);
  const sets = o.sets || ex.sets || [];
  const done = !!o.done || (sets.length && sets.every((s) => s.done));
  const setsHtml = o.interactive && sets.length ? `
    <div class="fit-set-table">
      <div class="fit-set-head" style="grid-template-columns:${kind === "weighted" ? "36px 1fr 1fr 72px" : "36px 1fr 72px"}"><span>Set</span><span>${kind === "time" ? "Sec" : "Reps"}</span>${kind === "weighted" ? "<span>kg</span>" : ""}<span></span></div>
      ${sets.map((s, i) => `<div class="fit-set-row${s.done ? " done" : ""}${kind === "weighted" ? " has-weight" : ""}" style="grid-template-columns:${kind === "weighted" ? "36px 1fr 1fr 72px" : "36px 1fr 72px"}">
        <span class="fit-set-idx">${i + 1}</span>
        ${kind === "time"
          ? `<input type="number" min="0" class="fit-set-input" data-action="blurFitSetField" data-ex="${esc(ex.id)}" data-set="${i}" data-field="durationSec" value="${s.durationSec || ""}" placeholder="sec" />`
          : `<input type="number" min="0" class="fit-set-input" data-action="blurFitSetField" data-ex="${esc(ex.id)}" data-set="${i}" data-field="reps" value="${s.reps || ""}" placeholder="reps" />`}
        ${kind === "weighted" ? `<input type="number" min="0" step="0.5" class="fit-set-input" data-action="blurFitSetField" data-ex="${esc(ex.id)}" data-set="${i}" data-field="weightKg" value="${s.weightKg || ""}" placeholder="kg" />` : ""}
        <button type="button" class="btn xs${s.done ? " ghost" : ""}" data-action="toggleFitSetDone" data-ex="${esc(ex.id)}" data-set="${i}">${s.done ? "✓" : "Done"}</button>
      </div>`).join("")}
      <button type="button" class="btn ghost xs" data-action="addFitSet" data-ex="${esc(ex.id)}">+ set</button>
    </div>` : "";

  return `<div class="fit-ex-block${done ? " done" : ""}${o.active ? " active" : ""}">
    <div class="fit-ex-head">
      <span class="fit-ex-name">${esc(ex.name)}</span>
      ${done ? C.tag("done", "good") : ""}
    </div>
    <div class="fit-ex-meta">${esc(ex.sets || ex.targetSets || Store.parseSetsCount(ex.sets))} sets × ${kind === "time" ? "time" : esc(ex.reps || ex.targetReps || "—")}${ex.note ? ` · ${esc(ex.note)}` : ""}</div>
    ${setsHtml}
    ${o.interactive ? `
    <div class="fit-ex-sets" style="margin-top:10px">
      <button type="button" class="btn ghost xs" data-action="toggleFitEx" data-id="${esc(ex.id)}">${ex.skipped ? "Unskip" : "Skip exercise"}</button>
    </div>` : `
    <div class="fit-ex-actions">
      <button type="button" class="btn ghost xs" data-action="editFitExercise" data-rid="${esc(o.routineId || "")}" data-id="${esc(ex.id)}">Edit</button>
      <button type="button" class="icon-btn" data-action="delFitExercise" data-rid="${esc(o.routineId || "")}" data-id="${esc(ex.id)}">✕</button>
    </div>`}
  </div>`;
};

C.openModal = function (title, bodyHtml, footerHtml) {
  const root = document.getElementById("modalRoot");
  if (!root) return;
  root.innerHTML = `<div class="modal-backdrop" data-action="closeModal"></div>
    <div class="modal-panel" role="dialog" aria-modal="true">
      <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-action="closeModal" aria-label="Close">✕</button></div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ""}
    </div>`;
  root.classList.remove("hidden");
  const first = root.querySelector("input,select,textarea,button");
  if (first) first.focus();
};

C.closeModal = function () {
  const root = document.getElementById("modalRoot");
  if (root) { root.innerHTML = ""; root.classList.add("hidden"); }
};
