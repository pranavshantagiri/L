/* Local audit trail — who did what, when (device-only log, capped). */
const Audit = (() => {
  const MAX = 200;

  function log(action, detail) {
    if (typeof Store === "undefined" || !Store.update) return;
    const at = new Date().toISOString();
    const entry = { id: uid(), at, action, detail: String(detail || "") };
    Store.update((s) => {
      s.meta = s.meta || {};
      s.meta.auditLog = s.meta.auditLog || [];
      s.meta.auditLog.unshift(entry);
      if (s.meta.auditLog.length > MAX) s.meta.auditLog.length = MAX;
    });
    return entry;
  }

  function recent(n) {
    const s = (typeof Store !== "undefined" && Store.get()) ? Store.get() : {};
    return ((s.meta && s.meta.auditLog) || []).slice(0, n || 50);
  }

  return { log, recent, MAX };
})();
