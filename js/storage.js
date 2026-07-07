/* Life OS — StorageAdapter: IndexedDB primary, localStorage fallback.
   All persistence goes through here so sync (Phase 2) can plug in later. */
const Storage = (() => {
  const DB_NAME = "lifeOS";
  const DB_VER = 1;
  const KEY_STATE = "lifeOS.v1";
  const KEY_SNAPS = "lifeOS.snapshots";
  const KEY_CANVAS = "lifeOS.canvas";
  const KEY_COLD = "lifeOS.cold";
  const KEY_DAILY = "lifeOS.dailyLog";
  const KEY_MIGRATED = "lifeOS.storageMigrated";

  let _useIdb = typeof indexedDB !== "undefined";
  let _db = null;

  function lsGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }

  function lsSet(key, val) {
    localStorage.setItem(key, val);
  }

  function lsRemove(key) {
    try { localStorage.removeItem(key); } catch (_) {}
  }

  /* Tiny theme mirror so index.html can paint the right theme before async load. */
  function mirrorTheme(stateObj) {
    try {
      const theme = (stateObj && stateObj.settings && stateObj.settings.theme) || "matte";
      localStorage.setItem("lifeOS.theme", theme);
    } catch (_) {}
  }

  function openDB() {
    if (_db) return Promise.resolve(_db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
      };
      req.onsuccess = () => { _db = req.result; resolve(_db); };
      req.onerror = () => reject(req.error);
    });
  }

  function idbGet(key) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readonly");
      const req = tx.objectStore("kv").get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    }));
  }

  function idbSet(key, val) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }

  function idbDel(key) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }

  async function migrateFromLocalStorage() {
    if (lsGet(KEY_MIGRATED)) return;
    const stateRaw = lsGet(KEY_STATE);
    const snapRaw = lsGet(KEY_SNAPS);
    if (!_useIdb) {
      if (stateRaw || snapRaw) lsSet(KEY_MIGRATED, "local");
      return;
    }
    try {
      if (stateRaw) await idbSet(KEY_STATE, stateRaw);
      if (snapRaw) await idbSet(KEY_SNAPS, snapRaw);
      lsSet(KEY_MIGRATED, "idb");
    } catch (e) {
      console.warn("IndexedDB migration failed — staying on localStorage", e);
      _useIdb = false;
      lsSet(KEY_MIGRATED, "local");
    }
  }

  function parseState(raw) {
    if (!raw) return null;
    return JSON.parse(raw);
  }

  /* ----- sync API (Node tests, no IndexedDB) ----- */
  function loadStateSync() {
    return parseState(lsGet(KEY_STATE));
  }

  function saveStateSync(obj) {
    mirrorTheme(obj);
    lsSet(KEY_STATE, JSON.stringify(obj));
  }

  function loadSnapshotsSync() {
    try { return JSON.parse(lsGet(KEY_SNAPS) || "[]"); } catch (_) { return []; }
  }

  function saveSnapshotsSync(snaps) {
    lsSet(KEY_SNAPS, JSON.stringify(snaps));
  }

  /* ----- async API (browser) ----- */
  async function loadState() {
    await migrateFromLocalStorage();
    let raw = null;
    if (_useIdb) {
      try { raw = await idbGet(KEY_STATE); } catch (e) {
        console.warn("IndexedDB read failed", e);
        _useIdb = false;
      }
    }
    if (raw == null) raw = lsGet(KEY_STATE);
    return parseState(raw);
  }

  async function saveState(obj) {
    const raw = JSON.stringify(obj);
    mirrorTheme(obj);
    if (_useIdb) {
      try {
        await idbSet(KEY_STATE, raw);
        return;
      } catch (e) {
        console.warn("IndexedDB write failed, falling back to localStorage", e);
        _useIdb = false;
      }
    }
    try {
      lsSet(KEY_STATE, raw);
    } catch (e) {
      try {
        lsRemove(KEY_SNAPS);
        if (_useIdb) await idbDel(KEY_SNAPS).catch(() => {});
      } catch (_) {}
      lsSet(KEY_STATE, raw);
    }
  }

  async function loadSnapshots() {
    let raw = null;
    if (_useIdb) {
      try { raw = await idbGet(KEY_SNAPS); } catch (_) {}
    }
    if (raw == null) raw = lsGet(KEY_SNAPS);
    if (!raw) return [];
    try { return JSON.parse(raw); } catch (_) { return []; }
  }

  async function saveSnapshots(snaps) {
    const raw = JSON.stringify(snaps);
    if (_useIdb) {
      try {
        await idbSet(KEY_SNAPS, raw);
        return;
      } catch (e) {
        _useIdb = false;
      }
    }
    lsSet(KEY_SNAPS, raw);
  }

  async function loadKey(key) {
    await migrateFromLocalStorage();
    if (_useIdb) {
      try {
        const v = await idbGet(key);
        if (v != null) return v;
      } catch (e) {
        _useIdb = false;
      }
    }
    return lsGet(key);
  }

  async function saveKey(key, raw) {
    if (_useIdb) {
      try {
        await idbSet(key, raw);
        return;
      } catch (e) {
        _useIdb = false;
      }
    }
    lsSet(key, raw);
  }

  function loadKeySync(key) {
    return lsGet(key);
  }

  function saveKeySync(key, raw) {
    lsSet(key, raw);
  }

  async function init() {
    if (!_useIdb) {
      const loaded = loadStateSync();
      if (loaded) mirrorTheme(loaded);
      return loaded;
    }
    return Promise.race([
      loadState(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Storage timeout")), 12000)),
    ]).catch((e) => {
      console.warn("Storage init slow/failed, using defaults", e);
      _useIdb = false;
      return loadStateSync();
    });
  }

  return {
    init,
    saveState,
    saveStateSync,
    loadStateSync,
    loadSnapshots,
    saveSnapshots,
    loadSnapshotsSync,
    saveSnapshotsSync,
    isUsingIndexedDB: () => _useIdb,
    KEY_STATE,
    KEY_SNAPS,
    KEY_CANVAS,
    KEY_COLD,
    KEY_DAILY,
    loadKey,
    saveKey,
    loadKeySync,
    saveKeySync,
  };
})();
