/* Life OS — iCalendar import/export (Phase 4). */
const ICS = (() => {
  function pad(n) { return String(n).padStart(2, "0"); }

  function toIcsDate(dateStr, timeStr) {
    const d = (dateStr || todayStr()).replace(/-/g, "");
    if (!timeStr) return d;
    const [h, m] = timeStr.split(":");
    return d + "T" + pad(h || "0") + pad(m || "0") + "00";
  }

  function exportICS(events) {
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//L LifeOS//EN",
      "CALSCALE:GREGORIAN",
    ];
    (events || []).forEach((ev) => {
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + (ev.id || uid()) + "@l-lifeos");
      lines.push("DTSTAMP:" + toIcsDate(todayStr(), "12:00"));
      if (ev.start) lines.push("DTSTART:" + toIcsDate(ev.date || ev.start, ev.start));
      if (ev.end) lines.push("DTEND:" + toIcsDate(ev.date || ev.end, ev.end));
      else if (ev.date) lines.push("DTSTART;VALUE=DATE:" + (ev.date || "").replace(/-/g, ""));
      lines.push("SUMMARY:" + String(ev.title || ev.text || "Event").replace(/[,;\\]/g, " "));
      if (ev.note) lines.push("DESCRIPTION:" + String(ev.note).replace(/\n/g, "\\n"));
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  }

  function parseICS(text) {
    const out = [];
    const blocks = String(text || "").split("BEGIN:VEVENT");
    blocks.slice(1).forEach((block) => {
      const get = (key) => {
        const m = block.match(new RegExp("^" + key + "[^:]*:(.+)$", "m"));
        return m ? m[1].trim() : "";
      };
      const sum = get("SUMMARY");
      if (!sum) return;
      let date = todayStr();
      const dt = get("DTSTART");
      if (dt.length === 8) date = dt.slice(0, 4) + "-" + dt.slice(4, 6) + "-" + dt.slice(6, 8);
      else if (dt.includes("T")) date = dt.slice(0, 4) + "-" + dt.slice(4, 6) + "-" + dt.slice(6, 8);
      out.push({ id: uid(), title: sum, date, note: get("DESCRIPTION").replace(/\\n/g, "\n"), start: "", end: "" });
    });
    return out;
  }

  function allEventsFromState(s) {
    const ev = (s.events || []).slice();
    (s.reminders || []).forEach((r) => {
      if (r.kind === "once" && r.date) ev.push({ id: r.id, title: r.text, date: r.date, note: r.note || "" });
    });
    (s.milestones || []).forEach((m) => {
      if (m.date) ev.push({ id: m.id, title: m.title, date: m.date, note: m.note || "" });
    });
    return ev;
  }

  return { exportICS, parseICS, allEventsFromState };
})();
