/* L — live JSON on disk (File System Access API or Tauri backup folder).
   IndexedDB remains a fast cache; folder is source of truth when configured. */
const LocalFiles = (() => {
  const LIVE_FILE = "l-os-live.json";
  const FETCH_PATH = "data/l-os-live.json";
  const HANDLE_DB = "lifeOS.fs";
  const HANDLE_KEY = "dirHandle";
  const LS_MONTH = "los.monthlyBackup";

  let dirHandle = null;
  let saveTimer = null;
  let folderLabel = null;
  let lastAppliedTs = 0;
  let lastWrittenTs = 0;

  function supported() {
    return !!(typeof window !== "undefined" && window.showDirectoryPicker);
  }

  function payloadTimestamp(payload) {
    if (!payload) return 0;
    const t = payload.exportedAt || (payload.hot && payload.hot.meta && payload.hot.meta.stateUpdatedAt);
    const n = Date.parse(t || 0);
    return isNaN(n) ? 0 : n;
  }

  function currentMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  async function openMetaDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(HANDLE_DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function persistHandle(handle) {
    const db = await openMetaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(handle, HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function restoreHandle() {
    try {
      const db = await openMetaDB();
      const handle = await new Promise((resolve, reject) => {
        const tx = db.transaction("kv", "readonly");
        const r = tx.objectStore("kv").get(HANDLE_KEY);
        r.onsuccess = () => resolve(r.result || null);
        r.onerror = () => reject(r.error);
      });
      if (!handle) return null;
      let perm = await handle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") perm = await handle.requestPermission({ mode: "readwrite" });
      if (perm !== "granted") return null;
      dirHandle = handle;
      folderLabel = handle.name;
      return handle;
    } catch (e) {
      console.warn("LocalFiles: could not restore folder handle", e);
      return null;
    }
  }

  async function writeToHandle(handle, relPath, text) {
    const parts = relPath.split("/").filter(Boolean);
    const fileName = parts.pop();
    let dir = handle;
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
    const fh = await dir.getFileHandle(fileName, { create: true });
    const w = await fh.createWritable();
    await w.write(text);
    await w.close();
  }

  async function readFromHandle(handle, relPath) {
    const parts = relPath.split("/").filter(Boolean);
    const fileName = parts.pop();
    let dir = handle;
    for (const p of parts) dir = await dir.getDirectoryHandle(p);
    const fh = await dir.getFileHandle(fileName);
    const file = await fh.getFile();
    return file.text();
  }

  async function fetchBundledLive() {
    if (typeof location === "undefined" || !location.protocol.startsWith("http")) return null;
    try {
      const r = await fetch(FETCH_PATH, { cache: "no-store" });
      if (!r.ok) return null;
      const data = JSON.parse(await r.text());
      return data && data.format === "l-os-v2" ? data : null;
    } catch (_) {
      return null;
    }
  }

  async function readFsLive() {
    if (!dirHandle) return null;
    try {
      const raw = await readFromHandle(dirHandle, LIVE_FILE);
      const data = JSON.parse(raw);
      return data && data.format === "l-os-v2" ? data : null;
    } catch (_) {
      return null;
    }
  }

  async function readDesktopLive() {
    if (typeof Desktop === "undefined" || !Desktop.isDesktop() || !Desktop.readLiveFile) return null;
    try {
      const raw = await Desktop.readLiveFile();
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && data.format === "l-os-v2" ? data : null;
    } catch (_) {
      return null;
    }
  }

  async function loadLivePayload() {
    const sources = await Promise.all([readFsLive(), readDesktopLive(), fetchBundledLive()]);
    let best = null;
    let bestTs = 0;
    sources.forEach((p) => {
      const ts = payloadTimestamp(p);
      if (p && ts >= bestTs) { best = p; bestTs = ts; }
    });
    return best;
  }

  function markApplied(payload) {
    lastAppliedTs = payloadTimestamp(payload);
  }

  async function writeLive(payload) {
    const text = JSON.stringify(payload, null, 2);
    lastWrittenTs = payloadTimestamp(payload) || Date.now();
    let ok = false;
    if (dirHandle) {
      try {
        await writeToHandle(dirHandle, LIVE_FILE, text);
        ok = true;
      } catch (e) {
        console.warn("LocalFiles: write failed", e);
      }
    }
    if (typeof Desktop !== "undefined" && Desktop.isDesktop() && Desktop.writeLiveFile) {
      try {
        if (await Desktop.writeLiveFile(text)) ok = true;
      } catch (e) {
        console.warn("LocalFiles: desktop write failed", e);
      }
    }
    return ok;
  }

  async function maybeMonthlyBackup(payload) {
    const month = currentMonth();
    if (localStorage.getItem(LS_MONTH) === month) return false;
    const text = JSON.stringify(payload, null, 2);
    const name = `backups/l-os-backup-${month}.json`;
    let ok = false;
    if (dirHandle) {
      try {
        await writeToHandle(dirHandle, name, text);
        ok = true;
      } catch (e) {
        console.warn("LocalFiles: monthly backup failed", e);
      }
    }
    if (typeof Desktop !== "undefined" && Desktop.isDesktop() && Desktop.writeMonthlyBackup) {
      try {
        if (await Desktop.writeMonthlyBackup(text, month)) ok = true;
      } catch (e) {
        console.warn("LocalFiles: desktop monthly backup failed", e);
      }
    }
    if (ok) {
      localStorage.setItem(LS_MONTH, month);
      if (typeof Store !== "undefined") {
        Store.update((s) => {
          s.settings.localFiles = Object.assign({}, s.settings.localFiles || {}, {
            lastMonthlyBackup: month,
          });
        });
      }
    }
    return ok;
  }

  function schedulePersist(payload) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      await writeLive(payload);
      await maybeMonthlyBackup(payload);
    }, 1500);
  }

  async function pickFolder() {
    if (typeof Desktop !== "undefined" && Desktop.isDesktop() && Desktop.pickBackupFolder) {
      const p = await Desktop.pickBackupFolder();
      if (p) {
        folderLabel = p.split(/[/\\]/).pop() || p;
        if (typeof Store !== "undefined") {
          Store.update((s) => {
            s.settings.localFiles = Object.assign({}, s.settings.localFiles || {}, {
              folderLabel: folderLabel,
              folderPath: p,
            });
          });
        }
        return p;
      }
      return null;
    }
    if (!supported()) return null;
    const handle = await window.showDirectoryPicker({ mode: "readwrite" });
    dirHandle = handle;
    folderLabel = handle.name;
    await persistHandle(handle);
    if (typeof Store !== "undefined") {
      Store.update((s) => {
        s.settings.localFiles = Object.assign({}, s.settings.localFiles || {}, {
          folderLabel: folderLabel,
        });
      });
    }
    return folderLabel;
  }

  async function init() {
    await restoreHandle();
    if (!folderLabel && typeof Store !== "undefined") {
      const lf = (Store.get().settings || {}).localFiles || {};
      folderLabel = lf.folderLabel || lf.folderPath || null;
    }
    if (typeof Desktop !== "undefined" && Desktop.isDesktop() && Desktop.init) {
      await Desktop.init();
      if (Desktop.backupPath) folderLabel = Desktop.backupPath.split(/[/\\]/).pop() || Desktop.backupPath;
    }
    return status();
  }

  function status() {
    const month = currentMonth();
    const backed = localStorage.getItem(LS_MONTH) === month
      || ((typeof Store !== "undefined" && Store.get().settings.localFiles || {}).lastMonthlyBackup === month);
    return {
      supported: supported() || (typeof Desktop !== "undefined" && Desktop.isDesktop()),
      connected: !!(dirHandle || (typeof Desktop !== "undefined" && Desktop.isDesktop() && Desktop.backupPath)),
      folderLabel: folderLabel || null,
      liveFile: LIVE_FILE,
      monthlyDue: !backed,
      lastMonthlyBackup: localStorage.getItem(LS_MONTH) || null,
      lastAppliedTs,
      lastWrittenTs,
    };
  }

  function syncStatusLabel() {
    const st = status();
    if (!st.supported) return "Not supported in this browser";
    if (!st.connected) return "Choose a shared folder to sync";
    return "Active — watching " + LIVE_FILE;
  }

  return {
    supported,
    init,
    pickFolder,
    loadLivePayload,
    schedulePersist,
    writeLive,
    maybeMonthlyBackup,
    markApplied,
    status,
    syncStatusLabel,
  };
})();
