/* Google Sheets habit sync — two-way: L ↔ Sheet.
   Pull: sheet edits → L daily log. Push: L → sheet matrix.
   Setup: tools/google-sheets/Code.gs deployed as web app (Anyone). */
const SheetsSync = (() => {
  let _timer = null;
  let _skipNextSchedule = false;

  function settings() {
    const st = (Store.get().settings || {}).habitSheets || {};
    return {
      enabled: !!st.enabled,
      webhookUrl: (st.webhookUrl || "").trim(),
      secret: (st.secret || "").trim(),
      sheetUrl: (st.sheetUrl || "").trim(),
      autoSync: st.autoSync !== false,
      twoWay: st.twoWay !== false,
      pullOnStart: st.pullOnStart !== false,
      lastSync: st.lastSync || null,
      lastPull: st.lastPull || null,
      lastError: st.lastError || null,
    };
  }

  function saveMeta(patch) {
    _skipNextSchedule = true;
    Store.update((s) => {
      s.settings = s.settings || {};
      s.settings.habitSheets = Object.assign({}, settings(), patch);
    });
  }

  function ensureDayLog(s, date) {
    if (!s.dailyLog[date]) {
      s.dailyLog[date] = {
        checks: {}, proteinG: 0, steps: 0, workoutId: null, fluteMin: 0,
        mood: 0, sleepHours: 0, calories: 0, tabletTaken: false, focusKey: null,
        calisthenics: [false, false, false], calisthenicsWarmup: {}, ruleCounts: {}, top3: ["", "", ""],
      };
    }
    const log = s.dailyLog[date];
    if (!log.checks) log.checks = {};
    if (!log.ruleCounts) log.ruleCounts = {};
    if (!log.remindersDone) log.remindersDone = {};
    return log;
  }

  /** Every column the sheet can track — habits, reminders, trackers, daily targets, metrics. */
  function dailyCatalog() {
    const items = [];
    const seen = new Set();
    const add = (id, label, category, type) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      items.push({ id, label: label || id, category, type });
    };

    Store.checklist().forEach((c) => add(`habit:${c.id}`, c.label, "Habit", "check"));

    (Store.get().reminders || []).forEach((r) => {
      const kind = r.kind || "once";
      if (kind === "once") return;
      add(`reminder:${r.id}`, r.text, "Reminder", kind === "daily" ? "check" : "check-conditional");
    });

    (Store.get().trackers || []).filter((t) => t.type === "habit").forEach((t) =>
      add(`tracker:${t.id}`, t.name, "Tracker", "check"));

    Store.ensureCountRules().filter((r) => r.period === "daily").forEach((r) =>
      add(`rule:${r.id}`, r.label, "Target", "count"));

    add("metric:steps", "Steps", "Metric", "number");
    add("metric:protein", "Protein (g)", "Metric", "number");
    add("metric:mood", "Mood", "Metric", "number");
    add("metric:checklist_score", "Checklist done", "Metric", "fraction");

    return items;
  }

  function valueForItem(item, date) {
    const log = Store.get().dailyLog[date] || {};
    const checks = log.checks || {};
    const id = item.id;

    if (id.startsWith("habit:")) return !!checks[id.slice(6)];

    if (id.startsWith("reminder:")) {
      const rid = id.slice(9);
      const due = Store.remindersDueOn(date).some((r) => r.id === rid);
      if (!due) return "";
      return !!Store.reminderDone(rid, date);
    }

    if (id.startsWith("tracker:")) {
      const tid = id.slice(8);
      const t = (Store.get().trackers || []).find((x) => x.id === tid);
      return t ? !!t.entries[date] : "";
    }

    if (id.startsWith("rule:")) {
      const rid = id.slice(5);
      const rule = Store.ensureCountRules().find((r) => r.id === rid);
      if (!rule || !Store.countRuleAppliesToday(rule, date)) return "";
      const p = Store.countRuleProgress(rule, date);
      return `${p.current}/${p.target}`;
    }

    if (id === "metric:steps") return log.steps || 0;
    if (id === "metric:protein") return log.proteinG || 0;
    if (id === "metric:mood") return log.mood || "";
    if (id === "metric:checklist_score") {
      const total = Store.checklist().length || 1;
      const done = Store.checklist().filter((c) => checks[c.id]).length;
      return `${done}/${total}`;
    }
    return "";
  }

  function rowForDate(date) {
    const catalog = dailyCatalog();
    const values = {};
    let done = 0;
    let applicable = 0;
    catalog.forEach((item) => {
      const v = valueForItem(item, date);
      values[item.id] = v;
      if (item.type === "check" || item.type === "check-conditional") {
        if (v === true || v === false) {
          applicable++;
          if (v === true) done++;
        }
      }
    });
    return { date, values, done, applicable };
  }

  function daysToSync(maxDays = 120) {
    const dates = Object.keys(Store.get().dailyLog || {}).sort();
    const today = todayStr();
    const set = new Set(dates);
    set.add(today);
    const start = dateStr(new Date(Date.now() - maxDays * 86400000));
    return [...set].filter((d) => d >= start).sort();
  }

  function buildPayload() {
    const dates = daysToSync();
    return {
      action: "sync",
      secret: settings().secret,
      exportedAt: new Date().toISOString(),
      catalog: dailyCatalog(),
      days: dates.map((d) => rowForDate(d)),
    };
  }

  function parseSheetCell(v) {
    if (v === true) return { kind: "bool", value: true };
    if (v === false) return { kind: "bool", value: false };
    const s = String(v == null ? "" : v).trim();
    if (s === "TRUE" || s === "true") return { kind: "bool", value: true };
    if (s === "FALSE" || s === "false") return { kind: "bool", value: false };
    if (s === "") return { kind: "empty" };
    const n = parseFloat(s);
    if (!isNaN(n) && /^-?\d+(\.\d+)?$/.test(s)) return { kind: "number", value: n };
    return { kind: "text", value: s };
  }

  /** Apply sheet rows into L. Sheet wins for non-empty cells; today's habits stay if L edited since last sync. */
  function mergePulledData(pulled) {
    if (!pulled || !Array.isArray(pulled.days) || !pulled.days.length) {
      return { applied: 0, skipped: 0, days: 0 };
    }
    const cfg = settings();
    const lastSync = Date.parse(cfg.lastSync || 0);
    const localUpdated = Date.parse((Store.get().meta && Store.get().meta.stateUpdatedAt) || 0);
    const lWinsToday = localUpdated > lastSync;
    const today = todayStr();
    let applied = 0;
    let skipped = 0;

    Store.update((s) => {
      pulled.days.forEach((day) => {
        const skipTodayHabits = lWinsToday && day.date === today;
        const log = ensureDayLog(s, day.date);
        Object.entries(day.values || {}).forEach(([id, raw]) => {
          const cell = parseSheetCell(raw);
          if (cell.kind === "empty") return;

          if (skipTodayHabits && id.startsWith("habit:")) {
            skipped++;
            return;
          }

          if (id.startsWith("habit:") && cell.kind === "bool") {
            log.checks[id.slice(6)] = cell.value;
            applied++;
          } else if (id.startsWith("reminder:") && cell.kind === "bool") {
            log.remindersDone[id.slice(9)] = cell.value;
            applied++;
          } else if (id.startsWith("tracker:") && cell.kind === "bool") {
            const tid = id.slice(8);
            const t = (s.trackers || []).find((x) => x.id === tid);
            if (t) {
              t.entries = t.entries || {};
              t.entries[day.date] = cell.value;
              applied++;
            }
          } else if (id.startsWith("rule:")) {
            const val = cell.kind === "text" ? cell.value : String(cell.value);
            const m = val.match(/^(\d+)\s*\/\s*(\d+)$/);
            if (m) {
              log.ruleCounts[id.slice(5)] = +m[1];
              applied++;
            }
          } else if (id === "metric:steps" && cell.kind === "number") {
            log.steps = cell.value;
            applied++;
          } else if (id === "metric:protein" && cell.kind === "number") {
            log.proteinG = cell.value;
            applied++;
          } else if (id === "metric:mood" && cell.kind === "number") {
            log.mood = cell.value;
            applied++;
          }
        });
      });
    });

    return { applied, skipped, days: pulled.days.length };
  }

  function pullUrl() {
    const cfg = settings();
    const base = cfg.webhookUrl;
    const sep = base.includes("?") ? "&" : "?";
    let url = `${base}${sep}action=pull`;
    if (cfg.secret) url += `&secret=${encodeURIComponent(cfg.secret)}`;
    return url;
  }

  async function parseResponse(res) {
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch (_) { data = { ok: res.ok, message: text.slice(0, 300) }; }
    return data;
  }

  async function pullFromSheet() {
    const cfg = settings();
    if (!cfg.webhookUrl) {
      return { ok: false, error: "Add your Google Apps Script web app URL in Settings first." };
    }
    try {
      const res = await fetch(pullUrl());
      const data = await parseResponse(res);
      if (!res.ok || data.ok === false) {
        const err = data.error || data.message || `HTTP ${res.status}`;
        saveMeta({ lastError: err });
        return { ok: false, error: err };
      }
      if (data.sheetUrl && !cfg.sheetUrl) saveMeta({ sheetUrl: data.sheetUrl });
      const merge = mergePulledData(data);
      saveMeta({
        lastPull: new Date().toISOString(),
        lastError: null,
      });
      return {
        ok: true,
        merged: merge.applied,
        skipped: merge.skipped,
        days: merge.days,
        message: `Pulled ${merge.days} day(s) · ${merge.applied} cell(s) applied` +
          (merge.skipped ? ` · ${merge.skipped} skipped (L wins today)` : ""),
      };
    } catch (e) {
      const err = e.message || String(e);
      saveMeta({ lastError: err });
      return { ok: false, error: err };
    }
  }

  async function pushToSheet() {
    const cfg = settings();
    const payload = buildPayload();
    const res = await fetch(cfg.webhookUrl, {
      method: "POST",
      body: new URLSearchParams({ payload: JSON.stringify(payload) }),
    });
    const data = await parseResponse(res);
    if (!res.ok || data.ok === false) {
      const err = data.error || data.message || `HTTP ${res.status}`;
      return { ok: false, error: err };
    }
    if (data.sheetUrl && !cfg.sheetUrl) saveMeta({ sheetUrl: data.sheetUrl });
    return {
      ok: true,
      message: data.message || "Pushed to Google Sheet",
    };
  }

  function sheetValue(v) {
    if (v === true) return "TRUE";
    if (v === false) return "FALSE";
    if (v === "" || v == null) return "";
    return String(v);
  }

  function exportCSV() {
    const catalog = dailyCatalog();
    const dates = daysToSync();
    const headers = ["Date"].concat(catalog.map((c) => c.label));
    const rows = dates.map((date) => {
      const row = rowForDate(date);
      return [date].concat(catalog.map((c) => sheetValue(row.values[c.id])));
    });
    const escape = (cell) => {
      const str = String(cell ?? "");
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    return [headers, ...rows].map((r) => r.map(escape).join(",")).join("\n");
  }

  /** Two-way: pull sheet → merge → push L. One-way: push only. */
  async function syncNow() {
    const cfg = settings();
    if (!cfg.webhookUrl) {
      return { ok: false, error: "Add your Google Apps Script web app URL in Settings first." };
    }
    try {
      let pullMsg = "";
      if (cfg.twoWay) {
        const pull = await pullFromSheet();
        if (!pull.ok) return pull;
        pullMsg = pull.message || "";
      }
      const push = await pushToSheet();
      if (!push.ok) {
        saveMeta({ lastError: push.error, lastSync: new Date().toISOString() });
        return push;
      }
      const message = cfg.twoWay
        ? `${pullMsg} · ${push.message}`
        : push.message;
      saveMeta({ lastError: null, lastSync: new Date().toISOString() });
      return { ok: true, message, twoWay: cfg.twoWay };
    } catch (e) {
      const err = e.message || String(e);
      saveMeta({ lastError: err, lastSync: new Date().toISOString() });
      return { ok: false, error: err };
    }
  }

  function scheduleSync() {
    if (_skipNextSchedule) { _skipNextSchedule = false; return; }
    const cfg = settings();
    if (!cfg.enabled || !cfg.autoSync || !cfg.webhookUrl) return;
    clearTimeout(_timer);
    _timer = setTimeout(() => {
      syncNow().then((r) => {
        if (!r.ok && typeof C !== "undefined" && C.toast) C.toast("Sheet sync failed: " + r.error);
        else if (r.ok && r.twoWay && typeof render === "function") {
          try { render(typeof current !== "undefined" ? current : "today"); } catch (_) {}
        }
      });
    }, 2500);
  }

  function statusLabel() {
    const cfg = settings();
    if (!cfg.enabled) return "Not connected";
    if (cfg.lastError) return "Error — " + cfg.lastError.slice(0, 50);
    const mode = cfg.twoWay ? "Two-way" : "Push only";
    if (cfg.lastSync) return `${mode} · synced ${prettyDate(cfg.lastSync.slice(0, 10))}`;
    return `${mode} · ready`;
  }

  return {
    settings, saveMeta, dailyCatalog, rowForDate, buildPayload, exportCSV,
    pullFromSheet, pushToSheet, syncNow, scheduleSync, statusLabel, mergePulledData,
  };
})();
