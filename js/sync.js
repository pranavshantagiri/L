/* Life OS — PocketBase sync (Phase 2). Local-first; optional E2E-encrypted cloud backup. */
const Sync = (() => {
  const QUEUE_KEY = "lifeOS.syncQueue";
  const AUTH_KEY = "lifeOS.syncAuth";
  let token = null;
  let userId = null;
  let pushTimer = null;
  let pushing = false;
  let encPassphrase = null; /* session only — never persisted */

  function cfg() {
    const s = (typeof Store !== "undefined" && Store.get()) ? Store.get().settings : {};
    return Object.assign({
      enabled: false, url: "", email: "", lastSync: 0, status: "offline",
      encryptionEnabled: true, encryptionSalt: "",
      pullOnStart: false,
    }, s.sync || {});
  }

  function saveCfg(patch) {
    Store.update((s) => {
      s.settings.sync = Object.assign(cfg(), patch);
    });
  }

  function base() {
    return (cfg().url || "").replace(/\/$/, "");
  }

  function setEncryptionPassphrase(p) { encPassphrase = p || null; }
  function getEncryptionPassphrase() { return encPassphrase; }

  function ensureEncryptionSalt() {
    const c = cfg();
    if (c.encryptionSalt) return c.encryptionSalt;
    if (typeof SyncCrypto === "undefined") return "";
    const salt = SyncCrypto.randomSalt();
    saveCfg({ encryptionSalt: salt, encryptionEnabled: true });
    return salt;
  }

  async function wrapPayload(jsonStr) {
    const c = cfg();
    if (!c.encryptionEnabled || typeof SyncCrypto === "undefined") return jsonStr;
    if (!encPassphrase) throw new Error("Enter your sync encryption passphrase in Settings");
    const salt = ensureEncryptionSalt();
    return SyncCrypto.encrypt(jsonStr, encPassphrase, salt);
  }

  async function unwrapPayload(dataStr) {
    if (typeof SyncCrypto !== "undefined" && SyncCrypto.isEncrypted(dataStr)) {
      if (!encPassphrase) throw new Error("Remote data is encrypted — enter sync encryption passphrase");
      return SyncCrypto.decrypt(dataStr, encPassphrase);
    }
    if (typeof SyncCrypto !== "undefined" && SyncCrypto.isLegacyPlainState(dataStr)) {
      if (typeof Audit !== "undefined") Audit.log("sync.legacy_pull", "Pulled unencrypted cloud payload");
      return dataStr;
    }
    return dataStr;
  }

  function saveAuth() {
    try {
      if (token && userId) {
        localStorage.setItem(AUTH_KEY, JSON.stringify({ token, userId, savedAt: Date.now() }));
      } else {
        localStorage.removeItem(AUTH_KEY);
      }
    } catch (_) {}
  }

  function loadAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return;
      const a = JSON.parse(raw);
      if (a && a.token && a.userId) {
        token = a.token;
        userId = a.userId;
      }
    } catch (_) {}
  }

  async function api(path, opts = {}) {
    const url = base() + path;
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (token) headers.Authorization = token;
    const res = await fetch(url, Object.assign({}, opts, { headers }));
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = { raw: text }; }
    if (!res.ok) throw new Error((data && data.message) || res.statusText || "Sync request failed");
    return data;
  }

  async function refreshAuth() {
    if (!token) return false;
    try {
      const data = await api("/api/collections/users/auth-refresh", { method: "POST" });
      if (data && data.token) {
        token = data.token;
        if (data.record && data.record.id) userId = data.record.id;
        saveAuth();
        saveCfg({ status: "online" });
        return true;
      }
    } catch (_) {
      token = null;
      userId = null;
      saveAuth();
      saveCfg({ status: "offline" });
    }
    return false;
  }

  async function init() {
    loadAuth();
    const c = cfg();
    if (!c.enabled || !c.url || !token) return { ok: false, reason: "not configured" };
    const ok = await refreshAuth();
    if (ok) flushQueue().catch(() => {});
    return { ok };
  }

  async function login(email, password) {
    const c = cfg();
    if (!c.url) throw new Error("Set sync server URL first");
    const data = await api("/api/collections/users/auth-with-password", {
      method: "POST",
      body: JSON.stringify({ identity: email, password }),
    });
    token = data.token;
    userId = data.record && data.record.id;
    saveAuth();
    saveCfg({ email, status: "online", lastSync: Date.now() });
    if (typeof Audit !== "undefined") Audit.log("sync.login", email);
    return { ok: true, userId };
  }

  function logout() {
    token = null;
    userId = null;
    encPassphrase = null;
    saveAuth();
    saveCfg({ status: "offline" });
    if (typeof Audit !== "undefined") Audit.log("sync.logout", "");
  }

  async function pushState(force) {
    if (!token || !userId) throw new Error("Log in to sync first");
    const payload = typeof Store.exportPayload === "function"
      ? Store.exportPayload()
      : { format: "l-os-v1", ...Store.get() };
    const jsonStr = JSON.stringify(payload);
    const wrapped = await wrapPayload(jsonStr);
    const updatedAt = new Date().toISOString();
    const encrypted = cfg().encryptionEnabled && typeof SyncCrypto !== "undefined";
    const existing = await api(`/api/collections/l_state/records?filter=${encodeURIComponent(`userId="${userId}"`)}&perPage=1`);
    const rec = existing.items && existing.items[0];
    const body = { data: wrapped, updatedAt };
    if (rec) {
      await api(`/api/collections/l_state/records/${rec.id}`, { method: "PATCH", body: JSON.stringify(body) });
    } else {
      await api("/api/collections/l_state/records", {
        method: "POST",
        body: JSON.stringify(Object.assign({ userId }, body)),
      });
    }
    saveCfg({ lastSync: Date.now(), status: "synced", lastPushedAt: updatedAt });
    saveQueue([]);
    if (typeof Audit !== "undefined") Audit.log("sync.push", encrypted ? "encrypted" : "plaintext");
    return { ok: true, updatedAt };
  }

  async function pullState(opts) {
    const o = opts || {};
    if (!token || !userId) throw new Error("Log in to sync first");
    const existing = await api(`/api/collections/l_state/records?filter=${encodeURIComponent(`userId="${userId}"`)}&sort=-updatedAt&perPage=1`);
    const rec = existing.items && existing.items[0];
    if (!rec || !rec.data) return { ok: false, reason: "No remote data" };

    const localAt = (Store.get().meta && Store.get().meta.stateUpdatedAt) || "";
    const remoteAt = rec.updatedAt || "";
    if (!o.force && localAt && remoteAt && new Date(localAt) > new Date(remoteAt)) {
      return {
        ok: false,
        conflict: true,
        reason: "Local data is newer than cloud",
        localAt,
        remoteAt,
      };
    }

    const plain = await unwrapPayload(rec.data);
    const data = JSON.parse(plain);
    Store.replaceValidated(data);
    saveCfg({ lastSync: Date.now(), status: "synced", lastPulledAt: remoteAt });
    if (typeof Audit !== "undefined") Audit.log("sync.pull", remoteAt);
    return { ok: true, remoteAt };
  }

  async function syncNow() {
    const c = cfg();
    if (!c.enabled || !c.url) return { ok: false, reason: "Sync disabled" };
    if (!token) {
      const restored = await refreshAuth();
      if (!restored) return { ok: false, reason: "Log in to sync" };
    }
    try {
      await pushState();
      return { ok: true };
    } catch (e) {
      saveQueue(loadQueue().concat([{ at: Date.now(), err: String(e.message) }]).slice(-20));
      saveCfg({ status: "error" });
      if (typeof Audit !== "undefined") Audit.log("sync.error", e.message);
      throw e;
    }
  }

  function loadQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch (_) { return []; }
  }
  function saveQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }

  function queuePush() {
    saveQueue(loadQueue().concat([{ at: Date.now(), action: "push" }]).slice(-50));
  }

  function schedulePush() {
    const c = cfg();
    if (!c.enabled || !c.url || !token) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      if (pushing) return;
      pushing = true;
      pushState()
        .catch(() => { queuePush(); saveCfg({ status: "error" }); })
        .finally(() => { pushing = false; });
    }, 4000);
  }

  async function flushQueue() {
    const q = loadQueue();
    if (!q.length || !token) return;
    await syncNow();
  }

  function bindLifecycle() {
    if (typeof document !== "undefined" && document.addEventListener) {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") flushQueue().catch(() => {});
      });
    }
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("online", () => flushQueue().catch(() => {}));
    }
  }

  bindLifecycle();

  return {
    cfg, saveCfg, login, logout, pushState, pullState, syncNow, schedulePush, flushQueue, init,
    queuePush, setEncryptionPassphrase, getEncryptionPassphrase, ensureEncryptionSalt,
    get status() { return cfg().status; },
    get loggedIn() { return !!token; },
    get userId() { return userId; },
  };
})();
