/* Kill running L desktop process before release build (Windows file lock). */
const { spawnSync, execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

if (process.platform !== "win32") process.exit(0);

const ROOT = path.join(__dirname, "..");
const staleExe = path.join(ROOT, "src-tauri", "target", "release", "l-lifeos.exe");

function ps(script) {
  try {
    execSync(`powershell -NoProfile -Command "${script.replace(/"/g, '\\"')}"`, { stdio: "ignore" });
  } catch (_) {}
}

for (const name of ["l-lifeos", "L"]) {
  ps(`Get-Process -Name '${name}' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue`);
  spawnSync("taskkill", ["/F", "/IM", `${name}.exe`, "/T"], { stdio: "ignore", shell: true });
}

/* Stale zombie from old builds can lock target/release — new builds use target-build instead. */
if (fs.existsSync(staleExe)) {
  try {
    fs.unlinkSync(staleExe);
  } catch (_) {
    console.warn("Note: old src-tauri/target/release/l-lifeos.exe is locked (zombie process).");
    console.warn("      Builds now use src-tauri/target-build/. Reboot once to clear the stale lock.");
  }
}
