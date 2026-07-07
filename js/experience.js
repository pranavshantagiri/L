/* Shared experience UI — path maps, card trays, detail sheets, motion helpers */
const Exp = (() => {
  const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

  function experienceOn(key, section) {
    if (typeof Store !== "undefined" && Store.experienceOn) return Store.experienceOn(key, section);
    return true;
  }

  function motionOn(section) { return experienceOn("motion", section); }

  function staggerStyle(i) {
    return motionOn() ? ` style="--i:${i}"` : "";
  }

  function pathMap(nodes, opts) {
    const o = opts || {};
    const section = o.section || "";
    const action = o.openAction || "openPathNode";
    const motion = motionOn(section);
    const sorted = (nodes || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!sorted.length) return C.empty(o.empty || "No path steps yet.");

    const dotFn = typeof Store !== "undefined" && Store.reminderDotHtml ? Store.reminderDotHtml : () => "";
    const statusLabel = (st) => {
      if (st === "current") return "Now";
      if (st === "mastered") return "Done";
      if (st === "available") return "Ready";
      return "";
    };

    const steps = sorted.map((n, i) => {
      const st = n.status || "locked";
      const icon = n.icon || "●";
      const dueLabel = n.dueDate && typeof prettyDate === "function" ? prettyDate(n.dueDate) : (n.dueDate || "");
      const mins = n.schedule && n.schedule.minutes ? `${n.schedule.minutes} min` : "";
      const lbl = statusLabel(st);
      const dot = dotFn(n.dueDate || n.remindDate);
      return `<button type="button" class="path-trail-step status-${st}${st === "current" ? " is-current" : ""}${motion ? " animate-in" : ""}"${staggerStyle(i)}
        style="--step-i:${i}"
        data-action="${action}" data-id="${esc(n.id)}" data-kind="${esc(o.kind || "node")}" title="${esc(n.title)}">
        <span class="path-trail-rail" aria-hidden="true">
          <span class="path-trail-marker">${icon}</span>
        </span>
        <span class="path-trail-content">
          <span class="path-trail-card">
            <span class="path-trail-card-head">
              ${n.phase ? `<span class="path-trail-day">${esc(n.phase)}</span>` : ""}
              ${lbl ? `<span class="path-trail-status">${lbl}</span>` : ""}
              ${dot}
            </span>
            <span class="path-trail-title">${esc(n.title)}</span>
            ${dueLabel || mins ? `<span class="path-trail-meta">${dueLabel ? esc(dueLabel) : ""}${dueLabel && mins ? " · " : ""}${mins ? esc(mins) : ""}</span>` : ""}
          </span>
        </span>
      </button>`;
    }).join("");

    return `<div class="path-trail-wrap${motion ? " motion-on" : ""}" data-section="${esc(section)}">
      <div class="path-trail">${steps}</div>
      <p class="path-trail-hint note">Tap any step to edit notes, schedule, and target date.</p>
    </div>`;
  }

  function cardTray(items, opts) {
    const o = opts || {};
    const section = o.section || "";
    const action = o.openAction || "openTrayCard";
    const motion = motionOn(section);
    if (!items || !items.length) return C.empty(o.empty || "Nothing here yet.");

    const cards = items.map((it, i) => {
      const grad = it.coverColor || it.color || "#2dd4bf";
      return `<button type="button" class="card-tray-item${motion ? " animate-in" : ""}"${staggerStyle(i)}
        data-action="${action}" data-id="${esc(it.id)}" data-kind="${esc(o.kind || "item")}"
        style="--card-accent:${safeCssColor(grad) || grad}">
        <div class="card-tray-cover">${it.icon ? `<span>${it.icon}</span>` : ""}</div>
        <div class="card-tray-body">
          <div class="card-tray-title">${esc(it.title || it.name)}</div>
          ${it.subtitle ? `<div class="card-tray-sub">${esc(it.subtitle)}</div>` : ""}
          ${it.badge ? `<span class="tag ${it.badgeVariant || ""}">${esc(it.badge)}</span>` : ""}
        </div>
      </button>`;
    }).join("");

    return `<div class="card-tray${motion ? " motion-on" : ""}" data-section="${esc(section)}">${cards}</div>`;
  }

  function dayPills(days, action, nodeId) {
    const set = new Set(days || []);
    return `<div class="day-pill-row">${DAY_LABELS.map((lbl, i) =>
      `<button type="button" class="day-pill${set.has(i) ? " active" : ""}"
        data-action="${action}" data-id="${esc(nodeId)}" data-day="${i}">${lbl}</button>`).join("")}</div>`;
  }

  function detailSheet(entity, opts) {
    const o = opts || {};
    if (!entity) return "";
    const section = o.section || "";
    const kind = o.kind || "node";
    const id = entity.id;
    const resources = entity.resources || [];
    const resList = resources.length ? resources.map((r) =>
      `<div class="list-item"><div class="main"><div class="t">${esc(r.title || r.type)}</div>
        <div class="d">${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : esc(r.text || "")}</div></div>
        <button class="icon-btn" data-action="delDetailResource" data-kind="${esc(kind)}" data-id="${esc(id)}" data-rid="${esc(r.id)}">✕</button></div>`).join("")
      : `<p class="note" style="margin:0">No resources yet.</p>`;

    const schedule = entity.schedule || { daysOfWeek: [], minutes: 20 };
    const scheduleBlock = o.showSchedule !== false ? `
      <h3>Schedule</h3>
      <p class="note">Which days to practice this topic</p>
      ${dayPills(schedule.daysOfWeek, o.scheduleAction || "togglePathDay", id)}
      <label class="field" style="margin-top:10px"><span>Session length (min)</span>
        <input type="number" id="detailMinutes" data-action="blurDetailMinutes" data-kind="${esc(kind)}" data-id="${esc(id)}"
          value="${schedule.minutes || 20}" min="5" max="180" /></label>` : "";

    return `<div class="detail-sheet-backdrop" data-action="closeDetailSheet"></div>
    <div class="detail-sheet panel" role="dialog" aria-modal="true">
      <div class="detail-sheet-head">
        <div>
          <span class="eyebrow">${esc(o.eyebrow || section)}</span>
          <h2>${esc(entity.title || entity.name)}</h2>
          ${entity.phase ? `<p class="d">${esc(entity.phase)}</p>` : ""}
        </div>
        <button type="button" class="icon-btn" data-action="closeDetailSheet" aria-label="Close">✕</button>
      </div>
      <div class="detail-sheet-body">
        ${o.heroActions || ""}
        <h3>Personal notes</h3>
        <textarea class="detail-notes" id="detailNotes" data-kind="${esc(kind)}" data-id="${esc(id)}"
          placeholder="Your notes, reminders, what worked…">${esc(entity.personalNotes || entity.notes || "")}</textarea>
        <h3>Resources</h3>
        <div class="row" style="margin-bottom:8px">
          <input type="text" id="detailResTitle" placeholder="Title" style="flex:1" />
          <input type="url" id="detailResUrl" placeholder="https://…" style="flex:2" />
          <button class="btn sm shrink" data-action="addDetailResource" data-kind="${esc(kind)}" data-id="${esc(id)}">Add</button>
        </div>
        <div class="list">${resList}</div>
        ${o.showDueDate !== false && (kind === "dsaNode" || kind === "fluteNode" || kind === "currTopic" || kind === "milestone") ? `
        <h3>Target date</h3>
        <div class="row" style="flex-wrap:wrap;gap:8px">
          <label class="field" style="margin:0"><span>Due</span>
            <input type="date" id="detailDueDate" data-action="blurDetailDueDate" data-kind="${esc(kind)}" data-id="${esc(id)}"
              value="${esc(entity.dueDate || "")}" /></label>
          <label class="field" style="margin:0"><span>Remind at</span>
            <input type="time" id="detailRemindTime" data-action="blurDetailRemindTime" data-kind="${esc(kind)}" data-id="${esc(id)}"
              value="${esc(entity.remindTime || "09:00")}" /></label>
        </div>` : ""}
        ${scheduleBlock}
      </div>
      <div class="detail-sheet-foot">
        ${o.footActions || ""}
        <button class="btn ghost" data-action="closeDetailSheet">Close</button>
      </div>
    </div>`;
  }

  function sectionBackdrop(view) {
    if (!experienceOn("webgl", view)) return "";
    return `<canvas id="gl-backdrop" class="gl-backdrop" data-view="${esc(view)}" aria-hidden="true"></canvas>`;
  }

  function wrap(section, html, extra) {
    return sectionBackdrop(section) + html + (extra || "");
  }

  function timelineRiver(items, opts) {
    const o = opts || {};
    const section = o.section || "";
    const motion = motionOn(section);
    if (!items || !items.length) return C.empty(o.empty || "No history yet.");
    const action = o.openAction || "openTimelineNode";
    return `<div class="timeline-river${motion ? " motion-on" : ""}" data-section="${esc(section)}">` +
      items.map((it, i) => {
        const dot = it.remindDot || "";
        const del = it.deleteAction ? `<button type="button" class="icon-btn timeline-del" data-action="${esc(it.deleteAction)}" data-id="${esc(it.id)}">✕</button>` : "";
        return `
      <div class="timeline-row">
        <button type="button" class="timeline-node${it.accent ? " accent" : ""}${it.done ? " done" : ""}"${staggerStyle(i)}
          data-action="${action}" data-id="${esc(it.id)}" data-date="${esc(it.date || "")}">
          <span class="timeline-dot"></span>
          <span class="timeline-body">
            <span class="timeline-date">${esc(it.dateLabel || it.date || "")}${dot}</span>
            <span class="timeline-title">${esc(it.title)}</span>
            ${it.subtitle ? `<span class="timeline-sub">${esc(it.subtitle)}</span>` : ""}
          </span>
        </button>${del}
      </div>`;
      }).join("") + `</div>`;
  }

  function pomodoroRing(pct, label, phase) {
    const p = clamp(Math.round(pct), 0, 100);
    const r = 54;
    const c = 2 * Math.PI * r;
    const offset = c - (p / 100) * c;
    return `<div class="pomodoro-ring" data-phase="${esc(phase || "work")}">
      <svg viewBox="0 0 120 120" width="148" height="148" aria-hidden="true">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--border)" stroke-width="8"/>
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--accent)" stroke-width="8"
          stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" stroke-linecap="round"
          class="pomodoro-ring-progress" transform="rotate(-90 60 60)" id="pomodoroRingArc"/>
      </svg>
      <div class="pomodoro-ring-label" id="focusClock">${esc(label || "25:00")}</div>
    </div>`;
  }

  function fileGrid(items, opts) {
    const o = opts || {};
    const section = o.section || "";
    const motion = motionOn(section);
    if (!items || !items.length) return C.empty(o.empty || "No files yet.");
    const dl = o.downloadAction || "downloadDoc";
    return `<div class="file-grid${motion ? " motion-on" : ""}">` +
      items.map((it, i) => {
        const icon = (it.mime || "").includes("pdf") ? "📄" : (it.mime || "").includes("image") ? "🖼" : "📁";
        return `<div class="file-grid-item${motion ? " animate-in" : ""}"${staggerStyle(i)}>
          <div class="file-grid-icon">${icon}</div>
          <div class="file-grid-body">
            <div class="file-grid-title">${esc(it.title)}</div>
            <div class="file-grid-sub">${esc(it.subtitle || "")}</div>
          </div>
          ${(it.data || it.blobId) ? `<button class="btn ghost xs" data-action="${dl}" data-id="${esc(it.id)}">↓</button>` : ""}
        </div>`;
      }).join("") + `</div>`;
  }

  function horizonTimeline(items, opts) {
    const o = opts || {};
    const section = o.section || "horizon";
    const motion = motionOn(section);
    if (!items || !items.length) return C.empty(o.empty || "Add milestones on the Horizon tab.");
    return `<div class="horizon-track${motion ? " motion-on" : ""}">` +
      items.map((it, i) => `
      <div class="horizon-node${it.accent ? " accent" : ""}" style="--layer:${i % 3}"${staggerStyle(i)}>
        <span class="horizon-dot"></span>
        <div class="horizon-label">${esc(it.title)}</div>
        ${it.subtitle ? `<div class="horizon-sub">${esc(it.subtitle)}</div>` : ""}
      </div>`).join("") + `</div>`;
  }

  return {
    experienceOn, motionOn, pathMap, cardTray, dayPills, detailSheet, sectionBackdrop, staggerStyle,
    wrap, timelineRiver, pomodoroRing, fileGrid, horizonTimeline,
  };
})();
