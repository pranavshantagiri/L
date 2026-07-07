/* Life OS — small utilities (loaded first; used by store.js) */

function pad2(n) { return String(n).padStart(2, "0"); }

function dateStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function todayStr() { return dateStr(new Date()); }

function prettyDate(s) {
  try {
    const d = new Date(s + "T00:00:00");
    return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  } catch (e) { return s; }
}

function todayWeekday() {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
}

function weekdayForDate(s) {
  try {
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(s + "T12:00:00").getDay()];
  } catch (_) { return todayWeekday(); }
}

/* "YYYY-MM" for a given date (defaults to now) */
function monthOf(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

/* add n months to a "YYYY-MM" string -> "YYYY-MM" */
function addMonths(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, (m - 1) + n, 1);
  return monthOf(d);
}

/* "YYYY-MM" -> "Mon YYYY" */
function prettyMonth(ym) {
  try {
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short", year: "numeric" });
  } catch (e) { return ym; }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* seconds -> "HH:MM:SS" (for a live stopwatch) */
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

/* seconds -> compact "1h 23m" / "12m" / "45s" (for totals & logs) */
function fmtDur(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return `${sec}s`;
}

/* weekday index -> short name */
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function weekdayName(i) { return WEEKDAYS[i] || ""; }

/* compact relative time from a ms timestamp, e.g. "just now", "5m ago", "2h ago" */
function timeAgo(ts) {
  if (!ts) return "never";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return Math.round(s / 60) + "m ago";
  if (s < 86400) return Math.round(s / 3600) + "h ago";
  return Math.round(s / 86400) + "d ago";
}

/* format a number as money with a currency symbol + thousands separators */
function fmtMoney(n, sym = "₹") {
  const v = +n || 0;
  const neg = v < 0;
  const s = Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
  return `${neg ? "-" : ""}${sym}${s}`;
}

/* Monday-of-week date string for a given date */
function nextDateForWeekday(wd, from = todayStr()) {
  const d = new Date(from + "T12:00:00");
  for (let i = 0; i < 8; i++) {
    if (d.getDay() === +wd) return dateStr(d);
    d.setDate(d.getDate() + 1);
  }
  return from;
}

function weekStart(d = new Date()) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // 0 = Monday
  x.setDate(x.getDate() - day);
  return x;
}

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

/* Hash a password for local-only lock screens (SHA-256 + per-lock salt).
   Not server-grade auth — it keeps casual snoopers out of sensitive sections on a shared device. */
async function hashPassword(password, existingSalt) {
  const salt = existingSalt || uid();
  if (!password) return { hash: "", salt };
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const enc = new TextEncoder();
    const buf = await crypto.subtle.digest("SHA-256", enc.encode(salt + "\0" + password));
    const hash = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    return { hash, salt };
  }
  /* fallback when SubtleCrypto unavailable (very old env) */
  let h = 0;
  const s = salt + password;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return { hash: "f" + Math.abs(h).toString(16), salt };
}

async function verifyPasswordHash(password, salt, expectedHash) {
  if (!expectedHash) return false;
  const { hash } = await hashPassword(password, salt);
  return hash === expectedHash;
}

/* Validate an imported L backup before replacing live state. */
function validateImport(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, error: "Backup must be a JSON object" };
  }
  if (data.format === "l-os-v2") {
    if (!data.hot || typeof data.hot !== "object" || Array.isArray(data.hot)) {
      return { ok: false, error: "v2 backup missing hot object" };
    }
    if (data.dailyLog != null && (typeof data.dailyLog !== "object" || Array.isArray(data.dailyLog))) {
      return { ok: false, error: "dailyLog must be an object" };
    }
    return validateImport(data.hot);
  }
  const arrayKeys = [
    "customTasks", "goals", "ideas", "reviews", "reminders", "events",
    "strengthLog", "strengthPRLog", "bodyWeightLog", "dsaLog", "opportunities", "inbox", "followUps", "milestones",
    "customSections", "notes", "resources", "trackers", "documents",
    "codingLanguages", "dsaWeekPlan", "planEntries", "customProjects", "skillSessions",
  ];
  for (const k of arrayKeys) {
    if (k in data && data[k] != null && !Array.isArray(data[k])) {
      return { ok: false, error: `"${k}" must be an array` };
    }
  }
  const objectKeys = ["dailyLog", "finance", "settings", "curriculum", "academics", "coding", "nutrition", "self", "meta"];
  for (const k of objectKeys) {
    if (k in data && data[k] != null && (typeof data[k] !== "object" || Array.isArray(data[k]))) {
      return { ok: false, error: `"${k}" must be an object` };
    }
  }
  if (data.finance && data.finance.txns && !Array.isArray(data.finance.txns)) {
    return { ok: false, error: "finance.txns must be an array" };
  }
  return { ok: true };
}

/* Priority + color helpers for tasks and habit tiles */
const PRIORITY = { HIGH: 1, MED: 2, LOW: 3 };

function safeCssColor(c) {
  const s = String(c ?? "").trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  return "";
}

const PRIORITY_ICONS = { 1: "\u26A1", 2: "\u25C6", 3: "\u2193" };

function priorityInfo(p) {
  const n = +p || PRIORITY.MED;
  if (n === PRIORITY.HIGH) return { n, text: "High", cls: "prio-high", key: "high" };
  if (n === PRIORITY.LOW) return { n, text: "Low", cls: "prio-low", key: "low" };
  return { n: PRIORITY.MED, text: "Med", cls: "prio-med", key: "med" };
}

function priorityIcon(p) {
  const n = +p || PRIORITY.MED;
  const icons = (typeof Store !== "undefined" && Store.get().settings && Store.get().settings.priorityIcons) || {};
  const info = priorityInfo(n);
  return icons[info.key] || PRIORITY_ICONS[n] || "\u25CF";
}

function priorityColor(p) {
  const info = priorityInfo(p);
  const st = (typeof Store !== "undefined" && Store.get().settings && Store.get().settings.colors) || {};
  return st[info.key] || (info.key === "high" ? "#fca5a5" : info.key === "low" ? "#93c5fd" : "#fcd34d");
}

function tileAccentStyle(color) {
  const c = safeCssColor(color);
  return c ? ` style="--tile-accent:${c}"` : "";
}

/* Allowlist URL schemes before putting a user value into an href/src.
   Blocks javascript:, data:text/html, vbscript:, etc. (script-injection vectors
   that matter once backups can be imported/shared). Returns "" if unsafe. */
function safeUrl(url) {
  const u = String(url ?? "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u) || /^mailto:/i.test(u)) return u; // explicit safe schemes
  if (/^\/\//.test(u)) return "https:" + u;                      // protocol-relative
  if (/^[a-z][a-z0-9+.\-]*:/i.test(u)) return "";                // any other scheme -> reject
  return u;                                                      // relative path / anchor
}

/* Escape user-entered text before injecting into innerHTML */
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
