/* Google Sheets + Drive sync — two-way full app mirror.
   IndexedDB stays local & fast; l-os-sync.json in Google Drive mirrors everything
   (calendar blocks, habits, tasks, settings) across browsers/devices. */
const SheetsSync = (() => {
  let _timer = null;
  let _skipNextSchedule = false;
  let _syncing = false;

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

  function remoteTimestamp(payload) {
    if (!payload) return 0;
    return Date.parse(payload.exportedAt || 0)
      || Date.parse((payload.hot && payload.hot.meta && payload.hot.meta.stateUpdatedAt) || 0)
      || 0;
  }

  function applyRemoteStateIfNewer(remote) {
    if (!remote || remote.format !== "l-os-v2" || !remote.hot) {
      return { applied: false, reason: "no cloud copy yet" };
    }
    const remoteTs = remoteTimestamp(remote);
    const localTs = Date.parse((Store.get().meta && Store.get().meta.stateUpdatedAt) || 0) || 0;
    if (remoteTs <= localTs) {
      return { applied: false, reason: "local newer", localTs, remoteTs };
    }
    _skipNextSchedule = true;
    Store.replaceValidated(remote);
    return { applied: true, remoteTs };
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
    catalog.forEach((item) => { values[item.id] = valueForItem(item, date); });
    return { date, values };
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
      state: typeof Store.exportPayload === "function" ? Store.exportPayload() : null,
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

  function mergePulledHabits(pulled) {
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
          if (skipTodayHabits && id.startsWith("habit:")) { skipped++; return; }

          if (id.startsWith("habit:") && cell.kind === "bool") {
            log.checks[id.slice(6)] = cell.value; applied++;
          } else if (id.startsWith("reminder:") && cell.kind === "bool") {
            log.remindersDone[id.slice(9)] = cell.value; applied++;
          } else if (id.startsWith("tracker:") && cell.kind === "bool") {
            const t = (s.trackers || []).find((x) => x.id === id.slice(8));
            if (t) { t.entries = t.entries || {}; t.entries[day.date] = cell.value; applied++; }
          } else if (id.startsWith("rule:")) {
            const val = cell.kind === "text" ? cell.value : String(cell.value);
            const m = val.match(/^(\d+)\s*\/\s*(\d+)$/);
            if (m) { log.ruleCounts[id.slice(5)] = +m[1]; applied++; }
          } else if (id === "metric:steps" && cell.kind === "number") {
            log.steps = cell.value; applied++;
          } else if (id === "metric:protein" && cell.kind === "number") {
            log.proteinG = cell.value; applied++;
          } else if (id === "metric:mood" && cell.kind === "number") {
            log.mood = cell.value; applied++;
          }
        });
      });
    });

    return { applied, skipped, days: pulled.days.length };
  }

  function apiUrl(action) {
    const cfg = settings();
    const sep = cfg.webhookUrl.includes("?") ? "&" : "?";
    let url = `${cfg.webhookUrl}${sep}action=${action}`;
    if (cfg.secret) url += `&secret=${encodeURIComponent(cfg.secret)}`;
    return url;
  }

  async function parseResponse(res) {
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch (_) { data = { ok: res.ok, message: text.slice(0, 300) }; }
    return data;
  }

  async function pullFullState() {
    const cfg = settings();
    if (!cfg.webhookUrl) {
      return { ok: false, error: "Add your Google Apps Script web app URL in Settings first." };
    }
    try {
      const res = await fetch(apiUrl("state"));
      const data = await parseResponse(res);
      if (!res.ok || data.ok === false) {
        const err = data.error || data.message || `HTTP ${res.status}`;
        return { ok: false, error: err };
      }
      const result = applyRemoteStateIfNewer(data.state);
      if (data.sheetUrl && !cfg.sheetUrl) saveMeta({ sheetUrl: data.sheetUrl });
      return {
        ok: true,
        applied: result.applied,
        message: result.applied
          ? "Full app restored (calendar, tasks, habits…)"
          : (result.reason === "no cloud copy yet" ? "No cloud copy yet — push first" : "App already up to date"),
      };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  async function pullHabitMatrix() {
    const cfg = settings();
    if (!cfg.webhookUrl) {
      return { ok: false, error: "Add your Google Apps Script web app URL in Settings first." };
    }
    try {
      const res = await fetch(apiUrl("pull"));
      const data = await parseResponse(res);
      if (!res.ok || data.ok === false) {
        const err = data.error || data.message || `HTTP ${res.status}`;
        saveMeta({ lastError: err });
        return { ok: false, error: err };
      }
      const merge = mergePulledHabits(data);
      saveMeta({ lastPull: new Date().toISOString(), lastError: null });
      return {
        ok: true,
        merged: merge.applied,
        message: merge.applied
          ? `Habit sheet: ${merge.applied} cell(s) applied`
          : "Habit sheet: nothing new",
      };
    } catch (e) {
      const err = e.message || String(e);
      saveMeta({ lastError: err });
      return { ok: false, error: err };
    }
  }

  async function pullFromSheet() {
    const state = await pullFullState();
    if (!state.ok) return state;
    const habits = await pullHabitMatrix();
    if (!habits.ok) return habits;
    return {
      ok: true,
      message: [state.message, habits.message].filter(Boolean).join(" · "),
    };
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
      return { ok: false, error: data.error || data.message || `HTTP ${res.status}` };
    }
    if (data.sheetUrl && !cfg.sheetUrl) saveMeta({ sheetUrl: data.sheetUrl });
    return { ok: true, message: data.message || "Pushed to Google (Drive + sheet)" };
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

  /** Two-way: pull full app + habit sheet → push everything. */
  async function syncNow() {
    if (_syncing) return { ok: false, error: "Sync already in progress" };
    const cfg = settings();
    if (!cfg.webhookUrl) {
      return { ok: false, error: "Add your Google Apps Script web app URL in Settings first." };
    }
    _syncing = true;
    _skipNextSchedule = true;
    try {
      const parts = [];
      if (cfg.twoWay) {
        const statePull = await pullFullState();
        if (!statePull.ok) return statePull;
        if (statePull.message) parts.push(statePull.message);
        const habitPull = await pullHabitMatrix();
        if (!habitPull.ok) return habitPull;
        if (habitPull.message) parts.push(habitPull.message);
      }
      const push = await pushToSheet();
      if (!push.ok) {
        saveMeta({ lastError: push.error, lastSync: new Date().toISOString() });
        return push;
      }
      parts.push(push.message);
      saveMeta({ lastError: null, lastSync: new Date().toISOString() });
      return { ok: true, message: parts.join(" · "), twoWay: cfg.twoWay, stateApplied: true };
    } catch (e) {
      const err = e.message || String(e);
      saveMeta({ lastError: err });
      return { ok: false, error: err };
    } finally {
      _syncing = false;
    }
  }

  function scheduleSync() {
    if (_skipNextSchedule) { _skipNextSchedule = false; return; }
    if (_syncing) return;
    const cfg = settings();
    if (!cfg.enabled || !cfg.autoSync || !cfg.webhookUrl) return;
    clearTimeout(_timer);
    _timer = setTimeout(() => {
      syncNow().then((r) => {
        if (!r.ok && typeof C !== "undefined" && C.toast) C.toast("Sync failed: " + r.error);
        else if (r.ok && typeof render === "function") {
          try { render(typeof current !== "undefined" ? current : "today"); } catch (_) {}
        }
      });
    }, 2000);
  }

  function statusLabel() {
    const cfg = settings();
    if (!cfg.enabled) return "Not connected";
    if (cfg.lastError) return "Error — " + cfg.lastError.slice(0, 50);
    const mode = cfg.twoWay ? "Two-way · Drive mirror" : "Push only";
    if (cfg.lastSync) return `${mode} · ${prettyDate(cfg.lastSync.slice(0, 10))}`;
    return `${mode} · ready`;
  }

  return {
    settings, saveMeta, dailyCatalog, rowForDate, buildPayload, exportCSV,
    pullFromSheet, pullFullState, pushToSheet, syncNow, scheduleSync, statusLabel,
  };
})();
