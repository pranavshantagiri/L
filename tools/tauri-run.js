/* Run Tauri CLI with Rust/cargo on PATH (Windows often installs cargo but omits PATH). */
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2);

if (!args.length) {
  console.error("Usage: node tools/tauri-run.js <dev|build|...>");
  process.exit(1);
}

const TAURI_CLI = path.join(ROOT, "node_modules", "@tauri-apps", "cli", "tauri.js");
if (!fs.existsSync(TAURI_CLI)) {
  console.error("Missing @tauri-apps/cli — run: npm install");
  process.exit(1);
}

function cargoBinDir() {
  return path.join(os.homedir(), ".cargo", "bin");
}

function ensureRustPath(env) {
  const bin = cargoBinDir();
  const cargo = process.platform === "win32" ? path.join(bin, "cargo.exe") : path.join(bin, "cargo");
  if (fs.existsSync(cargo)) {
    const sep = process.platform === "win32" ? ";" : ":";
    if (!(env.PATH || "").split(sep).some((p) => p.toLowerCase() === bin.toLowerCase())) {
      env.PATH = bin + sep + (env.PATH || "");
    }
    return true;
  }
  return false;
}

const env = { ...process.env };
const pathSep = process.platform === "win32" ? ";" : ":";
const nodeDir = path.dirname(process.execPath);
if (!(env.PATH || "").split(pathSep).some((p) => p.toLowerCase() === nodeDir.toLowerCase())) {
  env.PATH = nodeDir + pathSep + (env.PATH || "");
}
if (!ensureRustPath(env)) {
  console.error("");
  console.error("Rust/Cargo not found. Install from https://rustup.rs/ then reopen the terminal.");
  console.error("Expected cargo at:", path.join(cargoBinDir(), "cargo.exe"));
  console.error("");
  process.exit(1);
}

if (process.platform === "win32" && !env.CARGO_HTTP_CHECK_REVOKE) {
  env.CARGO_HTTP_CHECK_REVOKE = "false";
}

/* Always build outside target/release — avoids Windows lock on zombie l-lifeos.exe */
const cargoTarget = path.join(ROOT, "src-tauri", "target-build");
env.CARGO_TARGET_DIR = cargoTarget;

const result = spawnSync(process.execPath, [TAURI_CLI, ...args], {
  cwd: ROOT,
  stdio: "inherit",
  env,
});

process.exit(result.status === null ? 1 : result.status);
