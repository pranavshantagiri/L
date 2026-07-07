/* Start static dev server for Tauri — sync www, wait until port is up, keep running. */
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PORT = 1420;

require("./copy-www.js");

function ping() {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${PORT}/index.html`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

async function waitReady(maxMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    if (await ping()) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const child = spawn(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["serve", ".", "-p", String(PORT), "--no-port-switching"],
  { cwd: ROOT, stdio: "inherit", shell: true }
);

child.on("error", (err) => {
  console.error("Dev server failed:", err.message);
  process.exit(1);
});

waitReady().then((ok) => {
  if (!ok) {
    console.error(`Dev server did not respond on http://127.0.0.1:${PORT}`);
    child.kill();
    process.exit(1);
  }
  console.log(`L dev server ready → http://127.0.0.1:${PORT}`);
});

child.on("exit", (code) => process.exit(code || 0));
process.on("SIGINT", () => { child.kill(); process.exit(0); });
process.on("SIGTERM", () => { child.kill(); process.exit(0); });
