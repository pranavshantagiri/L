/* Copy web assets to www/ for Tauri production build (excludes node_modules, src-tauri). */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "www");

const ROOT_FILES = ["index.html", "widget.html", "styles.css", "styles-experience.css", "manifest.json", "sw.js"];
const COPY_DIRS = ["js", "assets", "presets"];

function cp(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyDir(relDir) {
  const srcRoot = path.join(ROOT, relDir);
  if (!fs.existsSync(srcRoot)) return;
  function walk(sub) {
    for (const name of fs.readdirSync(sub)) {
      const src = path.join(sub, name);
      const rel = path.relative(ROOT, src);
      const dest = path.join(OUT, rel);
      if (fs.statSync(src).isDirectory()) walk(src);
      else {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
      }
    }
  }
  walk(srcRoot);
}

if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const f of ROOT_FILES) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) cp(src, path.join(OUT, f));
}

for (const d of COPY_DIRS) copyDir(d);

/* Sanity check — fail build if critical scripts missing */
const required = [
  "js/app.js", "js/store.js", "js/views.js", "js/views.pages.js", "js/canvas.js",
  "js/blob-store.js", "js/presets.js", "js/reminder-bridge.js", "js/audit.js",
  "js/sync-crypto.js", "assets/logo.svg",
];
const missing = required.filter((f) => !fs.existsSync(path.join(OUT, f)));
if (missing.length) {
  console.error("copy-www missing required files:", missing.join(", "));
  process.exit(1);
}

console.log("Copied web assets to www/ (" + required.length + " critical files verified)");
