/**
 * L — Daily Habit Tracker for Google Sheets (two-way)
 *
 * SETUP (one time):
 * 1. Open your Google Sheet → Extensions → Apps Script → paste this file → Save.
 * 2. Run setupSheets once (authorize).
 * 3. Deploy → New deployment → Web app — Execute as: Me, Who has access: Anyone.
 * 4. Copy the /exec URL into L → Settings → Google Sheets habits.
 * 5. Optional: Script property HABIT_SECRET (same as L settings).
 *
 * REDEPLOY after updating this file: Deploy → Manage deployments → Edit → New version → Deploy.
 *
 * Endpoints:
 * - GET  ?action=pull&secret=…  → L pulls sheet data
 * - POST payload JSON           → L pushes data (action: sync)
 *
 * Tabs: Daily Log, Habits, Summary
 */

const LOG_SHEET = "Daily Log";
const CATALOG_SHEET = "Habits";
const SUMMARY_SHEET = "Summary";

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, LOG_SHEET, ["Date"]);
  ensureSheet_(ss, CATALOG_SHEET, ["ID", "Label", "Category", "Type"]);
  ensureSheet_(ss, SUMMARY_SHEET, ["Metric", "Value"]);
  SpreadsheetApp.flush();
}

function doPost(e) {
  try {
    const raw = (e && e.parameter && e.parameter.payload) || "{}";
    const data = JSON.parse(raw);
    if (!checkSecret_(data.secret)) {
      return jsonOut_({ ok: false, error: "Invalid secret" });
    }
    if (data.action === "pull") {
      const pulled = buildPullPayload_();
      return jsonOut_({ ok: true, action: "pull", ...pulled });
    }
    const result = syncPayload_(data);
    return jsonOut_(result);
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.action === "pull") {
      if (!checkSecret_(p.secret || "")) {
        return jsonOut_({ ok: false, error: "Invalid secret" });
      }
      const pulled = buildPullPayload_();
      return jsonOut_({ ok: true, action: "pull", ...pulled });
    }
    return jsonOut_({
      ok: true,
      message: "L habit sync. GET ?action=pull or POST with payload JSON.",
      sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function checkSecret_(provided) {
  const secret = PropertiesService.getScriptProperties().getProperty("HABIT_SECRET") || "";
  return !secret || secret === provided;
}

function buildPullPayload_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  setupSheets();
  const catSh = ss.getSheetByName(CATALOG_SHEET);
  const logSh = ss.getSheetByName(LOG_SHEET);
  const catalog = readCatalog_(catSh);
  const days = readLogDays_(logSh, catalog);
  return {
    exportedAt: new Date().toISOString(),
    sheetUrl: ss.getUrl(),
    catalog: catalog,
    days: days,
  };
}

function readCatalog_(catSh) {
  if (!catSh) return [];
  const rows = catSh.getDataRange().getValues();
  const catalog = [];
  for (let i = 1; i < rows.length; i++) {
    const id = String(rows[i][0] || "").trim();
    if (!id) continue;
    catalog.push({
      id: id,
      label: String(rows[i][1] || "").trim(),
      category: String(rows[i][2] || "").trim(),
      type: String(rows[i][3] || "").trim(),
    });
  }
  return catalog;
}

function readLogDays_(logSh, catalog) {
  if (!logSh) return [];
  const data = logSh.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0].map(function (h) { return String(h || "").trim(); });
  const labelToId = {};
  catalog.forEach(function (c) { labelToId[c.label] = c.id; });

  const days = [];
  for (let r = 1; r < data.length; r++) {
    const date = String(data[r][0] || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const values = {};
    for (let c = 1; c < headers.length; c++) {
      const label = headers[c];
      const id = labelToId[label];
      if (!id) continue;
      values[id] = parseCellIn_(data[r][c]);
    }
    days.push({ date: date, values: values });
  }
  return days;
}

function parseCellIn_(v) {
  if (v === true) return true;
  if (v === false) return false;
  const s = String(v == null ? "" : v).trim();
  if (s === "TRUE" || s === "true") return true;
  if (s === "FALSE" || s === "false") return false;
  if (s === "") return "";
  if (!isNaN(Number(s)) && s !== "") return Number(s);
  return s;
}

function syncPayload_(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  setupSheets();
  const catalog = data.catalog || [];
  const days = data.days || [];

  writeCatalog_(ss, catalog);
  writeLog_(ss, catalog, days);
  writeSummary_(ss, catalog, days);

  return {
    ok: true,
    action: "push",
    message: "Updated " + days.length + " day(s), " + catalog.length + " column(s)",
    sheetUrl: ss.getUrl(),
  };
}

function writeCatalog_(ss, catalog) {
  const sh = ss.getSheetByName(CATALOG_SHEET);
  sh.clear();
  sh.getRange(1, 1, 1, 4).setValues([["ID", "Label", "Category", "Type"]]).setFontWeight("bold");
  if (!catalog.length) return;
  const rows = catalog.map(function (c) { return [c.id, c.label, c.category, c.type]; });
  sh.getRange(2, 1, 1 + rows.length, 4).setValues(rows);
  sh.autoResizeColumns(1, 4);
}

function writeLog_(ss, catalog, days) {
  const sh = ss.getSheetByName(LOG_SHEET);
  const headers = ["Date"].concat(catalog.map(function (c) { return c.label; }));
  sh.clear();
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
  sh.setFrozenRows(1);
  if (!days.length) return;

  const rows = days.map(function (day) {
    const vals = day.values || {};
    return [day.date].concat(catalog.map(function (c) { return formatCell_(vals[c.id]); }));
  });
  sh.getRange(2, 1, 1 + rows.length, headers.length).setValues(rows);

  const lastCol = headers.length;
  const lastRow = 1 + rows.length;
  if (lastRow > 1 && lastCol > 1) {
    const range = sh.getRange(2, 2, lastRow, lastCol);
    range.setHorizontalAlignment("center");
    const rule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("TRUE")
      .setBackground("#c6efce")
      .setRanges([range])
      .build();
    const rule2 = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("FALSE")
      .setBackground("#ffc7ce")
      .setRanges([range])
      .build();
    sh.setConditionalFormatRules([rule, rule2]);
  }
  sh.autoResizeColumns(1, Math.min(headers.length, 12));
}

function writeSummary_(ss, catalog, days) {
  const sh = ss.getSheetByName(SUMMARY_SHEET);
  sh.clear();
  const checkCols = catalog.filter(function (c) {
    return c.type === "check" || c.type === "check-conditional";
  });
  const recent = days.slice(-7);
  let totalChecks = 0;
  let doneChecks = 0;
  recent.forEach(function (day) {
    const vals = day.values || {};
    checkCols.forEach(function (c) {
      const v = vals[c.id];
      if (v === true || v === false) {
        totalChecks++;
        if (v === true) doneChecks++;
      }
    });
  });
  const pct = totalChecks ? Math.round((doneChecks / totalChecks) * 100) : 0;
  sh.getRange(1, 1, 5, 2).setValues([
    ["Metric", "Value"],
    ["Days synced", days.length],
    ["7-day check completion", pct + "%"],
    ["Last push from L", new Date().toISOString()],
    ["Two-way", "Edit Daily Log cells → Sync in L to pull back"],
  ]);
  sh.getRange(1, 1, 1, 2).setFontWeight("bold");
  sh.autoResizeColumns(1, 2);
}

function formatCell_(v) {
  if (v === true) return "TRUE";
  if (v === false) return "FALSE";
  if (v === "" || v == null) return "";
  return String(v);
}

function ensureSheet_(ss, name, headerRow) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (headerRow && headerRow.length) {
    sh.getRange(1, 1, 1, headerRow.length).setValues([headerRow]).setFontWeight("bold");
  }
  return sh;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
