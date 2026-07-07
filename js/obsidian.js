/* Obsidian deep links — vault + per-area workflow pages */
const Obsidian = (() => {
  function settings() {
    const st = (typeof Store !== "undefined" && Store.get().settings) || {};
    return st.obsidian || { vault: "", workflows: {} };
  }

  function open(path, vault) {
    if (!path) return false;
    const p = String(path).replace(/\\/g, "/");
    const v = vault || settings().vault || "";
    try {
      const url = v
        ? `obsidian://open?vault=${encodeURIComponent(v)}&file=${encodeURIComponent(p)}`
        : `obsidian://open?path=${encodeURIComponent(p)}`;
      window.open(url);
      return true;
    } catch (_) {
      return false;
    }
  }

  function workflowPath(key) {
    const wf = settings().workflows || {};
    return wf[key] || "";
  }

  function workflowBtn(key, label) {
    const path = workflowPath(key);
    if (!path) return "";
    const lbl = label || "Obsidian";
    return `<button type="button" class="btn ghost xs obsidian-link" data-action="openObsidianWorkflow" data-key="${esc(key)}" title="${esc(path)}">📓 ${esc(lbl)}</button>`;
  }

  function fieldInput(id, value, placeholder) {
    return `<input type="text" id="${esc(id)}" value="${esc(value || "")}" placeholder="${esc(placeholder || "Folder/Note.md")}" />`;
  }

  return { settings, open, workflowPath, workflowBtn, fieldInput };
})();
