/* Life OS — Tauri desktop bridge (Phase 1). No-op in browser/PWA. */
const Desktop = (() => {
  let backupPath = null;
  let saveTimer = null;

  function tauri() {
    return (typeof window !== "undefined" && window.__TAURI__) ? window.__TAURI__ : null;
  }

  function isDesktop() { return !!tauri(); }

  async function invoke(cmd, args) {
    const t = tauri();
    if (!t || !t.core || !t.core.invoke) return null;
    return t.core.invoke(cmd, args || {});
  }

  async function init() {
    if (!isDesktop()) return;
    try {
      backupPath = await invoke("get_backup_path");
      const unlisten = await tauri().event.listen("quick-capture", () => {
        if (typeof Actions !== "undefined" && Actions.quickCapture) Actions.quickCapture();
        else if (typeof App !== "undefined" && App.render) App.render("inbox");
      });
      void unlisten;
      if (typeof syncReminderSnapshotToDesktop === "function") {
        await syncReminderSnapshotToDesktop();
      }
      const s = (typeof Store !== "undefined" && Store.get()) ? Store.get().settings : {};
      if (s.desktopAutostart) {
        try { await invoke("enable_autostart"); } catch (_) {}
      }
    } catch (e) { console.warn("Desktop init", e); }
  }

  async function pickBackupFolder() {
    const p = await invoke("pick_backup_folder");
    if (p) backupPath = p;
    return p;
  }

  async function writeBackup(json) {
    if (!isDesktop()) return false;
    return !!(await invoke("write_backup", { content: json }));
  }

  async function readLiveFile() {
    if (!isDesktop()) return null;
    return await invoke("read_live_file");
  }

  async function writeLiveFile(json) {
    if (!isDesktop()) return false;
    return !!(await invoke("write_live_file", { content: json }));
  }

  async function writeMonthlyBackup(json, month) {
    if (!isDesktop()) return false;
    return !!(await invoke("write_monthly_backup", { content: json, month: month || "" }));
  }

  async function showNotification(title, body) {
    if (isDesktop()) {
      try { await invoke("show_native_notification", { title, body: body || "" }); return; } catch (_) {}
    }
    if (typeof notify === "function") notify(title, body);
  }

  async function toggleWidgetWindow() {
    if (!isDesktop()) return null;
    try { return await invoke("toggle_widget_window"); } catch (e) { console.warn("Widget window", e); return null; }
  }

  async function syncReminders(snapshot) {
    if (!isDesktop()) return false;
    try {
      await invoke("sync_reminder_snapshot", { json: JSON.stringify(snapshot || { notifications: false, reminders: [] }) });
      return true;
    } catch (e) {
      console.warn("sync_reminder_snapshot", e);
      return false;
    }
  }

  async function setAutostart(enabled) {
    if (!isDesktop()) return false;
    try {
      if (enabled) await invoke("enable_autostart");
      else await invoke("disable_autostart");
      if (typeof Store !== "undefined") {
        Store.update((s) => { s.settings.desktopAutostart = !!enabled; });
      }
      return true;
    } catch (e) {
      console.warn("autostart", e);
      return false;
    }
  }

  async function getAutostart() {
    if (!isDesktop()) return false;
    try { return !!(await invoke("is_autostart_enabled")); } catch (_) { return false; }
  }

  async function checkForUpdates() {
    if (!isDesktop()) return "Desktop only";
    try { return await invoke("check_for_updates"); } catch (e) { return String(e.message || e); }
  }

  function scheduleBackup(stateObj) {
    if (!isDesktop() || !backupPath) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const text = JSON.stringify(stateObj, null, 2);
      writeLiveFile(text).catch(() => {});
      writeBackup(text).catch(() => {});
    }, 2000);
  }

  return {
    isDesktop, init, pickBackupFolder, writeBackup, readLiveFile, writeLiveFile, writeMonthlyBackup,
    showNotification, scheduleBackup,
    toggleWidgetWindow, syncReminders, setAutostart, getAutostart, checkForUpdates,
    get backupPath() { return backupPath; },
  };
})();
