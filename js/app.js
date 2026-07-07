/* Life OS — app controller: routing, events, actions */
/* shared, non-persisted UI state (calendar mode/navigation) */
let UI = { calMode: "week", calMonth: null, calWeek: null, finTab: "overview", fitTab: "overview", fitRoutineId: null, fitChartExerciseId: null, fluteTab: "overview", cseTab: "dashboard", practiceKind: "dsa_problem", practiceFilter: "all", projTab: "home", projDetailId: null, projFocusId: null, aiTrackDraft: null, aiTrackPreview: "", oppTab: "pipeline", acadTab: "overview", journalTab: "today", goalsTab: "overview", inboxTab: "inbox", inboxTriageIdx: 0, currTab: "overview", ideasTab: "backlog", reviewsTab: "overview", reviewWizardStep: 0, focusTab: "overview", matrixTab: "overview", horizonTab: "overview", identityTab: "overview", remindersTab: "today", trackersTab: "overview", historyTab: "overview", coachTab: "chat", vaultTab: "overview", analyticsTab: "overview", documentsTab: "overview", kanbanTab: "overview", peopleTab: "overview", pipelineTab: "overview", nutriTab: "overview", resourcesTab: "overview", sectionsTab: "overview", canvasTab: "overview", reviewLevel: "weekly", sectionId: null, pageId: null, todayEditor: false, mealWeek: null, detailSheet: null };

const DOC_MAX_BYTES = 2 * 1024 * 1024;
const DOC_VAULT_MAX = 12 * 1024 * 1024;
const DOC_ALLOW_MIME = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "text/markdown"]);
const FIT_PHOTO_MAX = 104;
const COOL_SPOT_MAX = 400;

function parseJsonFromLlm(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  try { return JSON.parse(raw.trim()); } catch (e) {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try { return JSON.parse(raw.slice(start, end + 1)); } catch (e2) { /* fall through */ }
    }
    return null;
  }
}

function normalizeAiTrack(draft) {
  if (!draft || !draft.name) return null;
  return {
    id: uid(),
    name: String(draft.name).slice(0, 80),
    icon: draft.icon || "◆",
    startMonth: monthOf(),
    weeklyHours: Math.max(1, parseFloat(draft.weeklyHours) || 6),
    topics: (draft.topics || []).map((tp) => ({
      id: uid(),
      title: String(tp.title || tp.name || "Topic").slice(0, 120),
      detail: tp.detail || tp.description || "",
      done: false,
      subtopics: (tp.subtopics || []).map((st) => ({
        id: uid(),
        title: String(st.title || st.name || "Subtopic").slice(0, 120),
        hours: Math.max(0.5, parseFloat(st.hours) || 2),
        done: false,
      })),
    })),
  };
}

async function ollamaChat(messages) {
  const st = Store.get().settings || {};
  const base = (st.ollamaUrl || "http://127.0.0.1:11434").replace(/\/$/, "");
  const model = st.ollamaModel || "llama3.2";
  const res = await fetch(base + "/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, stream: false, messages }),
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const data = await res.json();
  return (data.message && data.message.content) || "";
}

let fitPhotoStream = null;

function stopFitPhotoCamera() {
  if (fitPhotoStream) {
    fitPhotoStream.getTracks().forEach((t) => t.stop());
    fitPhotoStream = null;
  }
}

function compressFitPhoto(dataUrl, maxW = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / (img.width || maxW));
      const w = Math.max(1, Math.round((img.width || maxW) * scale));
      const h = Math.max(1, Math.round((img.height || maxW) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = dataUrl;
  });
}

async function saveCoolSpotPhotoFromDataUrl(dataUrl) {
  try {
    const compressed = await compressFitPhoto(dataUrl);
    const b64 = String(compressed).split(",")[1] || "";
    const bytes = Math.round(b64.length * 0.75);
    if (bytes > DOC_MAX_BYTES) return C.toast("Photo too large — try a smaller image");
    const date = todayStr();
    const photoId = uid();
    const oldBlob = Store.coolSpotToday()?.blobId || null;
    let blobId = null;
    if (typeof BlobStore !== "undefined" && BlobStore.putDataUrl) {
      try {
        await BlobStore.putDataUrl(photoId, compressed);
        blobId = photoId;
      } catch (_) { /* fallback to inline */ }
    }
    Store.update((s) => {
      s.coolSpots = s.coolSpots || [];
      let spot = s.coolSpots.find((x) => x.date === date);
      if (!spot) {
        spot = { id: uid(), date, text: "", createdAt: new Date().toISOString() };
        s.coolSpots.unshift(spot);
      }
      spot.mime = "image/jpeg";
      spot.size = bytes;
      if (blobId) {
        spot.blobId = blobId;
        delete spot.data;
      } else {
        spot.data = b64;
        delete spot.blobId;
      }
      spot.updatedAt = new Date().toISOString();
      if (s.coolSpots.length > COOL_SPOT_MAX) s.coolSpots.length = COOL_SPOT_MAX;
    });
    if (oldBlob && oldBlob !== blobId && typeof BlobStore !== "undefined") {
      try { await BlobStore.del(oldBlob); } catch (_) {}
    }
    C.toast("Photo saved");
    render("today");
  } catch (err) {
    C.toast("Save failed — " + (err.message || "invalid image"));
  }
}

async function handleCoolSpotPhotoInput(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!file) return;
  if (file.size > DOC_MAX_BYTES * 2) return C.toast("Max 4 MB before compression");
  if (!file.type.startsWith("image/")) return C.toast("Pick an image file");
  const reader = new FileReader();
  reader.onload = () => saveCoolSpotPhotoFromDataUrl(String(reader.result || ""));
  reader.onerror = () => C.toast("Could not read file");
  reader.readAsDataURL(file);
}

async function saveProgressPhotoFromDataUrl(dataUrl, note) {
  try {
    const compressed = await compressFitPhoto(dataUrl);
    const b64 = String(compressed).split(",")[1] || "";
    const bytes = Math.round(b64.length * 0.75);
    if (bytes > DOC_MAX_BYTES) return C.toast("Photo too large — try a smaller image");
    const weekFriday = Store.fridayOfWeek(new Date());
    const photoId = uid();
    let blobId = null;
    if (typeof BlobStore !== "undefined" && BlobStore.putDataUrl) {
      try {
        await BlobStore.putDataUrl(photoId, compressed);
        blobId = photoId;
      } catch (_) { /* fallback to inline */ }
    }
    Store.update((s) => {
      s.progressPhotos = s.progressPhotos || [];
      s.progressPhotos = s.progressPhotos.filter((p) => p.weekFriday !== weekFriday);
      const entry = {
        id: photoId, date: todayStr(), weekFriday, mime: "image/jpeg", size: bytes, note: note || "",
      };
      if (blobId) entry.blobId = blobId;
      else entry.data = b64;
      s.progressPhotos.unshift(entry);
      if (s.progressPhotos.length > FIT_PHOTO_MAX) s.progressPhotos.length = FIT_PHOTO_MAX;
    });
    stopFitPhotoCamera();
    C.closeModal();
    C.toast("Progress photo saved");
    render("fitness");
  } catch (err) {
    C.toast("Save failed — " + (err.message || "invalid image"));
  }
}

async function handleFitPhotoFileInput(input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!file) return;
  if (file.size > DOC_MAX_BYTES * 2) return C.toast("Max 4 MB before compression");
  if (!file.type.startsWith("image/")) return C.toast("Pick an image file");
  const reader = new FileReader();
  reader.onload = () => saveProgressPhotoFromDataUrl(String(reader.result || ""));
  reader.onerror = () => C.toast("Could not read file");
  reader.readAsDataURL(file);
}

async function startFitPhotoCamera() {
  const video = document.getElementById("fitPhotoVideo");
  if (!video || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  stopFitPhotoCamera();
  try {
    fitPhotoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    video.srcObject = fitPhotoStream;
  } catch (_) {
    /* file upload fallback remains available */
  }
}

/* ----- password locks (session unlock set lives in memory only) ----- */
const Lock = (() => {
  const unlocked = new Set();
  function locks() { return (Store.get().settings && Store.get().settings.locks) || {}; }
  function config(id) { return locks()[id]; }
  function isLocked(id) {
    if (!id) return false;
    const c = config(id);
    return !!(c && c.hash && !unlocked.has(id));
  }
  function label(id) {
    const hit = (DATA.lockableAreas || []).find((a) => a.id === id);
    if (hit) return hit.label;
    if (id.startsWith("section:")) {
      const sec = Store.sectionById(id.slice(8));
      return sec ? "Section: " + sec.name : id;
    }
    return id;
  }
  function viewLockId(view) {
    view = view === "arena" ? "cse" : view;
    if (view === "section" && UI.sectionId) return "section:" + UI.sectionId;
    return view;
  }
  async function unlock(id, password) {
    const c = config(id);
    if (!c || !c.hash) return false;
    if (await verifyPasswordHash(password, c.salt, c.hash)) { unlocked.add(id); return true; }
    return false;
  }
  async function setPassword(id, password) {
    const { hash, salt } = await hashPassword(password);
    Store.update((s) => {
      s.settings.locks = s.settings.locks || {};
      s.settings.locks[id] = { hash, salt };
    });
  }
  function remove(id) {
    Store.update((s) => {
      if (s.settings.locks) delete s.settings.locks[id];
    });
    unlocked.delete(id);
  }
  function lockAll() { unlocked.clear(); }
  return { unlocked, isLocked, label, viewLockId, unlock, setPassword, remove, lockAll };
})();

const App = (() => {
  let current = "today";
  let hashBound = false;

  function normalizeView(view) {
    return view === "arena" ? "cse" : view;
  }

  function parseHashView() {
    const raw = (location.hash || "#/today").replace(/^#\/?/, "").split("?")[0];
    const parts = raw.split("/").filter(Boolean);
    const view = normalizeView(parts[0] || "today");
    if (view === "section" && parts[1]) { UI.sectionId = parts[1]; return "section"; }
    if (view === "page" && parts[1]) { UI.pageId = parts[1]; return "page"; }
    return (typeof Views !== "undefined" && Views[view]) ? view : "today";
  }

  function syncHash(view) {
    if (typeof location === "undefined") return;
    let extra = "";
    if (view === "section" && UI.sectionId) extra = "/" + UI.sectionId;
    if (view === "page" && UI.pageId) extra = "/" + UI.pageId;
    const want = "#/" + view + extra;
    if (location.hash !== want) {
      try { history.replaceState(null, "", want); } catch (_) { location.hash = want; }
    }
  }

  function bindHashRouter() {
    if (hashBound || typeof window === "undefined") return;
    hashBound = true;
    window.addEventListener("hashchange", () => render(parseHashView()));
  }

  function val(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }
  function num(id) {
    const v = parseFloat(val(id));
    return isNaN(v) ? 0 : v;
  }
  function clearVal(id) { const el = document.getElementById(id); if (el) el.value = ""; }

  /* ----- clean line-icon set (no emoji), injected into nav .ico slots ----- */
  const ICONS = {
    today: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-6h5v6"/>',
    goals: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/>',
    focus: '<circle cx="12" cy="13" r="8"/><path d="M12 13V9"/><path d="M9 2.5h6"/>',
    calendar: '<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M3.5 9h17M8 2.5v4M16 2.5v4"/>',
    reminders: '<path d="M6 9a6 6 0 1 1 12 0c0 4.5 1.8 5.5 2.2 6H3.8C4.2 14.5 6 13.5 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    academics: '<path d="M12 4 2.5 8.5 12 13l9.5-4.5z"/><path d="M6.5 10.5V15c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4.5"/><path d="M21.5 8.5v5"/>',
    cse: '<path d="m8.5 8-4 4 4 4"/><path d="m15.5 8 4 4-4 4"/>',
    curriculum: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M19 18.5H6.5"/>',
    project: '<path d="M21 8 12 3 3 8l9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    opportunities: '<path d="m12 3 2.6 5.3L20.5 9l-4.3 4.1 1 5.9L12 16.2 6.8 19l1-5.9L3.5 9l5.9-.7z"/>',
    arena: '<path d="M7 4h10v3a5 5 0 0 1-10 0z"/><path d="M7 5H4.5v1.5A2.5 2.5 0 0 0 7 9M17 5h2.5v1.5A2.5 2.5 0 0 1 17 9"/><path d="M12 12v4M8.5 20h7M9.5 20l.6-2.2h3.8L14.5 20"/>',
    practice: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.5M3.5 12h.5M3.5 18h.5"/>',
    fitness: '<path d="M3 12h2.5l2.5 7 4-15 2.5 8H18.5"/><path d="M18.5 12H21"/>',
    flute: '<circle cx="6.5" cy="18" r="2.5"/><circle cx="18" cy="15.5" r="2.5"/><path d="M9 18V6l11-2v9.5"/>',
    trackers: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8.5v7M8.5 12h7"/>',
    finance: '<rect x="3" y="6" width="18" height="13" rx="3.5"/><path d="M3 10h18"/><circle cx="16.5" cy="13.5" r="1.1"/>',
    journal: '<path d="M12.5 20H20"/><path d="M16.4 3.6a2 2 0 0 1 2.9 2.9L7.5 18.3 3.5 19.5l1.2-4z"/>',
    ideas: '<path d="M9.5 18.5h5"/><path d="M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.8.7 1 1.4 1 2.4h6c0-1 .2-1.7 1-2.4A6.5 6.5 0 0 0 12 2.5z"/>',
    resources: '<path d="M10.5 13a4.5 4.5 0 0 0 6.4 0l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M13.5 11a4.5 4.5 0 0 0-6.4 0L5 13.1a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    vault: '<rect x="3" y="4" width="18" height="5" rx="2"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13.5h4"/>',
    analytics: '<path d="M3.5 3.5v17h17"/><path d="M7.5 15v-3M12 15V8M16.5 15v-5"/>',
    history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.9-6.4L3.5 8"/><path d="M3.5 3.5V8H8"/><path d="M12 8v4.2l3 1.8"/>',
    review: '<path d="M20.5 12a8.5 8.5 0 1 1-2.7-6.2"/><path d="M20.5 4v5h-5"/>',
    reviews: '<path d="M20.5 12a8.5 8.5 0 1 1-2.7-6.2"/><path d="M20.5 4v5h-5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.1a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H1a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1 2.9h.2a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    inbox: '<path d="M3.5 13.5 6 5.5a2 2 0 0 1 1.9-1.4h8.2A2 2 0 0 1 18 5.5l2.5 8"/><path d="M3.5 13.5h4l1.2 2.2h6.6l1.2-2.2h4v4a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z"/>',
    horizon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    nutrition: '<path d="M12 21c4 0 6.5-3.5 6.5-8 0-3.5-2-6.5-4-6.5-1 0-1.7.5-2.5.5s-1.5-.5-2.5-.5c-2 0-4 3-4 6.5 0 4.5 2.5 8 6.5 8z"/><path d="M12 6.5C12 4 13.5 2.5 16 2.5"/>',
    sections: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    section: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    identity: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6"/>',
    matrix: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M12 3.5v17M3.5 12h17"/>',
    canvas: '<rect x="3" y="4" width="6" height="5" rx="1.4"/><rect x="15" y="4" width="6" height="5" rx="1.4"/><rect x="9" y="15" width="6" height="5" rx="1.4"/><path d="M6 9v3h12V9M12 12v3"/>',
    pages: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M10 13h4M10 17h4"/>',
    kanban: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="10" rx="1.5"/><rect x="16" y="4" width="5" height="13" rx="1.5"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5M13 19c0-2 1.8-3.5 3.5-3.5"/>',
    pipeline: '<path d="M3 8h4l2 3h6l2-3h4"/><path d="M6 8V5M18 8V5"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    coach: '<path d="M12 3a5 5 0 0 1 5 5v2H7V8a5 5 0 0 1 5-5z"/><rect x="5" y="10" width="14" height="9" rx="3"/><path d="M9 16h6"/>',
    documents: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M10 13h4M10 17h4"/>',
    plan: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/>',
    learn: '<path d="M12 4 2.5 8.5 12 13l9.5-4.5z"/><path d="M6.5 10.5V15c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4.5"/>',
    life: '<path d="M3 12h2.5l2.5 7 4-15 2.5 8H18.5"/><path d="M18.5 12H21"/>',
    notes: '<path d="M12.5 20H20"/><path d="M16.4 3.6a2 2 0 0 1 2.9 2.9L7.5 18.3 3.5 19.5l1.2-4z"/>',
    reflect: '<path d="M3.5 3.5v17h17"/><path d="M7.5 15v-3M12 15V8M16.5 15v-5"/>',
    browse: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  };

  const NAV_ZONES = {
    plan: {
      label: "Plan",
      sub: "Goals, focus, reminders",
      items: [
        { view: "goals", label: "Goals" },
        { view: "matrix", label: "Matrix" },
        { view: "horizon", label: "Horizon" },
        { view: "reminders", label: "Reminders" },
        { view: "pages", label: "Pages" },
        { view: "coach", label: "Coach" },
        { view: "focus", label: "Focus & Time" },
      ],
    },
    learn: {
      label: "Learn & build",
      sub: "College, coding, projects",
      items: [
        { view: "academics", label: "Academics & Career" },
        { view: "cse", label: "Coding" },
        { view: "curriculum", label: "Curriculum" },
        { view: "project", label: "Project" },
        { view: "opportunities", label: "Opportunities" },
        { view: "practice", label: "Practice Log" },
      ],
    },
    life: {
      label: "Body & life",
      sub: "Fitness, food, money",
      items: [
        { view: "fitness", label: "Fitness" },
        { view: "nutrition", label: "Nutrition" },
        { view: "flute", label: "Flute" },
        { view: "trackers", label: "Trackers" },
        { view: "finance", label: "Finance" },
      ],
    },
    notes: {
      label: "Notes & capture",
      sub: "Journal, ideas, files",
      items: [
        { view: "journal", label: "Journal" },
        { view: "ideas", label: "Ideas" },
        { view: "canvas", label: "Idea Canvas" },
        { view: "resources", label: "Resources" },
        { view: "vault", label: "Vault" },
        { view: "documents", label: "Documents" },
        { view: "sections", label: "Sections" },
      ],
    },
    reflect: {
      label: "Reflect",
      sub: "Reviews, analytics, history",
      items: [
        { view: "identity", label: "Identity" },
        { view: "reviews", label: "Reviews" },
        { view: "analytics", label: "Analytics" },
        { view: "history", label: "History" },
      ],
    },
  };

  const VIEW_ZONE = {};
  Object.keys(NAV_ZONES).forEach((zone) => {
    NAV_ZONES[zone].items.forEach((item) => { VIEW_ZONE[item.view] = zone; });
  });
  const PRIMARY_VIEWS = new Set(["today", "inbox", "calendar", "settings"]);

  const PRIMARY_NAV = [
    { view: "today", label: "Today" },
    { view: "inbox", label: "Inbox" },
    { view: "calendar", label: "Calendar" },
  ];
  const NAV_GROUP_LS = "los.navGroupOpen";
  let navIndex = null;
  let cmdSel = 0;
  let cmdHits = [];

  function getSavedNavGroup() { return localStorage.getItem(NAV_GROUP_LS) || ""; }
  function saveNavGroup(id) {
    if (id) localStorage.setItem(NAV_GROUP_LS, id);
    else localStorage.removeItem(NAV_GROUP_LS);
  }
  function resolveNavGroupForView(view) {
    if (PRIMARY_VIEWS.has(view)) return null;
    return viewZone(view);
  }

  function buildNavIndex() {
    const rows = PRIMARY_NAV.map((item) => ({ view: item.view, label: item.label, group: "Quick access" }));
    Object.keys(NAV_ZONES).forEach((zoneId) => {
      const cfg = NAV_ZONES[zoneId];
      cfg.items.forEach((item) => rows.push({ view: item.view, label: item.label, group: cfg.label }));
    });
    rows.push({ view: "settings", label: "Settings", group: "App" });
    return rows;
  }
  function getNavIndex() {
    if (!navIndex) navIndex = buildNavIndex();
    return navIndex;
  }

  function fuzzyNavMatch(q, label, group) {
    const hay = `${label} ${group || ""}`.toLowerCase();
    const ql = q.toLowerCase().trim();
    if (!ql) return 1;
    if (hay.includes(ql)) return 200 - hay.indexOf(ql);
    let qi = 0, consec = 0, score = 0;
    for (let i = 0; i < hay.length && qi < ql.length; i++) {
      if (hay[i] === ql[qi]) { qi++; consec++; score += consec * 2; }
      else consec = 0;
    }
    return qi === ql.length ? score : 0;
  }

  function setNavAccordionOpen(zoneId, persist) {
    document.querySelectorAll(".nav-accordion").forEach((el) => {
      const open = !!zoneId && el.dataset.navGroup === zoneId;
      el.classList.toggle("open", open);
      const head = el.querySelector(".nav-accordion-head");
      if (head) head.setAttribute("aria-expanded", open ? "true" : "false");
    });
    if (persist !== false) saveNavGroup(zoneId || "");
  }

  function syncNavAccordion() {
    const zone = resolveNavGroupForView(current);
    if (zone) setNavAccordionOpen(zone, true);
    else {
      const saved = getSavedNavGroup();
      if (saved) setNavAccordionOpen(saved, false);
      else setNavAccordionOpen("", false);
    }
  }

  function paintSidebarNav() {
    const nav = document.getElementById("nav");
    if (!nav) return;
    const openGroup = resolveNavGroupForView(current) || getSavedNavGroup();
    let html = `<div class="nav-group nav-primary">`;
    PRIMARY_NAV.forEach((item) => {
      html += `<button type="button" class="nav-item${current === item.view ? " active" : ""}" data-view="${esc(item.view)}" data-label="${esc(item.label)}"><span class="ico"></span><span class="nav-label">${esc(item.label)}</span></button>`;
    });
    html += `</div>`;
    Object.keys(NAV_ZONES).forEach((zoneId) => {
      const cfg = NAV_ZONES[zoneId];
      const isOpen = openGroup === zoneId;
      const items = cfg.items.map((item) =>
        `<button type="button" class="nav-item${current === item.view ? " active" : ""}" data-view="${esc(item.view)}" data-label="${esc(item.label)}"><span class="ico"></span><span class="nav-label">${esc(item.label)}</span></button>`
      ).join("");
      html += `<div class="nav-accordion${isOpen ? " open" : ""}" data-nav-group="${esc(zoneId)}">
        <button type="button" class="nav-accordion-head" aria-expanded="${isOpen ? "true" : "false"}" data-nav-toggle="${esc(zoneId)}" data-label="${esc(cfg.label)}">
          <span class="nav-accordion-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></span>
          <span class="ico" data-icon="${esc(zoneId)}"></span>
          <span class="nav-label">${esc(cfg.label)}</span>
        </button>
        <div class="nav-accordion-body"><div class="nav-accordion-inner">${items}</div></div>
      </div>`;
    });
    nav.innerHTML = html;
    injectIcons();
  }

  function openCmdPalette() {
    const root = document.getElementById("cmdPalette");
    if (!root) return;
    cmdSel = 0;
    root.classList.remove("hidden");
    root.setAttribute("aria-hidden", "false");
    paintCmdPalette("");
    const input = document.getElementById("cmdPaletteInput");
    if (input) { input.value = ""; setTimeout(() => input.focus(), 30); }
  }

  function hideCmdPalette() {
    const root = document.getElementById("cmdPalette");
    if (!root) return;
    root.classList.add("hidden");
    root.setAttribute("aria-hidden", "true");
  }

  function paintCmdPalette(q) {
    const list = document.getElementById("cmdPaletteList");
    if (!list) return;
    const rows = getNavIndex()
      .map((r) => ({ ...r, score: fuzzyNavMatch(q, r.label, r.group) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 14);
    cmdHits = rows;
    if (cmdSel >= rows.length) cmdSel = Math.max(0, rows.length - 1);
    list.innerHTML = rows.length
      ? rows.map((r, i) => {
        const svg = ICONS[r.view];
        return `<button type="button" class="cmd-palette-row${i === cmdSel ? " is-selected" : ""}" data-cmd-idx="${i}" data-view="${esc(r.view)}" role="option" aria-selected="${i === cmdSel}">
          <span class="cmd-palette-ico">${svg ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>` : ""}</span>
          <span class="cmd-palette-text"><strong>${esc(r.label)}</strong><span class="note">${esc(r.group)}</span></span>
        </button>`;
      }).join("")
      : `<div class="cmd-palette-empty note">${q.trim() ? "No matches" : "Type to filter pages"}</div>`;
  }

  function cmdPaletteGo(view) {
    hideCmdPalette();
    const v = normalizeView(view || "today");
    if (v.startsWith("section:")) { UI.sectionId = v.slice(8); render("section"); }
    else render(v);
    closeDrawer();
  }

  function viewZone(view) { return VIEW_ZONE[view] || null; }
  function injectIcons() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const ico = btn.querySelector(".ico");
      const key = btn.dataset.view;
      const svg = key && ICONS[key];
      if (ico && svg) ico.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`;
    });
    document.querySelectorAll("[data-icon]").forEach((el) => {
      const svg = ICONS[el.dataset.icon];
      if (svg) el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`;
    });
  }

  function render(view, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    if (view) current = normalizeView(view);
    closeCtxMenu();
    const contentEl = document.getElementById("content");
    const scrollKeep = o.preserveScroll && contentEl ? contentEl.scrollTop : 0;
    if (typeof CanvasEngine !== "undefined") CanvasEngine.detach();
    const lockId = Lock.viewLockId(current);
    if (Lock.isLocked(lockId)) {
      document.getElementById("content").innerHTML = C.lockScreen(lockId, Lock.label(lockId));
      document.querySelectorAll(".nav-item").forEach((b) =>
        b.classList.toggle("active", b.dataset.view === current));
      document.getElementById("settingsBtn")?.classList.toggle("active", current === "settings");
      document.getElementById("content").scrollTop = 0;
      return;
    }
    const fn = Views[current] || Views.today;
    document.getElementById("content").innerHTML = fn();
    document.querySelectorAll(".nav-item").forEach((b) =>
      b.classList.toggle("active", b.dataset.view === current));
    document.getElementById("settingsBtn")?.classList.toggle("active", current === "settings");
    syncNavAccordion();
    document.getElementById("cycleLabel").textContent = `Week ${Store.currentWeek()} / ${DATA.cycleWeeks}`;
    document.getElementById("streakNum").textContent = Store.streak();
    updateLevelBadge();
    if (o.preserveScroll && contentEl) contentEl.scrollTop = scrollKeep;
    else document.getElementById("content").scrollTop = 0;
    if (current === "focus") focusPaint();
    if (current === "calendar") calGridBind();
    if (current === "kanban") kanbanBind();
    if (current === "page") pageBind();
    if (current === "canvas") canvasBind();
    if (current === "fitness") fitnessBind();
    if (current === "today") todayBind();
    if (current === "history") historyBind();
    if (current === "flute") fluteBind();
    if (current === "cse") cseBind();
    if (current === "project") projectBind();
    if (current === "academics") paintSessionElapsed(".study-elapsed[data-started-at]");
    if (current === "settings") settingsBind();
    applyExperienceClass();
    if (typeof GLBackdrop !== "undefined") GLBackdrop.sync(current);
    injectIcons();
    bindDetailNotes();
    paintWidget();
    paintSessionBar();
    paintReviewNavDot();
    syncHash(current);
  }

  function updateLevelBadge() {
    const lp = Store.levelProgress();
    const badge = document.getElementById("levelBadge");
    if (!badge) return;
    badge.querySelector(".lvl").textContent = `Lv ${lp.level} · ${lp.xp} XP`;
    document.getElementById("xpFill").style.width = lp.pct + "%";
  }

  /* ----- action handlers ----- */
  function syncProteinCheck() {
    Store.update(() => {
      const l = Store.dayLog();
      l.proteinG = Math.max(Store.proteinToday(), l.proteinG || 0);
      if (l.proteinG >= Store.proteinTarget()) l.checks.protein = true;
    });
  }

  function openBlockModal(opts) {
    const o = opts || {};
    const tasks = (Store.get().customTasks || []).filter((t) => !t.done);
    const block = o.blockId ? Store.get().timeBlocks.find((x) => x.id === o.blockId) : null;
    C.openModal(o.blockId ? "Edit time block" : "New time block", `
      <label class="field"><span>Label</span><input type="text" id="modalBlkLabel" value="${esc(block ? block.label : "")}" placeholder="Deep work, class prep…" /></label>
      <div class="row">
        <label class="field" style="margin:0"><span>Date</span><input type="date" id="modalBlkDate" value="${esc(o.date || (block && block.date) || todayStr())}" /></label>
        <label class="field" style="margin:0"><span>Start</span><input type="time" id="modalBlkStart" value="${esc(block ? block.start : calMinToHM(o.startMin || 540))}" /></label>
        <label class="field" style="margin:0"><span>End</span><input type="time" id="modalBlkEnd" value="${esc(block ? block.end : calMinToHM(o.endMin || 600))}" /></label>
      </div>
      <label class="field"><span>Link task (optional)</span>
        <select id="modalBlkTask"><option value="">— none —</option>${tasks.map((t) => `<option value="${t.id}"${block && block.taskId === t.id ? " selected" : ""}>${esc(t.text)}</option>`).join("")}</select></label>
      <label class="field"><span>Color</span><input type="color" id="modalBlkColor" class="color-swatch" value="${safeCssColor(block && block.color) || "#6ee7b7"}" /></label>
    `, `${o.blockId ? `<button class="btn danger ghost" data-action="deleteBlockModal" data-id="${esc(o.blockId)}">Delete</button>` : ""}
       <button class="btn" data-action="saveBlockModal" data-id="${esc(o.blockId || "")}">Save</button>
       <button class="btn ghost" data-action="closeModal">Cancel</button>`);
  }

  const Actions = {
    /* TODAY */
    toggleCheck(el) {
      const id = el.dataset.id;
      Store.update((s) => { const l = Store.dayLog(); l.checks[id] = !l.checks[id]; });
      render();
    },
    saveSteps() {
      const v = num("stepsInput");
      Store.update(() => { const l = Store.dayLog(); l.steps = v; if (v >= 8000) l.checks.steps = true; });
      C.toast("Steps saved"); render();
    },
    saveTop3(el) {
      const idx = +el.dataset.idx;
      Store.update(() => { const l = Store.dayLog(); l.top3 = l.top3 || ["", "", ""]; l.top3[idx] = el.value; });
    },
    saveTop3All() {
      Store.update(() => {
        const l = Store.dayLog();
        l.top3 = l.top3 || ["", "", ""];
        document.querySelectorAll('input[data-action="saveTop3"]').forEach((inp) => {
          const i = +inp.dataset.idx;
          if (!isNaN(i)) l.top3[i] = inp.value;
        });
      });
      C.toast("Top 3 saved");
    },
    saveJournal(el) {
      const v = el.value;
      Store.update(() => { const l = Store.dayLog(); l.journal = v; if (v.trim()) l.checks.journal = true; });
    },
    quickThink() {
      const text = val("quickThink");
      if (!text) return;
      const id = uid();
      Store.update((s) => {
        s.thinkAbout = s.thinkAbout || [];
        s.thinkAbout.push({ id, text, date: todayStr() });
      });
      UI.todayThinkId = id;
      C.toast("Added to think-about"); render();
    },

    /* FITNESS */
    logWorkout(el) {
      const id = el.dataset.id;
      Store.update(() => { const l = Store.dayLog(); l.workoutId = (l.workoutId === id) ? null : id; });
      C.toast("Workout logged"); render();
    },
    saveProfile() {
      const bw = num("bw"), ppk = num("ppk");
      Store.update((s) => { s.meta.profile.bodyWeightKg = bw || s.meta.profile.bodyWeightKg; s.meta.profile.proteinPerKg = ppk || s.meta.profile.proteinPerKg; });
      C.toast("Profile saved"); render();
    },
    addProtein(el) {
      const g = +el.dataset.g;
      const food = (DATA.proteinFoods || []).find((f) => f.protein === g);
      Store.update((s) => {
        Store.nutri().meals.push({
          id: uid(), date: todayStr(), slot: "snack",
          name: food ? food.food : `Quick protein +${g}g`,
          protein: g, kcal: food && food.kcal ? food.kcal : 0, carbs: 0, fat: 0, note: "quick-add",
        });
        const l = Store.dayLog();
        if (Store.proteinLogged() >= Store.proteinTarget()) l.checks.protein = true;
      });
      render();
    },
    setTodayFocus(el) {
      const key = el.dataset.key;
      if (!key) return;
      Store.update(() => { Store.dayLog().focusKey = key; });
      if (typeof UI !== "undefined") UI.focusPickerOpen = false;
      C.toast("Focus pinned for today");
      render();
    },
    clearTodayFocus() {
      Store.update(() => { Store.dayLog().focusKey = null; });
      if (typeof UI !== "undefined") UI.focusPickerOpen = true;
      C.toast("Focus cleared");
      render();
    },
    toggleFocusPicker() {
      if (typeof UI !== "undefined") UI.focusPickerOpen = !UI.focusPickerOpen;
      render();
    },
    toggleTabletTaken() {
      Store.update(() => { Store.toggleTabletTaken(); });
      C.toast("Tablet log updated");
      render();
    },
    saveTabletSettings() {
      const name = val("tabletName").trim();
      Store.update((s) => {
        s.meta.profile = s.meta.profile || {};
        s.meta.profile.tabletName = name || "Tablets";
        if (!s.meta.profile.tabletAnchor) s.meta.profile.tabletAnchor = todayStr();
      });
      C.toast("Supplement settings saved");
      render();
    },
    addProteinInput() {
      const g = num("proteinAdd");
      if (!g) return;
      Store.update(() => {
        const l = Store.dayLog();
        l.proteinG = (l.proteinG || 0) + g;
        if (Store.proteinLogged() >= Store.proteinTarget()) l.checks.protein = true;
      });
      render();
    },
    resetProtein() {
      Store.update(() => { const l = Store.dayLog(); l.proteinG = 0; l.checks.protein = false; });
      render();
    },
    addStrength() {
      const exercise = val("exName");
      if (!exercise) return C.toast("Enter an exercise");
      const weight = num("exWeight"), reps = val("exReps") || "-";
      Store.update((s) => s.strengthLog.push({ id: uid(), date: todayStr(), exercise, weight, reps }));
      C.toast("Set logged"); render();
    },
    delStrength(el) { del("strengthLog", el.dataset.id); },
    logStrengthPR() {
      const pushups = num("prPushups"), pullups = num("prPullups"), plankSec = num("prPlank"), pullWeightKg = num("prPullWeight");
      const note = val("prNote");
      if (!pushups && !pullups && !plankSec && !pullWeightKg) return C.toast("Enter at least one PR value");
      Store.update((s) => {
        s.strengthPRLog = s.strengthPRLog || [];
        s.strengthPRLog.push({ id: uid(), date: todayStr(), pushups, pullups, plankSec, pullWeightKg, note });
      });
      C.toast("PR logged"); render();
    },
    delStrengthPR(el) { del("strengthPRLog", el.dataset.id); },
    toggleCalisthenics(el) {
      const slot = +el.dataset.slot;
      Store.update(() => {
        const l = Store.dayLog();
        l.calisthenics = l.calisthenics || [false, false, false];
        while (l.calisthenics.length < 3) l.calisthenics.push(false);
        l.calisthenics[slot] = !l.calisthenics[slot];
      });
      render();
    },
    toggleCalisthenicsWarmup(el) {
      const id = el.dataset.id;
      Store.update(() => {
        const l = Store.dayLog();
        l.calisthenicsWarmup = l.calisthenicsWarmup || {};
        l.calisthenicsWarmup[id] = !l.calisthenicsWarmup[id];
      });
      render("fitness");
    },
    advanceCalisthenics(el) {
      const id = el.dataset.id;
      Store.setCalisthenicsLevel(id, Store.calisthenicsLevel(id) + 1);
      C.toast("Progression advanced"); render("fitness");
    },
    regressCalisthenics(el) {
      const id = el.dataset.id;
      Store.setCalisthenicsLevel(id, Store.calisthenicsLevel(id) - 1);
      C.toast("Stepped back one level"); render("fitness");
    },
    addMonthFocus() {
      const text = val("newMonthFocus");
      if (!text.trim()) return C.toast("Enter a focus item");
      Store.update(() => {
        const mf = Store.ensureMonthFocus();
        mf.items.push({ id: uid(), text: text.trim(), done: false });
      });
      C.toast("Added to month focus"); render();
    },
    toggleMonthFocus(el) {
      Store.update(() => {
        const mf = Store.ensureMonthFocus();
        const it = mf.items.find((x) => x.id === el.dataset.id);
        if (it) it.done = !it.done;
      });
      render();
    },
    saveMonthFocusText(el) {
      Store.update(() => {
        const mf = Store.ensureMonthFocus();
        const it = mf.items.find((x) => x.id === el.dataset.id);
        if (it) it.text = el.value;
      });
    },
    delMonthFocus(el) {
      Store.update(() => {
        const mf = Store.ensureMonthFocus();
        mf.items = mf.items.filter((x) => x.id !== el.dataset.id);
      });
      render();
    },
    addSchedBlock(el) {
      const kind = el.dataset.kind;
      Store.update((s) => {
        if (kind === "weekly") {
          Store.ensureWeeklySchedule();
          s.weeklySchedule.push({ id: uid(), day: "New day", items: [] });
        } else {
          Store.ensureDailySchedule();
          s.dailySchedule.push({ id: uid(), block: "New block", items: [] });
        }
      });
      render();
    },
    delSchedBlock(el) {
      const kind = el.dataset.kind, id = el.dataset.id;
      Store.update((s) => {
        if (kind === "weekly") s.weeklySchedule = (s.weeklySchedule || []).filter((b) => b.id !== id);
        else s.dailySchedule = (s.dailySchedule || []).filter((b) => b.id !== id);
      });
      render();
    },
    saveSchedBlockTitle(el) {
      const kind = el.dataset.kind, id = el.dataset.id, v = el.value;
      Store.update((s) => {
        const arr = kind === "weekly" ? Store.ensureWeeklySchedule() : Store.ensureDailySchedule();
        const b = arr.find((x) => x.id === id);
        if (b) b[kind === "weekly" ? "day" : "block"] = v;
      });
    },
    addSchedItem(el) {
      const kind = el.dataset.kind, blockId = el.dataset.block;
      Store.update((s) => {
        const arr = kind === "weekly" ? Store.ensureWeeklySchedule() : Store.ensureDailySchedule();
        const b = arr.find((x) => x.id === blockId);
        if (b) { b.items = b.items || []; b.items.push({ id: uid(), text: "New item" }); }
      });
      render();
    },
    saveSchedItem(el) {
      const kind = el.dataset.kind, blockId = el.dataset.block, id = el.dataset.id;
      Store.update((s) => {
        const arr = kind === "weekly" ? Store.ensureWeeklySchedule() : Store.ensureDailySchedule();
        const b = arr.find((x) => x.id === blockId);
        const it = b && (b.items || []).find((x) => x.id === id);
        if (it) it.text = el.value;
      });
    },
    delSchedItem(el) {
      const kind = el.dataset.kind, blockId = el.dataset.block, id = el.dataset.id;
      Store.update((s) => {
        const arr = kind === "weekly" ? s.weeklySchedule : s.dailySchedule;
        const b = (arr || []).find((x) => x.id === blockId);
        if (b) b.items = (b.items || []).filter((x) => x.id !== id);
      });
      render();
    },

    /* CSE */
    setLang(el) {
      Store.update((s) => { s.meta.language = el.dataset.id; });
      C.toast("Main language set"); render();
    },
    addCodingLanguage() {
      const name = val("newLangName");
      if (!name) return C.toast("Enter a language name");
      Store.update((s) => {
        Store.ensureCodingLanguages();
        s.codingLanguages.push({ id: uid(), name, note: val("newLangNote") || "" });
        if (!s.meta.language) s.meta.language = s.codingLanguages[s.codingLanguages.length - 1].id;
      });
      C.toast("Language added"); render("cse");
    },
    delCodingLanguage(el) {
      if (!confirm("Remove this language?")) return;
      const id = el.dataset.id;
      Store.update((s) => {
        s.codingLanguages = (s.codingLanguages || []).filter((l) => l.id !== id);
        if (s.meta.language === id) s.meta.language = (s.codingLanguages[0] && s.codingLanguages[0].id) || "";
      });
      render("cse");
    },
    saveDsaWeekDay(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        const row = (s.dsaWeekPlan || []).find((x) => x.id === id);
        if (row) row.day = el.value;
      });
    },
    saveDsaWeekTopic(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        const row = (s.dsaWeekPlan || []).find((x) => x.id === id);
        if (row) row.topic = el.value.trim();
      });
    },
    addDsaWeekDay() {
      Store.update((s) => {
        s.dsaWeekPlan = s.dsaWeekPlan || [];
        s.dsaWeekPlan.push({ id: uid(), day: "Mon", topic: "New topic" });
      });
      render("cse");
    },
    delDsaWeekDay(el) {
      Store.update((s) => { s.dsaWeekPlan = (s.dsaWeekPlan || []).filter((x) => x.id !== el.dataset.id); });
      render("cse");
    },
    gotoAcadPlan() { UI.acadTab = "plan"; render("academics"); },
    openPlanDate(el) {
      UI.planFocusDate = el.dataset.date || val("planDate") || todayStr();
      render("academics");
    },
    addPlanEntry() {
      const date = val("planDate") || todayStr();
      const label = val("planLabel");
      if (!label) return C.toast("Enter a label");
      const remindOn = document.getElementById("planRemind") && document.getElementById("planRemind").checked;
      Store.update((s) => {
        s.planEntries = s.planEntries || [];
        const entry = {
          id: uid(), date, label, track: val("planTrack") || "other",
          start: val("planStart") || "", end: val("planEnd") || "",
          notes: val("planNotes") || "",
          remindDate: remindOn ? date : "",
          remindTime: val("planStart") || "09:00",
          obsidianPath: val("planObsidian") || "",
        };
        if (remindOn) Store.syncEntityReminder(s, entry, "Plan");
        s.planEntries.push(entry);
      });
      UI.planFocusDate = date;
      UI.acadTab = "plan";
      C.toast("Added to plan"); render("academics");
    },
    delPlanEntry(el) {
      Store.update((s) => {
        const entry = (s.planEntries || []).find((x) => x.id === el.dataset.id);
        if (entry && entry.reminderId) s.reminders = (s.reminders || []).filter((r) => r.id !== entry.reminderId);
        s.planEntries = (s.planEntries || []).filter((x) => x.id !== el.dataset.id);
      });
      render("academics");
    },
    openPlanEntry(el) {
      UI.planFocusDate = el.dataset.date || todayStr();
      UI.acadTab = "plan";
      render("academics");
    },
    addCustomProject() {
      const name = val("newProjName");
      if (!name) return C.toast("Enter a project name");
      Store.update((s) => {
        s.customProjects = s.customProjects || [];
        const p = {
          id: uid(), name, note: val("newProjNote") || "",
          obsidianPath: val("newProjObsidian") || "",
          repoUrl: "", details: "", status: "active",
          milestones: [], tasks: [],
        };
        s.customProjects.push(p);
        if (!s.meta.project) s.meta.project = p.id;
      });
      UI.projFocusId = null;
      C.toast("Project added"); render("project");
    },
    addProjectFromSeed(el) {
      const seed = (typeof DATA !== "undefined" ? DATA.projectIdeas : []).find((x) => x.id === el.dataset.id);
      if (!seed) return;
      const existing = Store.ensureCustomProjects().find((p) => p.id === seed.id || p.name === seed.name);
      if (existing) {
        Store.update((s) => { s.meta.project = existing.id; });
        UI.projDetailId = existing.id;
        UI.projTab = "home";
        C.toast("Opened project"); return render("project");
      }
      Store.update((s) => {
        s.customProjects = s.customProjects || [];
        const p = {
          id: seed.id, name: seed.name, note: seed.note || "",
          obsidianPath: "", repoUrl: "", details: "", status: "active",
          milestones: [], tasks: [],
        };
        s.customProjects.push(p);
        s.meta.project = p.id;
      });
      UI.projDetailId = seed.id;
      UI.projTab = "home";
      C.toast("Project created"); render("project");
    },
    openProjectWorkspace(el) {
      UI.projDetailId = el.dataset.id;
      UI.projTab = "home";
      render("project");
    },
    openProjectDetail(el) {
      UI.projDetailId = el.dataset.id;
      Store.update((s) => { s.meta.project = el.dataset.id; });
      render("project");
    },
    closeProjectDetail() {
      UI.projDetailId = null;
      render("project");
    },
    delCustomProject(el) {
      if (!confirm("Delete this project?")) return;
      const id = el.dataset.id;
      Store.update((s) => {
        const proj = (s.customProjects || []).find((p) => p.id === id);
        if (proj && proj.milestones) {
          proj.milestones.forEach((m) => {
            if (m.reminderId) s.reminders = (s.reminders || []).filter((r) => r.id !== m.reminderId);
          });
        }
        s.customProjects = (s.customProjects || []).filter((p) => p.id !== id);
        if (s.meta.project === id) s.meta.project = null;
      });
      if (UI.projDetailId === id) UI.projDetailId = null;
      if (UI.projFocusId === id) UI.projFocusId = null;
      render("project");
    },
    toggleProjectDetail(el) {
      const id = el.dataset.id;
      UI.projDetailId = UI.projDetailId === id ? null : id;
      render("project");
    },
    saveProjectDetail(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === id);
        if (!p) return;
        p.obsidianPath = val(`projObs_${id}`) || "";
        p.repoUrl = val(`projRepo_${id}`) || "";
        p.details = val(`projDetails_${id}`) || "";
      });
      C.toast("Saved"); render("project");
    },
    openObsidian(el) {
      const id = el.dataset.id;
      const p = Store.projectById(id);
      if (!p || !p.obsidianPath) return C.toast("Set Obsidian path first");
      if (typeof Obsidian !== "undefined" && Obsidian.open(p.obsidianPath)) return;
      C.toast("Could not open Obsidian — check path");
    },
    openObsidianWorkflow(el) {
      const key = el.dataset.key;
      if (!key || typeof Obsidian === "undefined") return;
      const path = Obsidian.workflowPath(key);
      if (!path) return C.toast("Set workflow path in Settings → Obsidian");
      if (!Obsidian.open(path)) C.toast("Could not open Obsidian");
    },
    openObsidianPath(el) {
      const path = el.dataset.path;
      if (!path) return;
      if (typeof Obsidian !== "undefined" && Obsidian.open(path)) return;
      C.toast("Could not open Obsidian");
    },
    saveObsidianSettings() {
      Store.update((s) => {
        s.settings.obsidian = s.settings.obsidian || { vault: "", workflows: {} };
        s.settings.obsidian.vault = val("obsVault") || "";
        const keys = ["today", "reviews", "finance", "fitness", "cse", "flute", "project", "academics", "journal", "goals"];
        keys.forEach((k) => {
          s.settings.obsidian.workflows[k] = val("obsWf_" + k) || "";
        });
      });
      C.toast("Obsidian links saved");
    },
    addProjTask(el) {
      const pid = el.dataset.id;
      const text = val(`newTaskText_${pid}`);
      if (!text) return C.toast("Enter task or resource name");
      const kind = val(`newTaskKind_${pid}`) || "task";
      const link = val(`newTaskLink_${pid}`) || "";
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        if (!p) return;
        p.tasks = p.tasks || [];
        p.tasks.push({ id: uid(), text, done: false, link, kind });
      });
      render("project");
    },
    toggleProjTask(el) {
      const pid = el.dataset.pid, tid = el.dataset.tid;
      if (!pid || !tid) return;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        if (!p || !Array.isArray(p.tasks)) return;
        const t = p.tasks.find((x) => x.id === tid);
        if (t) t.done = !t.done;
      });
      if (typeof Sounds !== "undefined") Sounds.tap();
      render("project");
    },
    blurProjTaskText(el) {
      const pid = el.dataset.pid, tid = el.dataset.tid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        const t = p && (p.tasks || []).find((x) => x.id === tid);
        if (t) t.text = el.value.trim();
      });
    },
    delProjTask(el) {
      const pid = el.dataset.pid, tid = el.dataset.tid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        if (p) p.tasks = (p.tasks || []).filter((x) => x.id !== tid);
      });
      render("project");
    },
    delProjectSession(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        s.projectSessions = (s.projectSessions || []).filter((x) => x.id !== id);
        s.skillSessions = (s.skillSessions || []).filter((x) => x.id !== id);
      });
      C.toast("Removed"); render("project");
    },
    addProjMilestone(el) {
      const pid = el.dataset.id;
      const text = val(`newMsText_${pid}`);
      if (!text) return C.toast("Enter milestone text");
      const dueDate = val(`newMsDate_${pid}`) || "";
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        if (!p) return;
        p.milestones = p.milestones || [];
        const m = { id: uid(), text, done: false, dueDate, remindTime: "09:00" };
        if (dueDate) Store.syncProjectMilestoneReminder(s, p, m);
        p.milestones.push(m);
      });
      render("project");
    },
    toggleProjMilestone(el) {
      const pid = el.dataset.pid, mid = el.dataset.mid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        const m = p && (p.milestones || []).find((x) => x.id === mid);
        if (m) m.done = !m.done;
      });
      render("project");
    },
    delProjMilestone(el) {
      const pid = el.dataset.pid, mid = el.dataset.mid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        if (!p) return;
        const m = (p.milestones || []).find((x) => x.id === mid);
        if (m && m.reminderId) s.reminders = (s.reminders || []).filter((r) => r.id !== m.reminderId);
        p.milestones = (p.milestones || []).filter((x) => x.id !== mid);
      });
      render("project");
    },
    blurProjMilestoneText(el) {
      const pid = el.dataset.pid, mid = el.dataset.mid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        const m = p && (p.milestones || []).find((x) => x.id === mid);
        if (m) {
          m.text = el.value;
          if (m.dueDate) Store.syncProjectMilestoneReminder(s, p, m);
        }
      });
    },
    blurProjMilestoneDate(el) {
      const pid = el.dataset.pid, mid = el.dataset.mid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        const m = p && (p.milestones || []).find((x) => x.id === mid);
        if (m) {
          m.dueDate = el.value || "";
          Store.syncProjectMilestoneReminder(s, p, m);
        }
      });
      render("project");
    },
    blurProjMilestoneTime(el) {
      const pid = el.dataset.pid, mid = el.dataset.mid;
      Store.update((s) => {
        const p = (s.customProjects || []).find((x) => x.id === pid);
        const m = p && (p.milestones || []).find((x) => x.id === mid);
        if (m) {
          m.remindTime = el.value || "09:00";
          if (m.dueDate) Store.syncProjectMilestoneReminder(s, p, m);
        }
      });
    },
    confirmResetAll() {
      const inp = document.getElementById("resetConfirmText");
      if (!inp || inp.value.trim() !== "DELETE") return C.toast('Type DELETE to confirm');
      if (!confirm("Last chance — erase ALL local L data?")) return;
      if (typeof Audit !== "undefined") Audit.log("reset", "all data");
      Store.reset();
      render("today");
      C.toast("All data erased");
    },
    addDsa() {
      const title = val("dsaTitle");
      if (!title) return C.toast("Enter a problem title");
      const alone = val("dsaAlone") === "yes";
      const patternMissed = val("dsaPattern");
      const whyMissed = val("dsaWhy");
      const trick = val("dsaTrick");
      let reSolveDate = val("dsaReSolve");
      if (!reSolveDate && !alone) reSolveDate = dateStr(new Date(Date.now() + 86400000));
      const parts = [patternMissed, whyMissed, trick].filter(Boolean);
      const errorNote = val("dsaError") || parts.join(" · ");
      const entry = Store.addPracticeEntry({
        kind: "dsa_problem", title,
        note: errorNote,
        meta: {
          topic: val("dsaTopic"), difficulty: val("dsaDiff"),
          platform: val("dsaPlatform"), solo: alone,
          pattern: patternMissed, trick, reSolveDate,
        },
      });
      Store.update((s) => {
        if (s.activeDsaSession) {
          s.activeDsaSession.problemIds = s.activeDsaSession.problemIds || [];
          if (!s.activeDsaSession.problemIds.includes(entry.id)) s.activeDsaSession.problemIds.push(entry.id);
        }
      });
      if (Store.dayLog().checks) Store.update(() => { Store.dayLog().checks.dsa = true; });
      C.toast("Problem logged"); render();
    },
    delDsa(el) { Store.delPracticeEntry(el.dataset.id); render(); },
    markDsaReSolved(el) {
      Store.update((s) => {
        const d = s.dsaLog.find((x) => x.id === el.dataset.id);
        if (d) d.reSolvedAt = new Date().toISOString();
      });
      C.toast("Marked re-solved"); render();
    },
    addContest() {
      const name = val("contestName");
      if (!name) return C.toast("Enter a contest name");
      Store.addPracticeEntry({
        kind: "contest", title: name,
        meta: { solved: num("contestSolved"), platform: val("prPlatform") || "Codeforces" },
      });
      C.toast("Contest logged"); render();
    },
    delContest(el) { Store.delPracticeEntry(el.dataset.id); render(); },

    /* PRACTICE LOG */
    setPracticeKind(el) { UI.practiceKind = el.dataset.kind || el.dataset.id; render("practice"); },
    setPracticeFilter(el) { UI.practiceFilter = el.dataset.filter; render("practice"); },
    logPractice(el) {
      const kind = (el && el.dataset.kind) || UI.practiceKind || "custom";
      const title = val("prTitle");
      if (!title) return C.toast("Enter a title");
      const meta = {};
      const note = val("prNote");
      if (document.getElementById("prPlatform")) meta.platform = val("prPlatform");
      if (document.getElementById("prDiff")) meta.difficulty = val("prDiff");
      if (document.getElementById("prTopic")) meta.topic = val("prTopic");
      if (document.getElementById("prSolo")) meta.solo = val("prSolo") === "yes";
      if (document.getElementById("prSolved")) meta.solved = num("prSolved");
      if (document.getElementById("prMinutes")) meta.minutes = num("prMinutes");
      if (document.getElementById("prSubject")) meta.subject = val("prSubject");
      if (document.getElementById("prRoutine")) meta.routine = val("prRoutine");
      if (document.getElementById("prSong")) meta.song = val("prSong");
      if (document.getElementById("prRound")) meta.round = val("prRound");
      if (document.getElementById("prPushups")) meta.pushups = num("prPushups");
      if (document.getElementById("prPullups")) meta.pullups = num("prPullups");
      if (document.getElementById("prPlank")) meta.plank = num("prPlank");
      if (document.getElementById("prWeight")) meta.weight = num("prWeight");
      if (kind === "dsa_problem" && meta.solo === false) meta.reSolveDate = dateStr(new Date(Date.now() + 86400000));
      const entry = Store.addPracticeEntry({ kind, title, note, meta });
      if (kind === "dsa_problem" && Store.dayLog().checks) Store.update(() => { Store.dayLog().checks.dsa = true; });
      if (kind === "dsa_problem") {
        Store.update((s) => {
          if (s.activeDsaSession) {
            s.activeDsaSession.problemIds = s.activeDsaSession.problemIds || [];
            if (!s.activeDsaSession.problemIds.includes(entry.id)) s.activeDsaSession.problemIds.push(entry.id);
          }
        });
      }
      ["prTitle", "prNote", "prTopic", "prSubject", "prRoutine", "prSong"].forEach(clearVal);
      C.toast("Logged"); render("practice");
    },
    delPracticeEntry(el) { Store.delPracticeEntry(el.dataset.id); C.toast("Removed"); render("practice"); },
    toggleNeetcode(el) { Store.toggleNeetcode(el.dataset.slug); render("cse"); },

    /* PROJECT */
    setProject(el) {
      const id = el.dataset.id;
      Store.update((s) => { s.meta.project = (s.meta.project === id) ? null : id; });
      if (UI.projDetailId) UI.projDetailId = id;
      render("project");
    },
    toggleMilestone(el) {
      const idx = el.dataset.idx;
      Store.update((s) => { s.projectProgress[idx] = !s.projectProgress[idx]; });
      render("project");
    },
    setProjTab(el) {
      UI.projTab = el.dataset.tab;
      if (el.dataset.tab === "home") UI.projDetailId = null;
      render("project");
    },
    sessionBarGo() {
      if (!_sessionBarCtx) return;
      const { view, tab } = _sessionBarCtx;
      if (view === "project" && tab) UI.projTab = tab;
      if (view === "cse" && tab) UI.cseTab = tab;
      if (view === "flute" && tab) UI.fluteTab = tab;
      if (view === "fitness" && tab) UI.fitTab = tab;
      render(view);
    },
    sessionBarFinish() {
      if (!_sessionBarCtx || !_sessionBarCtx.finish) return;
      const fn = Actions[_sessionBarCtx.finish];
      if (typeof fn === "function") fn();
    },
    setOppTab(el) { UI.oppTab = el.dataset.tab; render("opportunities"); },
    setAcadTab(el) { UI.acadTab = el.dataset.tab; UI.detailSheet = null; render("academics"); },
    openAcadSubject(el) {
      UI.acadSubjectFocus = el.dataset.id;
      UI.acadTab = "syllabus";
      UI.detailSheet = null;
      render("academics");
    },
    clearAcadSubject() {
      UI.acadSubjectFocus = null;
      render("academics");
    },
    setJournalTab(el) { UI.journalTab = el.dataset.tab; render("journal"); },
    setGoalsTab(el) { UI.goalsTab = el.dataset.tab; UI.goalsDetailId = null; render("goals"); },
    openGoalDetail(el) {
      UI.goalsDetailId = el.dataset.id;
      UI.goalsTab = "overview";
      render("goals");
    },
    closeGoalDetail() {
      UI.goalsDetailId = null;
      render("goals");
    },
    setInboxTab(el) {
      UI.inboxTab = el.dataset.tab;
      if (el.dataset.tab !== "triage") UI.inboxTriageIdx = 0;
      render("inbox");
    },
    skipInboxTriage() { UI.inboxTriageIdx = (UI.inboxTriageIdx || 0) + 1; render("inbox"); },
    setCurrTab(el) { UI.currTab = el.dataset.tab; render("curriculum"); },
    setIdeasTab(el) { UI.ideasTab = el.dataset.tab; render("ideas"); },
    setReviewsTab(el) { UI.reviewsTab = el.dataset.tab; if (el.dataset.tab !== "wizard") UI.reviewWizardStep = 0; render("reviews"); },
    setFocusTab(el) { UI.focusTab = el.dataset.tab; render("focus"); },
    setMatrixTab(el) { UI.matrixTab = el.dataset.tab; render("matrix"); },
    setHorizonTab(el) { UI.horizonTab = el.dataset.tab; render("horizon"); },
    setIdentityTab(el) { UI.identityTab = el.dataset.tab; render("identity"); },
    setRemindersTab(el) { UI.remindersTab = el.dataset.tab; render("reminders"); },
    openNavLauncher() { openCmdPalette(); },
    closeNavLauncher() { hideCmdPalette(); },
    closeCmdPalette() { hideCmdPalette(); },
    triggerImportBackup() {
      const f = document.getElementById("importFile");
      if (f) f.click();
    },
    testReminderAlarm() {
      if (typeof Sounds !== "undefined") Sounds.alarm();
      else C.toast("Sounds not available");
    },
    toggleReminderSound() {
      Store.update((s) => {
        const on = s.settings.reminderSound !== false;
        s.settings.reminderSound = !on;
      });
      C.toast(Store.get().settings.reminderSound !== false ? "Alarm sound on" : "Alarm sound off");
      render("reminders");
    },
    toggleReminderRepeat() {
      Store.update((s) => {
        const on = s.settings.reminderRepeat !== false;
        s.settings.reminderRepeat = !on;
      });
      C.toast(Store.get().settings.reminderRepeat !== false ? "Repeat every 60s on" : "Repeat off");
      render("reminders");
    },
    setTrackersTab(el) { UI.trackersTab = el.dataset.tab; render("trackers"); },
    setHistoryTab(el) { UI.historyTab = el.dataset.tab; render("history"); },
    browseCoolSpots() { UI.historyTab = "highlights"; render("history"); },

    saveCoolSpot() {
      const v = (document.getElementById("coolSpotText") || {}).value || "";
      const date = todayStr();
      Store.update((s) => {
        s.coolSpots = s.coolSpots || [];
        let spot = s.coolSpots.find((x) => x.date === date);
        const text = v.trim();
        if (!spot && !text) return;
        if (!spot) {
          spot = { id: uid(), date, text: "", createdAt: new Date().toISOString() };
          s.coolSpots.unshift(spot);
        }
        spot.text = text;
        spot.updatedAt = new Date().toISOString();
        if (s.coolSpots.length > COOL_SPOT_MAX) s.coolSpots.length = COOL_SPOT_MAX;
      });
      if (typeof Sounds !== "undefined") Sounds.success();
      C.toast("Saved");
      render("today");
    },
    pickCoolSpotPhoto() {
      const f = document.getElementById("coolSpotPhotoFile");
      if (f) f.click();
      else C.toast("File picker unavailable");
    },
    async viewCoolSpot(el) {
      const id = el.dataset.id;
      const spot = (Store.get().coolSpots || []).find((x) => x.id === id);
      if (!spot) return C.toast("Entry not found");
      let src = spot.data ? `data:${spot.mime || "image/jpeg"};base64,${spot.data}` : null;
      if (!src && spot.blobId && typeof BlobStore !== "undefined") {
        src = await BlobStore.getObjectUrl(spot.blobId);
      }
      if (!src) return C.toast("Photo not found");
      C.openModal(`Cool spot · ${prettyDate(spot.date)}`, `
        <img src="${src}" alt="" class="fit-photo-full" />
        ${spot.text ? `<p class="note">${esc(spot.text)}</p>` : ""}`,
        `<button class="btn ghost" data-action="delCoolSpot" data-id="${esc(spot.id)}">Delete</button>
         <button class="btn ghost" data-action="closeModal">Close</button>`);
    },
    async clearCoolSpotPhoto() {
      const date = todayStr();
      const spot = Store.coolSpotToday();
      if (!spot || (!spot.blobId && !spot.data)) return;
      if (!confirm("Remove today's photo?")) return;
      const blobId = spot.blobId;
      Store.update((s) => {
        const x = (s.coolSpots || []).find((p) => p.date === date);
        if (!x) return;
        delete x.blobId;
        delete x.data;
        delete x.mime;
        delete x.size;
      });
      if (blobId && typeof BlobStore !== "undefined") {
        try { await BlobStore.del(blobId); } catch (_) {}
      }
      C.toast("Photo removed");
      render("today");
    },
    async delCoolSpot(el) {
      if (!confirm("Delete this cool spot?")) return;
      const id = el.dataset.id;
      const spot = (Store.get().coolSpots || []).find((x) => x.id === id);
      Store.update((s) => {
        s.coolSpots = (s.coolSpots || []).filter((x) => x.id !== id);
      });
      if (spot && spot.blobId && typeof BlobStore !== "undefined") {
        try { await BlobStore.del(spot.blobId); } catch (_) {}
      }
      C.closeModal();
      C.toast("Deleted");
      render(current === "history" ? "history" : "today");
    },
    setCoachTab(el) { UI.coachTab = el.dataset.tab; render("coach"); },
    setVaultTab(el) { UI.vaultTab = el.dataset.tab; render("vault"); },
    setAnalyticsTab(el) { UI.analyticsTab = el.dataset.tab; render("analytics"); },
    setDocumentsTab(el) { UI.documentsTab = el.dataset.tab; render("documents"); },
    setKanbanTab(el) { UI.kanbanTab = el.dataset.tab; render("kanban"); },
    setPeopleTab(el) { UI.peopleTab = el.dataset.tab; render("people"); },
    setPipelineTab(el) { UI.pipelineTab = el.dataset.tab; render("pipeline"); },
    setResourcesTab(el) { UI.resourcesTab = el.dataset.tab; render("resources"); },
    setSectionsTab(el) { UI.sectionsTab = el.dataset.tab; render("sections"); },
    setCanvasTab(el) { UI.canvasTab = el.dataset.tab; render("canvas"); },
    coachQuickPrompt(el) {
      const ta = document.getElementById("coachPrompt");
      if (ta) ta.value = el.dataset.text || "";
      Actions.askCoach();
    },
    reviewWizardNext() { UI.reviewWizardStep = Math.min((UI.reviewWizardStep || 0) + 1, 4); render("reviews"); },
    reviewWizardBack() { UI.reviewWizardStep = Math.max((UI.reviewWizardStep || 0) - 1, 0); render("reviews"); },
    startProjectSession() {
      const pick = document.getElementById("buildProjectPick");
      const projId = (pick && pick.value) || Store.activeProjectId();
      if (!projId) return C.toast("Add or select a project first");
      const st = Store.projectStats();
      const note = val("buildSessionNote") || val("projSessionNote") || (st.next ? `Working on: ${st.next.goal}` : "");
      Store.update((s) => {
        s.meta.project = projId;
        s.activeProjectSession = {
          startedAt: Date.now(),
          note,
          milestoneIdx: st.nextIdx,
          projectId: projId,
        };
      });
      C.toast("Build block started");
      render("project");
    },
    startProjectSessionFor(el) {
      const projId = el.dataset.id;
      Store.update((s) => { s.meta.project = projId; });
      const st = Store.projectStats();
      Store.update((s) => {
        s.activeProjectSession = {
          startedAt: Date.now(),
          note: st.next ? `Working on: ${st.next.goal}` : "",
          milestoneIdx: st.nextIdx,
          projectId: projId,
        };
      });
      UI.projTab = "build";
      C.toast("Build block started"); render("project");
    },
    saveProjectSessionNote() {
      Store.update((s) => {
        if (s.activeProjectSession) s.activeProjectSession.note = val("projSessionNote");
      });
      C.toast("Note saved");
    },
    completeProjectSession() {
      const sess = Store.get().activeProjectSession;
      if (!sess) return;
      const minutes = Math.max(1, Math.round((Date.now() - sess.startedAt) / 60000));
      const projId = sess.projectId || Store.activeProjectId();
      const sessionId = uid();
      Store.update((s) => {
        s.projectSessions.push({
          id: sessionId, date: todayStr(), minutes,
          note: sess.note || val("projSessionNote"),
          milestoneIdx: sess.milestoneIdx,
          projectId: projId,
        });
        Store.appendSkillSession(s, {
          id: sessionId, date: todayStr(), track: "project", label: sess.note || "Build block",
          minutes, projectId: projId, refId: projId,
        });
        s.activeProjectSession = null;
      });
      UI.projTab = "home";
      C.toast(`Build block · ${minutes} min logged`); render("project");
    },
    cancelProjectSession() {
      Store.update((s) => { s.activeProjectSession = null; });
      UI.projTab = "home";
      render("project");
    },
    toggleProjectShip(el) {
      const key = el.dataset.key;
      Store.update((s) => {
        s.projectShip = s.projectShip || {};
        s.projectShip[key] = !s.projectShip[key];
      });
      render("project");
    },
    addProjNote() {
      const note = val("projNote");
      if (!note) return;
      Store.update((s) => s.projectLog.push({ id: uid(), date: todayStr(), note }));
      render("project");
    },
    delProjNote(el) { del("projectLog", el.dataset.id); render("project"); },

    /* FLUTE */
    setFluteTab(el) { UI.fluteTab = el.dataset.tab; UI.detailSheet = null; render("flute"); },
    setCseTab(el) { UI.cseTab = el.dataset.tab; UI.detailSheet = null; render("cse"); },
    closeDetailSheet() { UI.detailSheet = null; render(); },
    openFluteNode(el) {
      if (typeof Sounds !== "undefined") Sounds.tap();
      UI.detailSheet = { open: true, kind: "fluteNode", id: el.dataset.id };
      render("flute");
    },
    openFluteSong(el) {
      if (typeof Sounds !== "undefined") Sounds.tap();
      UI.detailSheet = { open: true, kind: "fluteSong", id: el.dataset.id };
      render("flute");
    },
    openDsaNode(el) {
      if (typeof Sounds !== "undefined") Sounds.tap();
      UI.detailSheet = { open: true, kind: "dsaNode", id: el.dataset.id };
      render("cse");
    },
    openAcadUnit(el) {
      if (typeof Sounds !== "undefined") Sounds.tap();
      UI.detailSheet = { open: true, kind: "acadUnit", id: el.dataset.id };
      render("academics");
    },
    toggleAcadUnit(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        for (const sub of Store.acad().subjects || []) {
          const u = (sub.units || []).find((x) => x.id === id);
          if (u) { u.done = !u.done; break; }
        }
      });
      if (typeof Sounds !== "undefined") Sounds.success();
      render("academics");
    },
    openPathNode(el) {
      const kind = el.dataset.kind;
      if (kind === "fluteNode") return Actions.openFluteNode(el);
      if (kind === "dsaNode") return Actions.openDsaNode(el);
    },
    openTrayCard(el) {
      const kind = el.dataset.kind;
      if (kind === "fluteSong") return Actions.openFluteSong(el);
    },
    saveDetailNotes(el) {
      const kind = el.dataset.kind, id = el.dataset.id, text = el.value;
      Store.update((s) => {
        if (kind === "fluteNode") {
          const n = (s.flutePath || []).find((x) => x.id === id);
          if (n) n.personalNotes = text;
        } else if (kind === "fluteSong") {
          const song = (s.fluteSongs || []).find((x) => x.id === id);
          if (song) { song.notes = text; song.personalNotes = text; }
        } else if (kind === "dsaNode") {
          const n = (s.dsaPath || []).find((x) => x.id === id);
          if (n) n.personalNotes = text;
        } else if (kind === "acadUnit") {
          for (const sub of Store.acad().subjects || []) {
            const u = (sub.units || []).find((x) => x.id === id);
            if (u) { u.personalNotes = text; break; }
          }
        }
      });
    },
    blurDetailMinutes(el) {
      const kind = el.dataset.kind, id = el.dataset.id, mins = parseInt(el.value, 10) || 20;
      Store.update((s) => {
        const arr = kind === "dsaNode" ? s.dsaPath : s.flutePath;
        const n = (arr || []).find((x) => x.id === id);
        if (n) { n.schedule = n.schedule || {}; n.schedule.minutes = mins; }
      });
    },
    blurDetailDueDate(el) {
      const kind = el.dataset.kind, id = el.dataset.id;
      Store.update((s) => {
        let entity, label = "Path step";
        if (kind === "dsaNode") {
          entity = (s.dsaPath || []).find((x) => x.id === id);
          label = "CSE";
        } else if (kind === "fluteNode") {
          entity = (s.flutePath || []).find((x) => x.id === id);
          label = "Flute";
        } else return;
        if (!entity) return;
        entity.dueDate = el.value || "";
        Store.syncEntityReminder(s, entity, label);
      });
      render();
    },
    blurDetailRemindTime(el) {
      const kind = el.dataset.kind, id = el.dataset.id;
      Store.update((s) => {
        let entity;
        if (kind === "dsaNode") entity = (s.dsaPath || []).find((x) => x.id === id);
        else if (kind === "fluteNode") entity = (s.flutePath || []).find((x) => x.id === id);
        else return;
        if (!entity) return;
        entity.remindTime = el.value || "09:00";
        if (entity.dueDate) Store.syncEntityReminder(s, entity, kind === "dsaNode" ? "CSE" : "Flute");
      });
    },
    addDetailResource(el) {
      const kind = el.dataset.kind, id = el.dataset.id;
      const title = val("detailResTitle"), url = val("detailResUrl");
      if (!title && !url) return C.toast("Title or URL required");
      Store.update((s) => {
        let entity;
        if (kind === "fluteNode") entity = (s.flutePath || []).find((x) => x.id === id);
        else if (kind === "fluteSong") entity = (s.fluteSongs || []).find((x) => x.id === id);
        else if (kind === "dsaNode") entity = (s.dsaPath || []).find((x) => x.id === id);
        else if (kind === "acadUnit") {
          for (const sub of Store.acad().subjects || []) {
            entity = (sub.units || []).find((x) => x.id === id);
            if (entity) break;
          }
        }
        if (!entity) return;
        entity.resources = entity.resources || [];
        entity.resources.push({ id: uid(), type: url ? "link" : "note", title: title || url, url, text: "" });
      });
      C.toast("Resource added"); render();
    },
    delDetailResource(el) {
      const kind = el.dataset.kind, id = el.dataset.id, rid = el.dataset.rid;
      Store.update((s) => {
        let entity;
        if (kind === "fluteNode") entity = (s.flutePath || []).find((x) => x.id === id);
        else if (kind === "fluteSong") entity = (s.fluteSongs || []).find((x) => x.id === id);
        else if (kind === "dsaNode") entity = (s.dsaPath || []).find((x) => x.id === id);
        else if (kind === "acadUnit") {
          for (const sub of Store.acad().subjects || []) {
            entity = (sub.units || []).find((x) => x.id === id);
            if (entity) break;
          }
        }
        if (entity && entity.resources) entity.resources = entity.resources.filter((r) => r.id !== rid);
      });
      render();
    },
    toggleFluteNodeDay(el) {
      const id = el.dataset.id, day = +el.dataset.day;
      Store.update((s) => {
        const n = (s.flutePath || []).find((x) => x.id === id);
        if (!n) return;
        n.schedule = n.schedule || { daysOfWeek: [], minutes: 20 };
        const i = n.schedule.daysOfWeek.indexOf(day);
        if (i >= 0) n.schedule.daysOfWeek.splice(i, 1);
        else n.schedule.daysOfWeek.push(day);
        n.schedule.daysOfWeek.sort((a, b) => a - b);
      });
      render("flute");
    },
    toggleDsaNodeDay(el) {
      const id = el.dataset.id, day = +el.dataset.day;
      Store.update((s) => {
        const n = (s.dsaPath || []).find((x) => x.id === id);
        if (!n) return;
        n.schedule = n.schedule || { daysOfWeek: [], minutes: 90 };
        const i = n.schedule.daysOfWeek.indexOf(day);
        if (i >= 0) n.schedule.daysOfWeek.splice(i, 1);
        else n.schedule.daysOfWeek.push(day);
        n.schedule.daysOfWeek.sort((a, b) => a - b);
      });
      render("cse");
    },
    masterFluteNode(el) {
      Store.update((s) => Store.advancePathNode(s.flutePath, el.dataset.id));
      if (typeof Sounds !== "undefined") { Sounds.unlock(); Sounds.haptic(20); }
      UI.detailSheet = null;
      C.toast("Node mastered"); render("flute");
    },
    masterDsaNode(el) {
      Store.update((s) => Store.advancePathNode(s.dsaPath, el.dataset.id));
      if (typeof Sounds !== "undefined") Sounds.unlock();
      UI.detailSheet = null;
      C.toast("Topic mastered"); render("cse");
    },
    startFluteSession(el) {
      const nodeId = el && el.dataset && el.dataset.id;
      Store.ensureFlutePath();
      const node = nodeId ? Store.fluteNodeById(nodeId) : Store.flutePathCurrent();
      const mins = (node && node.schedule && node.schedule.minutes) || (Store.get().fluteSettings && Store.get().fluteSettings.defaultMinutes) || 20;
      Store.update((s) => {
        s.activeFluteSession = {
          id: uid(), startedAt: Date.now(), nodeId: node ? node.id : null,
          label: node ? node.title : "Practice", targetMinutes: mins,
          checklist: [
            { id: uid(), label: "Warm-up / long tones", done: false },
            { id: uid(), label: node ? node.title : "Main focus", done: false },
            { id: uid(), label: "Cool down", done: false },
          ],
          metronome: false,
        };
      });
      UI.detailSheet = null;
      if (typeof Sounds !== "undefined") Sounds.tap();
      C.toast("Flute session started");
      render();
    },
    toggleFluteCheck(el) {
      Store.update((s) => {
        const sess = s.activeFluteSession;
        if (!sess || !sess.checklist) return;
        const c = sess.checklist.find((x) => x.id === el.dataset.id);
        if (c) c.done = !c.done;
      });
      render("flute");
    },
    completeFluteSession() {
      const sess = Store.get().activeFluteSession;
      if (!sess) return;
      const elapsed = Math.max(1, Math.round((Date.now() - (sess.startedAt || Date.now())) / 60000));
      Store.update((s) => {
        s.fluteSessions.push({
          id: uid(), date: todayStr(), startedAt: sess.startedAt, endedAt: Date.now(),
          minutes: Math.max(elapsed, sess.targetMinutes || 20), nodeId: sess.nodeId, label: sess.label, completed: true,
        });
        const l = Store.dayLog();
        l.fluteMin = (l.fluteMin || 0) + elapsed;
        if (l.fluteMin >= 20) l.checks.flute = true;
        s.activeFluteSession = null;
      });
      if (typeof Sounds !== "undefined") { Sounds.complete(); Sounds.haptic(30); }
      UI.fluteTab = "overview";
      C.toast("Session complete"); render("flute");
    },
    cancelFluteSession() {
      Store.update((s) => { s.activeFluteSession = null; });
      UI.fluteTab = "overview";
      render("flute");
    },
    startFluteRecording() {
      if (Actions._fluteRec && Actions._fluteRec.state === "recording") {
        Actions._fluteRec.stop();
        Actions._fluteRec = null;
        return;
      }
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
          const rec = new MediaRecorder(stream);
          const chunks = [];
          rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
          rec.onstop = async () => {
            stream.getTracks().forEach((t) => t.stop());
            Actions._fluteRec = null;
            const blob = new Blob(chunks, { type: "audio/webm" });
            const id = uid();
            if (typeof BlobStore !== "undefined") await BlobStore.put(id, blob);
            Store.update((s) => {
              s.fluteRecordings.push({
                id: uid(), date: todayStr(), weekSaturday: Store.saturdayOfWeek(new Date()),
                blobId: id, durationSec: 0, note: "",
              });
            });
            C.toast("Recording saved"); render("flute");
          };
          rec.start();
          Actions._fluteRec = rec;
          C.toast("Recording… tap Record again to stop");
        }).catch(() => Actions.triggerFluteRecFile());
      } else {
        Actions.triggerFluteRecFile();
      }
    },
    triggerFluteRecFile() {
      const inp = document.getElementById("fluteRecFile");
      if (inp) inp.click();
    },
    playFluteRecording(el) {
      const rec = (Store.get().fluteRecordings || []).find((r) => r.id === el.dataset.id);
      if (!rec || !rec.blobId || typeof BlobStore === "undefined") return;
      BlobStore.getObjectUrl(rec.blobId).then((url) => {
        if (!url) return C.toast("Recording missing");
        const a = new Audio(url);
        a.play();
      });
    },
    addFlute() {
      const minutes = num("fluteMin");
      if (!minutes) return C.toast("Enter minutes");
      Store.update((s) => s.fluteLog.push({ id: uid(), date: todayStr(), minutes, note: val("fluteNote") }));
      Store.update(() => { const l = Store.dayLog(); l.fluteMin = (l.fluteMin || 0) + minutes; if (l.fluteMin >= 20) l.checks.flute = true; });
      if (typeof Sounds !== "undefined") Sounds.success();
      C.toast("Practice logged"); render();
    },
    delFlute(el) { del("fluteLog", el.dataset.id); },
    addSong() {
      const name = val("songName");
      if (!name) return;
      Store.update((s) => s.fluteSongs.push({
        id: uid(), name, status: "learning", resources: [], notes: "",
        coverColor: DATA.tileColors[Math.abs(name.length) % DATA.tileColors.length],
      }));
      if (typeof Sounds !== "undefined") Sounds.tap();
      render("flute");
    },
    delSong(el) { del("fluteSongs", el.dataset.id); UI.detailSheet = null; render("flute"); },
    cycleSong(el) {
      const next = { learning: "playable", playable: "recorded", recorded: "learning" };
      Store.update((s) => { const song = s.fluteSongs.find((x) => x.id === el.dataset.id); if (song) song.status = next[song.status]; });
      render("flute");
    },

    startDsaSession() {
      Store.ensureDsaPath();
      const due = Store.dsaReSolveDue();
      const topic = Store.dsaTopicToday();
      const problemIds = due.slice(0, 5).map((d) => d.id);
      Store.update((s) => {
        s.activeDsaSession = {
          id: uid(), startedAt: Date.now(), topic: topic.topic,
          problemIds, done: [],
        };
      });
      UI.detailSheet = null;
      if (typeof Sounds !== "undefined") Sounds.tap();
      C.toast("DSA block started");
      render();
    },
    toggleDsaSessionProb(el) {
      Store.update((s) => {
        const sess = s.activeDsaSession;
        if (!sess) return;
        sess.done = sess.done || [];
        const i = sess.done.indexOf(el.dataset.id);
        if (i >= 0) sess.done.splice(i, 1);
        else sess.done.push(el.dataset.id);
      });
      render("cse");
    },
    completeDsaSession() {
      const sess = Store.get().activeDsaSession;
      if (!sess) return;
      const minutes = Math.max(1, Math.round((Date.now() - (sess.startedAt || Date.now())) / 60000));
      const langId = Store.get().meta.language || null;
      Store.update((s) => {
        Store.appendSkillSession(s, {
          id: uid(), date: todayStr(), track: "dsa", label: sess.topic || "DSA block",
          minutes, languageId: langId, refId: langId,
        });
        s.activeDsaSession = null;
      });
      if (typeof Sounds !== "undefined") Sounds.complete();
      UI.cseTab = "dashboard";
      C.toast(`Block complete · ${minutes} min logged`); render("cse");
    },
    cancelDsaSession() {
      Store.update((s) => { s.activeDsaSession = null; });
      UI.cseTab = "dashboard";
      render("cse");
    },

    toggleExperience(el) {
      const key = el.dataset.key;
      Store.update((s) => {
        s.settings.experience = s.settings.experience || {};
        s.settings.experience[key] = !!el.checked;
      });
      applyExperienceClass();
      render("settings");
    },
    toggleExperienceReduced(el) {
      Store.update((s) => {
        s.settings.experience = s.settings.experience || {};
        s.settings.experience.reducedMotion = !!el.checked;
      });
      applyExperienceClass();
      render("settings");
    },

    /* OPPORTUNITIES */
    filterOpp(el) {
      Store.update((s) => { s._oppFilter = el.dataset.id; });
      render();
    },
    addOpp() {
      const title = val("oppTitle");
      if (!title) return C.toast("Enter a title");
      Store.update((s) => s.opportunities.push({
        id: uid(), title, type: val("oppType"), status: val("oppStatus"),
        deadline: val("oppDeadline"), link: val("oppLink"), note: val("oppNote"),
      }));
      UI.oppTab = "pipeline";
      C.toast("Added to tracker"); render("opportunities");
    },
    setOppStatus(el) {
      Store.update((s) => {
        const o = s.opportunities.find((x) => x.id === el.dataset.id);
        if (!o) return;
        o.status = el.value;
        if (["Applied", "In progress", "Done"].includes(o.status)) {
          o.appliedAt = todayStr();
          s.meta.weeklyOpportunityApply = dateStr(weekStart());
        }
      });
      render();
    },
    markWeeklyApply() {
      Store.update((s) => { s.meta.weeklyOpportunityApply = dateStr(weekStart()); });
      if (typeof Audit !== "undefined") Audit.log("opp.weekly_apply", dateStr(weekStart()));
      C.toast("Marked — you applied/participated this week"); render();
    },
    toggleGroomingCheck(el) {
      Store.update(() => {
        const l = Store.dayLog();
        l.groomingChecks = l.groomingChecks || {};
        l.groomingChecks[el.dataset.id] = !l.groomingChecks[el.dataset.id];
      });
      render("today");
    },
    delOpp(el) { del("opportunities", el.dataset.id); },

    /* IDEAS */
    addIdea() {
      const text = val("ideaText");
      if (!text) return;
      Store.update((s) => s.ideas.push({ id: uid(), text, tag: val("ideaTag") || "idea", date: todayStr() }));
      render();
    },
    delIdea(el) { del("ideas", el.dataset.id); },
    promoteIdeaToTask(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        const idea = (s.ideas || []).find((x) => x.id === id);
        if (!idea) return;
        s.customTasks.push({ id: uid(), text: idea.text, cat: "idea", done: false, created: todayStr(), priority: 2, kanban: "todo" });
        s.ideas = s.ideas.filter((x) => x.id !== id);
      });
      if (typeof Sounds !== "undefined") Sounds.success();
      C.toast("Added to Kanban"); render("ideas");
    },
    promoteIdeaToGoal(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        const idea = (s.ideas || []).find((x) => x.id === id);
        if (!idea) return;
        s.goals.push({ id: uid(), title: idea.text, priority: 5, created: todayStr(), milestones: [], why: "", problem: "", solution: "" });
        s.ideas = s.ideas.filter((x) => x.id !== id);
      });
      if (typeof Sounds !== "undefined") Sounds.success();
      C.toast("Added to Goals"); render("ideas");
    },
    openGoalsMilestone(el) {
      const msId = el.dataset.id;
      Store.update((s) => {
        for (const g of s.goals || []) {
          const m = (g.milestones || []).find((x) => x.id === msId);
          if (m) { m.done = !m.done; break; }
        }
      });
      if (typeof Sounds !== "undefined") Sounds.tap();
      render("goals");
    },
    openCurrNode(el) {
      UI.currTab = "tracks";
      if (typeof Sounds !== "undefined") Sounds.tap();
      render("curriculum");
    },
    quickMealTray(el) {
      el.dataset.idx = el.dataset.id;
      Actions.quickMeal(el);
    },
    addHobbyIdea(el) {
      const name = el.dataset.name;
      Store.update((s) => s.ideas.push({ id: uid(), text: name, tag: "hobby", date: todayStr() }));
      C.toast(`"${name}" added to ideas`); render();
    },

    /* REVIEW */
    saveReview() {
      const s = Store.get();
      const workoutsWk = Object.entries(s.dailyLog).filter(([d, l]) => within7(d) && l.workoutId).length;
      const dsaWk = s.dsaLog.filter((d) => within7(d.date)).length;
      const fluteWk = s.fluteLog.filter((d) => within7(d.date)).length;
      const days = Object.entries(s.dailyLog).filter(([d]) => within7(d));
      const avgChecks = days.length ? Math.round(days.reduce((a, [, l]) => a + Object.values(l.checks).filter(Boolean).length, 0) / days.length) : 0;
      Store.update((st) => st.reviews.push({
        id: uid(), week: Store.currentWeek(), date: todayStr(),
        wins: val("revWins"), fails: val("revFails"), changes: val("revChanges"),
        scores: { workoutsWk, dsaWk, fluteWk, avgChecks },
      }));
      C.toast("Weekly review saved"); render();
    },
    delReview(el) { del("reviews", el.dataset.id); },

    /* EDITABLE CHECKLIST */
    addCheck() {
      const label = val("newCheckLabel");
      if (!label) return;
      const priority = +val("newCheckPrio") || PRIORITY.MED;
      const color = safeCssColor(val("newCheckColor")) || "";
      Store.update((s) => s.customChecks.push({
        id: "c_" + uid(), label, meta: "custom", priority, color, since: todayStr(),
      }));
      C.toast("Habit added"); render();
    },
    hideCheck(el) {
      const id = el.dataset.id;
      Store.update((s) => {
        // if it's a custom check, remove it outright; otherwise hide the default
        const wasCustom = s.customChecks.some((c) => c.id === id);
        if (wasCustom) s.customChecks = s.customChecks.filter((c) => c.id !== id);
        else if (!s.hiddenChecks.includes(id)) s.hiddenChecks.push(id);
      });
      render();
    },

    /* CUSTOM TASKS */
    pickTaskPriority(el) {
      const prio = +el.dataset.prio;
      const prefix = el.dataset.prefix || "newTask";
      const prioInp = document.getElementById(prefix + "Prio");
      const colorInp = document.getElementById(prefix + "Color");
      if (prioInp) prioInp.value = prio;
      if (colorInp) colorInp.value = priorityColor(prio);
      const picker = el.closest(".prio-picker");
      if (picker) {
        picker.querySelectorAll(".prio-pick-wrap").forEach((w) => w.classList.toggle("active", +w.dataset.prio === prio));
        picker.querySelectorAll(".prio-pick").forEach((b) => b.classList.toggle("active", +b.dataset.prio === prio));
      }
    },
    pickPriorityLevelColor(el) {
      const level = el.dataset.level;
      const col = safeCssColor(el.value);
      if (!col || !level) return;
      Store.update((s) => {
        s.settings.colors = s.settings.colors || {};
        s.settings.colors[level] = col;
      });
      const prefix = el.dataset.prefix;
      const prio = +el.dataset.prio;
      const wrap = el.closest(".prio-pick-wrap");
      const icon = wrap && wrap.querySelector(".prio-pick-icon");
      if (icon) icon.style.color = col;
      const prioInp = prefix && document.getElementById(prefix + "Prio");
      if (prioInp && +prioInp.value === prio) {
        const colorInp = document.getElementById(prefix + "Color");
        if (colorInp) colorInp.value = col;
      }
    },
    addCustomTask() {
      const text = val("newTaskText");
      if (!text) return;
      const cat = val("newTaskCat") || "general";
      const priority = +val("newTaskPrio") || PRIORITY.MED;
      const color = safeCssColor(val("newTaskColor")) || "";
      Store.update((s) => s.customTasks.push({
        id: uid(), text, cat, done: false, created: todayStr(), priority, color, kanban: "todo",
      }));
      C.toast("Task added"); render();
    },
    toggleCustomTask(el) {
      Store.update((s) => {
        const t = s.customTasks.find((x) => x.id === el.dataset.id);
        if (t) {
          t.done = !t.done;
          if (t.done) t.kanban = "done";
          else if (t.kanban === "done") t.kanban = "todo";
        }
      });
      render();
    },
    editCustomTask(el) {
      const t = Store.get().customTasks.find((x) => x.id === el.dataset.id);
      if (!t) return;
      C.openModal("Edit task", `
        <label class="field"><span>Task</span><input type="text" id="modalTaskText" value="${esc(t.text)}" /></label>
        <div class="row">
          <label class="field" style="margin:0;flex:1"><span>Category</span>
            <select id="modalTaskCat">${DATA.taskCategories.map((c) => `<option value="${c}"${c === t.cat ? " selected" : ""}>${c}</option>`).join("")}</select></label>
        </div>
        <label class="field"><span>Priority & color</span>${C.priorityPicker({ idPrefix: "modalTask", selected: t.priority || PRIORITY.MED, color: t.color })}</label>
      `, `<button class="btn" data-action="saveTaskModal" data-id="${esc(t.id)}">Save</button>
         <button class="btn ghost" data-action="closeModal">Cancel</button>`);
    },
    saveTaskModal(el) {
      const id = el.dataset.id;
      const text = val("modalTaskText").trim();
      if (!text) return C.toast("Task text required");
      Store.update((s) => {
        const t = s.customTasks.find((x) => x.id === id);
        if (!t) return;
        t.text = text;
        t.cat = val("modalTaskCat") || t.cat;
        t.priority = +val("modalTaskPrio") || PRIORITY.MED;
        t.color = safeCssColor(val("modalTaskColor")) || priorityColor(t.priority);
      });
      C.closeModal(); C.toast("Task updated"); render();
    },
    pickTaskColor(el) {
      const id = el.dataset.id;
      const color = safeCssColor(el.dataset.color);
      if (!color) return;
      Store.update((s) => { const t = s.customTasks.find((x) => x.id === id); if (t) t.color = color; });
      const inp = document.getElementById("modalTaskColor");
      if (inp) inp.value = color;
    },
    editHabitMeta(el) {
      const id = el.dataset.id;
      const meta = Store.checkMeta(id);
      const isCustom = (Store.get().customChecks || []).some((c) => c.id === id);
      const colors = (DATA.tileColors || []).map((c) => `<button type="button" class="color-dot" data-action="pickHabitColor" data-id="${esc(id)}" data-color="${c}" style="background:${c}"></button>`).join("");
      C.openModal("Habit settings", `
        <p class="note">${esc(meta.label)}</p>
        <label class="field"><span>Priority</span>
          <select id="modalHabitPrio"><option value="1"${meta.priority === 1 ? " selected" : ""}>High</option><option value="2"${meta.priority === 2 ? " selected" : ""}>Med</option><option value="3"${meta.priority === 3 ? " selected" : ""}>Low</option></select></label>
        <div class="field"><span>Tile color</span><div class="color-row">${colors}<input type="color" id="modalHabitColor" value="${meta.color || "#6ee7b7"}" class="color-swatch" /></div></div>
      `, `<button class="btn" data-action="saveHabitModal" data-id="${esc(id)}" data-custom="${isCustom ? "1" : ""}">Save</button>
         <button class="btn ghost" data-action="closeModal">Cancel</button>`);
    },
    saveHabitModal(el) {
      const id = el.dataset.id;
      const priority = +val("modalHabitPrio") || 2;
      const color = safeCssColor(val("modalHabitColor")) || "";
      Store.update((s) => {
        if (el.dataset.custom === "1") {
          const c = s.customChecks.find((x) => x.id === id);
          if (c) { c.priority = priority; c.color = color; }
        } else {
          s.checkOverrides = s.checkOverrides || {};
          s.checkOverrides[id] = { priority, color };
        }
      });
      C.closeModal(); render();
    },
    pickHabitColor(el) {
      const color = safeCssColor(el.dataset.color);
      if (!color) return;
      const inp = document.getElementById("modalHabitColor");
      if (inp) inp.value = color;
    },
    closeModal() { stopFitPhotoCamera(); C.closeModal(); },
    saveBlockModal(el) {
      const label = val("modalBlkLabel").trim();
      if (!label) return C.toast("Label required");
      const date = val("modalBlkDate");
      const start = val("modalBlkStart");
      const end = val("modalBlkEnd");
      const taskId = val("modalBlkTask") || null;
      const color = safeCssColor(val("modalBlkColor")) || "";
      const id = el.dataset.id;
      Store.update((s) => {
        if (id) {
          const b = s.timeBlocks.find((x) => x.id === id);
          if (b) Object.assign(b, { label, date, start, end, taskId, color });
        } else {
          s.timeBlocks.push({ id: uid(), date, start, end, label, taskId, color });
        }
      });
      C.closeModal(); C.toast("Block saved"); render("calendar");
    },
    deleteBlockModal(el) {
      if (!confirm("Delete this block?")) return;
      Store.update((s) => { s.timeBlocks = s.timeBlocks.filter((x) => x.id !== el.dataset.id); });
      C.closeModal(); render("calendar");
    },
    delCustomTask(el) { del("customTasks", el.dataset.id); },
    toggleTaskUrgent(el) { Store.update((s) => { const t = s.customTasks.find((x) => x.id === el.dataset.id); if (t) t.urgent = !t.urgent; }); render(); },
    toggleTaskImportant(el) { Store.update((s) => { const t = s.customTasks.find((x) => x.id === el.dataset.id); if (t) t.important = !t.important; }); render(); },
    cycleTaskEnergy(el) {
      const next = { undefined: "charging", "": "charging", charging: "draining", draining: "" };
      Store.update((s) => { const t = s.customTasks.find((x) => x.id === el.dataset.id); if (t) t.energy = next[t.energy || ""]; }); render();
    },
    cycleTaskMoney(el) {
      const next = { undefined: "high", "": "high", high: "low", low: "" };
      Store.update((s) => { const t = s.customTasks.find((x) => x.id === el.dataset.id); if (t) t.money = next[t.money || ""]; }); render();
    },

    /* THINK ABOUT */
    addThink() {
      const text = val("thinkText");
      if (!text) return;
      const id = uid();
      Store.update((s) => {
        s.thinkAbout = s.thinkAbout || [];
        s.thinkAbout.push({ id, text, date: todayStr() });
      });
      C.toast("Added to think-about board"); render();
    },
    delThink(el) { del("thinkAbout", el.dataset.id); },
    rerollThink() { UI.todayThinkId = null; render(); },

    /* CURRICULUM */
    setTrackStart(el) {
      Store.update((s) => { const t = trackById(s, el.dataset.track); if (t) t.startMonth = el.value; });
      render();
    },
    addTopic(el) {
      const tid = el.dataset.track;
      const title = val("tt_" + tid);
      if (!title) return C.toast("Enter a topic");
      const detail = val("td_" + tid);
      Store.update((s) => { const t = trackById(s, tid); if (t) t.topics.push({ id: uid(), title, detail, done: false }); });
      C.toast("Topic added"); render();
    },
    bulkTopics(el) {
      const tid = el.dataset.track;
      const raw = val("bulk_" + tid);
      if (!raw) return;
      const lines = raw.split("\n").map((x) => x.trim()).filter(Boolean);
      if (!lines.length) return;
      Store.update((s) => {
        const t = trackById(s, tid);
        if (t) lines.forEach((title) => t.topics.push({ id: uid(), title, detail: "", done: false }));
      });
      C.toast(`Added ${lines.length} topics`); render();
    },
    toggleTopicDone(el) {
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        const tp = t && t.topics.find((x) => x.id === el.dataset.id);
        if (tp) tp.done = !tp.done;
      });
      render();
    },
    moveTopic(el) {
      const dir = el.dataset.dir === "up" ? -1 : 1;
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        if (!t) return;
        const i = t.topics.findIndex((x) => x.id === el.dataset.id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= t.topics.length) return;
        [t.topics[i], t.topics[j]] = [t.topics[j], t.topics[i]];
      });
      render();
    },
    delTopic(el) {
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        if (t) t.topics = t.topics.filter((x) => x.id !== el.dataset.id);
      });
      render();
    },
    addTrack() {
      const name = val("newTrackName");
      if (!name) return C.toast("Enter a track name");
      const icon = val("newTrackIcon") || "◆";
      Store.update((s) => s.curriculum.tracks.push({ id: uid(), name, icon, startMonth: monthOf(), topics: [] }));
      C.toast("Track created"); render();
    },
    delTrack(el) {
      if (!confirm("Delete this whole track?")) return;
      Store.update((s) => { s.curriculum.tracks = s.curriculum.tracks.filter((t) => t.id !== el.dataset.track); });
      render();
    },
    reseedCurriculum() {
      if (!confirm("Load optional GATE curriculum templates? This replaces current curriculum tracks (logs and month focus are kept).")) return;
      Store.reseedCurriculum();
      C.toast("Recommended tracks loaded"); render();
    },
    async aiGenerateTrack() {
      const prompt = val("aiTrackPrompt");
      if (!prompt) return C.toast("Describe the track you want");
      const el = document.getElementById("aiTrackReply");
      if (el) el.textContent = "Generating with local Llama…";
      const existing = (Store.get().curriculum.tracks || []).map((t) => t.name).join(", ");
      try {
        const content = await ollamaChat([
          { role: "system", content: `You design study curriculum tracks. Reply with ONLY valid JSON (no markdown prose) matching:
{"name":"Track name","icon":"emoji","weeklyHours":6,"topics":[{"title":"Topic","detail":"optional","subtopics":[{"title":"Sub","hours":2}]}]}
Keep 4-8 topics, 2-5 subtopics each, realistic hours. Existing tracks: ${existing || "none"}.` },
          { role: "user", content: prompt },
        ]);
        const parsed = parseJsonFromLlm(content);
        const track = normalizeAiTrack(parsed);
        if (!track || !track.topics.length) {
          if (el) el.textContent = "Could not parse track JSON. Try a simpler prompt.\n\nRaw:\n" + content;
          UI.aiTrackDraft = null;
          return;
        }
        UI.aiTrackDraft = track;
        const preview = track.topics.map((t) => `• ${t.title} (${(t.subtopics || []).length} subs)`).join("\n");
        UI.aiTrackPreview = `${track.icon} ${track.name} · ${track.weeklyHours}h/wk\n\n${preview}\n\nClick "Add track" to save.`;
        if (el) el.textContent = UI.aiTrackPreview;
        C.toast("Track generated — review and add");
        render("curriculum");
      } catch (e) {
        if (el) el.textContent = "Ollama error — is it running? Same URL as Coach settings.\n\n" + (e.message || e);
        UI.aiTrackDraft = null;
      }
    },
    applyAiTrack() {
      const track = UI.aiTrackDraft;
      if (!track || !track.topics || !track.topics.length) return C.toast("Generate a track first");
      Store.update((s) => {
        s.curriculum = s.curriculum || { tracks: [] };
        s.curriculum.tracks.push(track);
      });
      UI.aiTrackDraft = null;
      UI.aiTrackPreview = "";
      UI.currTab = "tracks";
      C.toast("Track added"); render("curriculum");
    },

    /* HISTORY */
    openHistoryDay(el) {
      Store.update((s) => { s._historyDate = el.dataset.date; });
      render();
    },
    /* CURRICULUM SUBTOPICS */
    setTrackWeekly(el) {
      const v = Math.max(1, parseFloat(el.value) || 1);
      Store.update((s) => { const t = trackById(s, el.dataset.track); if (t) t.weeklyHours = v; });
      render();
    },
    toggleSub(el) {
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        const tp = t && t.topics.find((x) => x.id === el.dataset.topic);
        const st = tp && (tp.subtopics || []).find((x) => x.id === el.dataset.id);
        if (st) st.done = !st.done;
      });
      render();
    },
    editSubHours(el) {
      const v = Math.max(0, parseFloat(el.value) || 0);
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        const tp = t && t.topics.find((x) => x.id === el.dataset.topic);
        const st = tp && (tp.subtopics || []).find((x) => x.id === el.dataset.id);
        if (st) st.hours = v;
      });
      render();
    },
    delSub(el) {
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        const tp = t && t.topics.find((x) => x.id === el.dataset.topic);
        if (tp) tp.subtopics = (tp.subtopics || []).filter((x) => x.id !== el.dataset.id);
      });
      render();
    },
    addSub(el) {
      const topicId = el.dataset.topic;
      const title = val("ns_" + topicId);
      if (!title) return;
      const hours = Math.max(0, num("nh_" + topicId));
      Store.update((s) => {
        const t = trackById(s, el.dataset.track);
        const tp = t && t.topics.find((x) => x.id === topicId);
        if (tp) { tp.subtopics = tp.subtopics || []; tp.subtopics.push({ id: uid(), title, hours: hours || 4, done: false }); }
      });
      render();
    },

    /* GOALS */
    addGoal() {
      const title = val("goalTitle");
      if (!title) return C.toast("Enter a goal");
      const priority = clamp(Math.round(num("goalPriority")) || 5, 1, 10);
      Store.update((s) => s.goals.push({ id: uid(), title, why: val("goalWhy"), problem: val("goalProblem"), solution: val("goalSolution"), deadline: val("goalDeadline"), priority, created: todayStr(), milestones: [] }));
      C.toast("Goal created"); render();
    },
    delGoal(el) { del("goals", el.dataset.id); },
    setGoalPriority(el) {
      const v = clamp(Math.round(+el.value) || 5, 1, 10);
      Store.update((s) => { const g = s.goals.find((x) => x.id === el.dataset.id); if (g) g.priority = v; });
      render();
    },
    addMilestone(el) {
      const gid = el.dataset.goal;
      const text = val("ms_" + gid);
      if (!text) return;
      Store.update((s) => { const g = s.goals.find((x) => x.id === gid); if (g) { g.milestones = g.milestones || []; g.milestones.push({ id: uid(), text, done: false }); } });
      render();
    },
    toggleMilestone2(el) {
      Store.update((s) => {
        const g = s.goals.find((x) => x.id === el.dataset.goal);
        const m = g && g.milestones.find((x) => x.id === el.dataset.id);
        if (m) m.done = !m.done;
      });
      render();
    },
    delMilestone(el) {
      Store.update((s) => { const g = s.goals.find((x) => x.id === el.dataset.goal); if (g) g.milestones = g.milestones.filter((m) => m.id !== el.dataset.id); });
      render();
    },

    /* FOCUS / POMODORO */
    focusStart() { focusStart(); },
    focusPause() { focus.running = false; clearInterval(focus.id); focusPaint(); },
    focusReset() { clearInterval(focus.id); focus = freshFocus(); render(); },
    focusDistract() { focus.distractions++; focusPaint(); },
    focusSaveCfg() {
      const w = Math.max(1, num("workMin")), b = Math.max(1, num("breakMin"));
      focus.task = val("focusTask") || focus.task;
      Store.update((s) => { s.focusConfig = { workMin: w, breakMin: b }; });
      clearInterval(focus.id); // stop any running tick before we drop the handle, else it leaks
      focus = freshFocus(); render(); C.toast("Saved");
    },
    delFocus(el) { del("focusSessions", el.dataset.id); },

    /* JOURNAL / MOOD */
    setMood(el) {
      const m = +el.dataset.m;
      Store.update(() => { Store.dayLog().mood = m; });
      render();
    },

    /* FITNESS recovery */
    saveRecovery() {
      const sleep = num("sleepInput");
      Store.update(() => { const l = Store.dayLog(); l.sleepHours = sleep; });
      C.toast("Saved"); render();
    },
    setFitChartExercise(el) {
      UI.fitChartExerciseId = el.dataset.id;
      render("fitness");
    },

    /* VAULT */
    addNote() {
      const title = val("noteTitle");
      if (!title) return C.toast("Enter a title");
      Store.update((s) => s.notes.push({ id: uid(), title, body: val("noteBody"), date: todayStr() }));
      C.toast("Note saved"); render();
    },
    delNote(el) { del("notes", el.dataset.id); },

    /* CALENDAR / EXAMS */
    addExam() {
      const name = val("examName");
      if (!name) return C.toast("Enter exam name");
      const subjectId = val("examSubject") || null;
      Store.update((s) => s.exams.push({ id: uid(), name, date: val("examDate"), subjectId }));
      C.toast("Exam added"); render();
    },
    delExam(el) { del("exams", el.dataset.id); },

    /* ACADEMICS */
    setSemester(el) { Store.update((s) => { Store.acad().semester = el.value; }); },
    addSubject() {
      const name = val("subName");
      if (!name) return C.toast("Enter a subject name");
      const subj = { id: uid(), name, code: val("subCode"), credits: num("subCredits") || "", instructor: val("subInstructor"), units: [], attended: 0, total: 0, marks: [] };
      Store.update(() => { Store.acad().subjects.push(subj); });
      C.toast("Subject added"); render();
    },
    delSubject(el) {
      if (!confirm("Delete this subject and its syllabus, marks and attendance? (its classes and assignments are also removed)")) return;
      const id = el.dataset.id;
      Store.update(() => {
        const a = Store.acad();
        a.subjects = a.subjects.filter((x) => x.id !== id);
        a.classes = a.classes.filter((c) => c.subjectId !== id);
        a.assignments = a.assignments.filter((x) => x.subjectId !== id);
      });
      render();
    },
    addUnit(el) {
      const sid = el.dataset.id;
      const title = val("unit_" + sid);
      if (!title) return;
      Store.update(() => { const sub = Store.subjectById(sid); if (sub) { sub.units = sub.units || []; sub.units.push({ id: uid(), title, done: false }); } });
      render();
    },
    toggleUnit(el) {
      Store.update(() => { const sub = Store.subjectById(el.dataset.subject); const u = sub && (sub.units || []).find((x) => x.id === el.dataset.id); if (u) u.done = !u.done; });
      render();
    },
    delUnit(el) {
      Store.update(() => { const sub = Store.subjectById(el.dataset.subject); if (sub) sub.units = (sub.units || []).filter((x) => x.id !== el.dataset.id); });
      render();
    },
    addClass() {
      const subjectId = val("clsSubject");
      if (!subjectId) return C.toast("Pick a subject");
      Store.update(() => { Store.acad().classes.push({ id: uid(), subjectId, weekday: val("clsDay"), start: val("clsStart"), end: val("clsEnd"), room: val("clsRoom") }); });
      C.toast("Class added"); render();
    },
    delClass(el) {
      Store.update(() => { const a = Store.acad(); a.classes = a.classes.filter((c) => c.id !== el.dataset.id); });
      render();
    },
    pickAcadDay(el) {
      UI.acadTimetableDay = +el.dataset.day;
      render("academics");
    },
    acadQuickAdd(el) {
      const wd = +el.dataset.day;
      const type = val("acadQuickType");
      const title = val("acadQuickTitle").trim();
      const subjectId = val("acadQuickSubject");
      const start = val("acadQuickStart");
      const end = val("acadQuickEnd");
      const room = val("acadQuickRoom");
      if (type === "class") {
        if (!subjectId) return C.toast("Pick a subject for the class");
        Store.update(() => {
          Store.acad().classes.push({ id: uid(), subjectId, weekday: wd, start, end, room });
        });
        C.toast("Class added");
      } else if (type === "study") {
        const label = title || (subjectId ? Store.subjectName(subjectId) + " study" : "Study block");
        Store.update((s) => {
          s.planEntries = s.planEntries || [];
          s.planEntries.push({ id: uid(), date: nextDateForWeekday(wd), label, track: "academics", subjectId: subjectId || null });
        });
        C.toast("Study block added to plan");
      } else {
        if (!title) return C.toast("Enter assignment title");
        Store.update(() => {
          Store.acad().assignments.push({ id: uid(), title, subjectId: subjectId || null, due: nextDateForWeekday(wd), done: false });
        });
        C.toast("Assignment added");
      }
      render("academics");
    },
    addCountRule() {
      const label = val("newCountRuleLabel").trim();
      const count = Math.max(1, num("newCountRuleCount") || 1);
      const period = val("newCountRulePeriod") || "daily";
      if (!label) return C.toast("Enter a label");
      Store.update(() => {
        Store.ensureCountRules().push({ id: uid(), label, count, period, weekday: period === "weekly" ? new Date().getDay() : null, view: "today" });
      });
      C.toast("Target added");
      render();
    },
    bumpCountRule(el) {
      Store.update(() => { Store.bumpCountRule(el.dataset.id); });
      render();
    },
    delCountRule(el) {
      Store.update((s) => { s.countRules = (s.countRules || []).filter((r) => r.id !== el.dataset.id); });
      render();
    },
    addHubReminder() {
      const text = val("hubRemText").trim();
      if (!text) return C.toast("Enter reminder text");
      const kind = val("hubRemKind") || "daily";
      Store.update((s) => {
        s.reminders.push({ id: uid(), text, kind, date: kind === "once" ? todayStr() : null, weekday: kind === "weekly" ? new Date().getDay() : null, dom: 1, time: "", created: todayStr() });
      });
      C.toast("Reminder added");
      render();
    },
    addHubTask() {
      const text = val("hubTaskText").trim();
      if (!text) return C.toast("Enter task text");
      Store.update((s) => {
        s.customTasks.push({ id: uid(), text, cat: "general", done: false, created: todayStr(), priority: PRIORITY.MED });
      });
      C.toast("Task added");
      render();
    },
    addAssignment() {
      const title = val("asgTitle");
      if (!title) return C.toast("Enter an assignment");
      Store.update(() => { Store.acad().assignments.push({ id: uid(), title, subjectId: val("asgSubject") || null, due: val("asgDue"), done: false }); });
      C.toast("Assignment added"); render();
    },
    toggleAssignment(el) {
      Store.update(() => { const x = Store.acad().assignments.find((a) => a.id === el.dataset.id); if (x) x.done = !x.done; });
      render();
    },
    delAssignment(el) {
      Store.update(() => { const a = Store.acad(); a.assignments = a.assignments.filter((x) => x.id !== el.dataset.id); });
      render();
    },
    startStudySession() {
      const subId = val("studySubject") || "";
      const targetMin = Math.max(15, parseInt(val("studyMinutes"), 10) || 45);
      const label = subId ? Store.subjectName(subId) : (val("studyLabel") || "Study block");
      Store.update((s) => {
        s.activeStudySession = { id: uid(), startedAt: Date.now(), subjectId: subId || null, label, targetMin };
      });
      if (typeof Sounds !== "undefined") Sounds.tap();
      C.toast("Study session started");
      render();
    },
    completeStudySession() {
      Store.update((s) => {
        const sess = s.activeStudySession;
        if (!sess) return;
        const min = Math.max(1, Math.round((Date.now() - sess.startedAt) / 60000));
        const log = Store.dayLog();
        log.studyMin = (log.studyMin || 0) + min;
        Store.appendSkillSession(s, {
          id: uid(), date: todayStr(), track: "study", label: sess.label || "Study",
          minutes: min, subjectId: sess.subjectId || null, refId: sess.subjectId || null,
        });
        s.activeStudySession = null;
      });
      if (typeof Sounds !== "undefined") Sounds.complete();
      C.toast("Study block logged"); render("academics");
    },
    pushAsgToToday(el) {
      const a = Store.acad().assignments.find((x) => x.id === el.dataset.id);
      if (!a) return;
      Store.update((s) => {
        s.customTasks.push({
          id: uid(), text: a.title, cat: "academics", done: false, created: todayStr(),
          priority: 1, kanban: "todo", note: a.due ? "Due " + a.due : "",
        });
      });
      if (typeof Sounds !== "undefined") Sounds.success();
      C.toast("Added to Kanban / Today"); render("academics");
    },
    addMark(el) {
      const sid = el.dataset.id;
      const label = val("mkLabel_" + sid);
      if (!label) return C.toast("Enter a label");
      Store.update(() => { const sub = Store.subjectById(sid); if (sub) { sub.marks = sub.marks || []; sub.marks.push({ id: uid(), label, score: num("mkScore_" + sid), max: num("mkMax_" + sid) || 100 }); } });
      render();
    },
    delMark(el) {
      Store.update(() => { const sub = Store.subjectById(el.dataset.subject); if (sub) sub.marks = (sub.marks || []).filter((m) => m.id !== el.dataset.id); });
      render();
    },
    attend(el) {
      const sid = el.dataset.id, kind = el.dataset.kind;
      Store.update(() => {
        const sub = Store.subjectById(sid);
        if (!sub) return;
        sub.attended = sub.attended || 0; sub.total = sub.total || 0;
        if (kind === "present") { sub.attended++; sub.total++; }
        else if (kind === "absent") { sub.total++; }
        else if (kind === "undo" && sub.total > 0) { sub.total--; if (sub.attended > sub.total) sub.attended = sub.total; }
      });
      render();
    },

    /* ARENA (Codeforces + LeetCode) */
    setCfHandle(el) { Store.update(() => { Store.coding().cfHandle = el.value.trim(); }); },
    setLcUser(el) { Store.update(() => { Store.coding().lcUser = el.value.trim(); }); },
    setCcHandle(el) { Store.update(() => { Store.coding().ccHandle = el.value.trim(); }); },
    setHrHandle(el) { Store.update(() => { Store.coding().hrHandle = el.value.trim(); }); },
    setLcApi(el) { Store.update(() => { Store.coding().lcApi = el.value.trim() || "https://alfa-leetcode-api.onrender.com"; }); },
    saveManualPlatformStats() {
      const c = Store.coding();
      if (c.ccHandle) Store.setPlatformStat("cc", c.ccHandle, { solved: num("ccSolvedManual") });
      if (c.hrHandle) Store.setPlatformStat("hr", c.hrHandle, { solved: num("hrSolvedManual") });
      C.toast("Manual stats saved"); render("cse");
    },
    addFriend() {
      const name = val("frName");
      if (!name) return C.toast("Enter a name");
      Store.update(() => {
        Store.coding().friends.push({
          id: uid(), name, cf: val("frCf"), lc: val("frLc"), cc: val("frCc"), hr: val("frHr"),
        });
      });
      C.toast("Friend added — tap Refresh"); render();
    },
    delFriend(el) {
      const id = el.dataset.id;
      Store.update(() => { const c = Store.coding(); c.friends = c.friends.filter((f) => f.id !== id); });
      render();
    },
    refreshCoding() { refreshCoding(); },

    /* CAPTURE / INBOX / FOLLOW-UPS */
    capture() {
      const text = val("capText");
      if (!text) return;
      Store.update((s) => { s.inbox = s.inbox || []; s.inbox.push({ id: uid(), text, date: todayStr() }); });
      C.toast("Captured"); render();
    },
    quickCapture() {
      const text = window.prompt("Quick capture — dump anything:");
      if (!text || !text.trim()) return;
      Store.update((s) => { s.inbox = s.inbox || []; s.inbox.push({ id: uid(), text: text.trim(), date: todayStr() }); });
      C.toast("Captured to Inbox");
      if (current === "inbox") render();
    },
    triage(el) {
      const id = el.dataset.id, to = el.dataset.to;
      const item = (Store.get().inbox || []).find((x) => x.id === id);
      if (!item) return;
      Store.update((s) => {
        if (to === "task") s.customTasks.push({ id: uid(), text: item.text, cat: "general", done: false, created: todayStr() });
        else if (to === "idea") s.ideas.push({ id: uid(), text: item.text, tag: "idea", date: todayStr() });
        else if (to === "note") s.notes.push({ id: uid(), title: item.text.slice(0, 60), body: item.text, date: todayStr() });
        else if (to === "followup") { s.followUps = s.followUps || []; s.followUps.push({ id: uid(), text: item.text, who: "", due: "", done: false, created: todayStr() }); }
        s.inbox = s.inbox.filter((x) => x.id !== id);
      });
      C.toast("Moved to " + to); render();
    },
    delInboxItem(el) { del("inbox", el.dataset.id); },
    addFollowUp() {
      const text = val("fuText");
      if (!text) return C.toast("Enter what you're waiting for");
      Store.update((s) => { s.followUps = s.followUps || []; s.followUps.push({ id: uid(), text, who: val("fuWho"), due: val("fuDue"), done: false, created: todayStr() }); });
      C.toast("Tracking it"); render();
    },
    toggleFollowUp(el) {
      Store.update((s) => { const f = (s.followUps || []).find((x) => x.id === el.dataset.id); if (f) f.done = !f.done; });
      render();
    },
    delFollowUp(el) { del("followUps", el.dataset.id); },

    /* HORIZON — milestones + countdowns */
    addMilestoneTop() {
      const title = val("msTitle");
      if (!title) return C.toast("Enter a title");
      Store.update((s) => { s.milestones = s.milestones || []; s.milestones.push({ id: uid(), title, date: val("msDate"), note: val("msNote"), lead: Math.max(1, num("msLead") || 60), checklist: [] }); });
      C.toast("Added to horizon"); render();
    },
    promoteMilestone() {
      const [kind, id] = (val("msFrom") || "").split(":");
      if (!kind || !id) return C.toast("Pick an item to promote");
      const s0 = Store.get();
      let title = "", date = "";
      if (kind === "opp") { const o = (s0.opportunities || []).find((x) => x.id === id); if (o) { title = o.title; date = o.deadline; } }
      else if (kind === "exam") { const e = (s0.exams || []).find((x) => x.id === id); if (e) { title = e.name; date = e.date; } }
      if (!title) return;
      Store.update((s) => { s.milestones = s.milestones || []; s.milestones.push({ id: uid(), title, date, note: "", lead: 60, checklist: [], linkType: kind, linkId: id }); });
      C.toast("Promoted to horizon"); render();
    },
    delMs(el) { del("milestones", el.dataset.id); },
    addMsItem(el) {
      const mid = el.dataset.ms;
      const text = val("msi_" + mid);
      if (!text) return;
      Store.update((s) => { const m = (s.milestones || []).find((x) => x.id === mid); if (m) { m.checklist = m.checklist || []; m.checklist.push({ id: uid(), text, done: false }); } });
      render();
    },
    toggleMsItem(el) {
      Store.update((s) => { const m = (s.milestones || []).find((x) => x.id === el.dataset.ms); const c = m && (m.checklist || []).find((x) => x.id === el.dataset.id); if (c) c.done = !c.done; });
      render();
    },
    delMsItem(el) {
      Store.update((s) => { const m = (s.milestones || []).find((x) => x.id === el.dataset.ms); if (m) m.checklist = (m.checklist || []).filter((x) => x.id !== el.dataset.id); });
      render();
    },

    /* NUTRITION */
    addMeal() {
      const name = val("mealName");
      if (!name) return C.toast("What did you eat?");
      Store.update((s) => Store.nutri().meals.push({
        id: uid(), date: todayStr(), slot: val("mealSlot") || "snack", name,
        protein: num("mealProtein"), kcal: num("mealKcal"),
        carbs: num("mealCarbs"), fat: num("mealFat"), note: "",
      }));
      syncProteinCheck();
      C.toast("Meal logged"); render();
    },
    quickMeal(el) {
      const f = (DATA.proteinFoods || [])[+el.dataset.idx];
      if (!f) return;
      Store.update(() => Store.nutri().meals.push({
        id: uid(), date: todayStr(), slot: "snack", name: f.food,
        protein: f.protein, kcal: f.kcal || 0, carbs: 0, fat: 0, note: "",
      }));
      syncProteinCheck();
      C.toast(f.food + " · " + f.protein + "g"); render();
    },
    delMeal(el) {
      Store.update(() => {
        const n = Store.nutri();
        const m = n.meals.find((x) => x.id === el.dataset.id);
        if (m && m.planKey) {
          const parts = m.planKey.split("|");
          if (parts.length === 2) {
            const row = Store.mealPlanSlot(parts[0], parts[1]);
            row.eaten = false;
            row.mealId = null;
          }
        }
        n.meals = n.meals.filter((x) => x.id !== el.dataset.id);
      });
      render();
    },
    addWater(el) {
      const ml = +el.dataset.ml || 0;
      Store.update(() => { const n = Store.nutri(); const d = todayStr(); n.water[d] = Math.max(0, (+n.water[d] || 0) + ml); });
      render();
    },
    setNutriTarget(el) {
      const field = el.dataset.field; const v = Math.max(0, parseFloat(el.value) || 0);
      Store.update(() => { Store.nutri()[field] = v; });
    },
    saveNutriNote(el) {
      const v = el.value;
      Store.update(() => { Store.nutri().notes[todayStr()] = v; });
    },
    setNutriTab(el) { UI.nutriTab = el.dataset.tab; render("nutrition"); },
    saveMealPlan(el) {
      const date = el.dataset.date;
      const slot = el.dataset.slot;
      const field = el.dataset.field || "text";
      Store.update(() => {
        if (slot === "grocery") {
          Store.mealPlanDay(date).grocery = el.value;
          return;
        }
        const row = Store.mealPlanSlot(date, slot);
        if (field === "text") row.text = el.value;
        else row[field] = parseFloat(el.value) || 0;
      });
    },
    eatPlannedMeal(el) {
      const date = el.dataset.date;
      const slot = el.dataset.slot;
      const row = Store.mealPlanSlot(date, slot);
      if (!row.text) return C.toast("Plan this meal first");
      if (row.eaten && row.mealId) return C.toast("Already logged");
      Store.update((s) => {
        const meal = {
          id: uid(), date, slot: slot === "snacks" ? "snack" : slot,
          name: row.text, protein: row.protein || 0, kcal: row.kcal || 0,
          carbs: row.carbs || 0, fat: row.fat || 0,
          planKey: `${date}|${slot}`, note: "from plan",
        };
        Store.nutri().meals.push(meal);
        row.eaten = true;
        row.mealId = meal.id;
        if (date === todayStr()) {
          const l = Store.dayLog();
          if (Store.proteinLogged() >= Store.proteinTarget()) l.checks.protein = true;
        }
      });
      C.toast("Logged from plan"); render("nutrition");
    },
    logBodyWeight() {
      const w = parseFloat(val("bodyWeightInput"));
      if (!w || w <= 0) return C.toast("Enter weight in kg");
      Store.update((s) => {
        s.bodyWeightLog = s.bodyWeightLog || [];
        const existing = s.bodyWeightLog.find((x) => x.date === todayStr());
        if (existing) existing.weightKg = w;
        else s.bodyWeightLog.push({ id: uid(), date: todayStr(), weightKg: w, note: val("bodyWeightNote") || "" });
        s.meta.profile.bodyWeightKg = w;
      });
      C.toast("Weight logged"); render("nutrition");
    },
    delBodyWeight(el) {
      Store.update((s) => { s.bodyWeightLog = (s.bodyWeightLog || []).filter((x) => x.id !== el.dataset.id); });
      render("nutrition");
    },
    mealWeekShift(el) {
      const dir = +el.dataset.dir;
      if (dir === 0) { UI.mealWeek = null; return render("nutrition"); }
      const base = UI.mealWeek ? new Date(UI.mealWeek + "T00:00:00") : weekStart();
      base.setDate(base.getDate() + dir * 7);
      UI.mealWeek = dateStr(weekStart(base));
      render("nutrition");
    },
    copyGroceryList() {
      const ui = UI;
      const base = ui.mealWeek ? new Date(ui.mealWeek + "T00:00:00") : weekStart();
      const monday = weekStart(base);
      const lines = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday); d.setDate(monday.getDate() + i);
        const g = Store.mealPlanDay(dateStr(d)).grocery;
        if (g) lines.push(g);
      }
      const text = lines.join("\n");
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => C.toast("Copied"));
      else C.toast("Copy from the textarea");
    },

    /* DOCUMENT VAULT */
    async addDocument() {
      const title = val("docTitle").trim();
      if (!title) return C.toast("Title required");
      const fileEl = document.getElementById("docFile");
      const file = fileEl && fileEl.files && fileEl.files[0];
      const finish = (data, mime, size, blobId) => {
        if (Store.documentsTotalSize() + size > DOC_VAULT_MAX) return C.toast("Vault full (12 MB max)");
        const id = blobId || uid();
        Store.update((s) => {
          s.documents = s.documents || [];
          s.documents.push({
            id, title, category: val("docCategory") || "Other",
            note: val("docNote") || "", expiry: val("docExpiry") || "",
            mime, size, added: Date.now(), blobId: blobId || null, data: data || null,
          });
        });
        C.toast("Saved to vault"); render("documents");
      };
      if (!file) return finish(null, "", 0, null);
      if (file.size > DOC_MAX_BYTES) return C.toast("Max 2 MB per file");
      const mime = file.type || "application/octet-stream";
      if (!DOC_ALLOW_MIME.has(mime) && !/\.(pdf|png|jpe?g|webp|txt|md)$/i.test(file.name)) {
        return C.toast("Allowed: PDF, PNG, JPG, WEBP, TXT, MD");
      }
      if (typeof BlobStore !== "undefined" && BlobStore.put) {
        const blobId = uid();
        try {
          await BlobStore.put(blobId, file);
          finish(null, mime, file.size, blobId);
          return;
        } catch (e) {
          console.warn("BlobStore put failed, falling back to inline", e);
        }
      }
      const reader = new FileReader();
      reader.onload = () => {
        const b64 = String(reader.result || "").split(",")[1] || "";
        finish(b64, mime, file.size, null);
      };
      reader.onerror = () => C.toast("Could not read file");
      reader.readAsDataURL(file);
    },
    async delDoc(el) {
      if (!confirm("Delete this document from the vault?")) return;
      const doc = (Store.get().documents || []).find((d) => d.id === el.dataset.id);
      if (doc && doc.blobId && typeof BlobStore !== "undefined") {
        try { await BlobStore.del(doc.blobId); } catch (_) {}
      }
      Store.update((s) => { s.documents = (s.documents || []).filter((d) => d.id !== el.dataset.id); });
      render("documents");
    },
    async downloadDoc(el) {
      const d = (Store.get().documents || []).find((x) => x.id === el.dataset.id);
      if (!d) return C.toast("Document not found");
      const name = (d.title || "document").replace(/[^\w.-]+/g, "_");
      try {
        if (d.blobId && typeof BlobStore !== "undefined") {
          const url = await BlobStore.getObjectUrl(d.blobId);
          if (!url) return C.toast("File missing from vault");
          const a = document.createElement("a");
          a.href = url;
          a.download = name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          return;
        }
        if (!d.data) return C.toast("No file attached");
        const a = document.createElement("a");
        a.href = `data:${d.mime || "application/octet-stream"};base64,${d.data}`;
        a.download = name;
        a.click();
      } catch (_) { C.toast("Download failed"); }
    },
    openCalDay(el) {
      const date = el.dataset.date;
      if (!date) return;
      UI.calWeek = dateStr(weekStart(new Date(date + "T00:00:00")));
      UI.calMode = "week";
      render("calendar");
    },

    /* CUSTOM SECTIONS */
    addSection() {
      const name = val("secName");
      if (!name) return C.toast("Name your section");
      Store.update((s) => { s.customSections = s.customSections || []; s.customSections.push({ id: uid(), name, icon: "", layout: val("secLayout") || "log", fields: [], items: [] }); });
      C.toast("Section created"); render();
    },
    delSection(el) {
      if (!confirm("Delete this section and all its entries?")) return;
      del("customSections", el.dataset.id);
    },
    openSection(el) { UI.sectionId = el.dataset.id; render("section"); },
    gotoSections() { UI.sectionId = null; render("sections"); },
    addSectionField(el) {
      const sid = el.dataset.id;
      const label = val("fldLabel_" + sid);
      if (!label) return C.toast("Field label?");
      const type = val("fldType_" + sid) || "text";
      Store.update((s) => { const sec = s.customSections.find((x) => x.id === sid); if (sec) { sec.fields = sec.fields || []; sec.fields.push({ key: "f" + uid().slice(0, 6), label, type }); } });
      render();
    },
    delSectionField(el) {
      const sid = el.dataset.section, key = el.dataset.id;
      Store.update((s) => { const sec = s.customSections.find((x) => x.id === sid); if (sec) sec.fields = (sec.fields || []).filter((f) => f.key !== key); });
      render();
    },
    addSectionItem(el) {
      const sid = el.dataset.id;
      const sec = Store.sectionById(sid);
      if (!sec) return;
      const values = {};
      (sec.fields || []).forEach((f) => {
        const node = document.getElementById(`si_${sid}_${f.key}`);
        if (!node) return;
        values[f.key] = f.type === "checkbox" ? node.checked : node.value.trim();
      });
      Store.update((s) => { const x = s.customSections.find((y) => y.id === sid); if (x) { x.items = x.items || []; x.items.push({ id: uid(), date: todayStr(), values }); } });
      C.toast("Entry added"); render();
    },
    delSectionItem(el) {
      const sid = el.dataset.section, id = el.dataset.id;
      Store.update((s) => { const sec = s.customSections.find((x) => x.id === sid); if (sec) sec.items = (sec.items || []).filter((i) => i.id !== id); });
      render();
    },

    /* IDEA CANVAS */
    canvasAddNode() {
      if (typeof CanvasEngine !== "undefined") CanvasEngine.addNode(120, 120, "New note");
    },
    canvasZoomIn() { if (typeof CanvasEngine !== "undefined") CanvasEngine.zoomBy(1.15); },
    canvasZoomOut() { if (typeof CanvasEngine !== "undefined") CanvasEngine.zoomBy(0.87); },
    canvasFit() { if (typeof CanvasEngine !== "undefined") CanvasEngine.fitView(); },
    canvasResetView() { if (typeof CanvasEngine !== "undefined") CanvasEngine.resetView(); },
    addCanvasNode() { Actions.canvasAddNode(); },

    /* NESTED REVIEWS */
    setReviewLevel(el) { UI.reviewLevel = el.dataset.level; UI.reviewWizardStep = 0; render("reviews"); },
    openReviewLevel(el) {
      UI.reviewLevel = el.dataset.level || "weekly";
      UI.reviewsTab = "wizard";
      UI.reviewWizardStep = 0;
      render("reviews");
    },
    saveLevelReview() {
      const level = UI.reviewLevel || "weekly";
      const capture = val("rvCapture"), review = val("rvReview"), plan = val("rvPlan");
      if (!capture && !review && !plan) return C.toast("Write something first");
      const score = clamp(Math.round(num("rvScore")) || 5, 1, 10);
      const metrics = Store.reviewMetrics(level);
      Store.update((s) => s.reviews.push({ id: uid(), level, date: todayStr(), capture, review, plan, score, metrics }));
      UI.reviewWizardStep = 0;
      UI.reviewsTab = "log";
      if (typeof Sounds !== "undefined") Sounds.complete();
      C.toast(level + " review saved"); render("reviews");
    },

    /* IDENTITY / VISION / WHEEL */
    setVision(el) { Store.update(() => { Store.self_().vision = el.value; }); },
    setAntiVision(el) { Store.update(() => { Store.self_().antiVision = el.value; }); },
    setWheel(el) {
      const key = el.dataset.key, v = clamp(Math.round(+el.value) || 0, 0, 10);
      Store.update(() => { Store.self_().wheel[key] = v; });
      render();
    },
    addIdentity() {
      const text = val("idText");
      if (!text) return;
      Store.update(() => { Store.self_().identities.push({ id: uid(), text, status: "aspirational" }); });
      C.toast("Identity added"); render();
    },
    cycleIdentity(el) {
      const order = DATA.identityStatuses;
      Store.update(() => {
        const it = Store.self_().identities.find((x) => x.id === el.dataset.id);
        if (it) it.status = order[(order.indexOf(it.status) + 1) % order.length];
      });
      render();
    },
    delIdentity(el) {
      Store.update(() => { const sf = Store.self_(); sf.identities = sf.identities.filter((x) => x.id !== el.dataset.id); });
      render();
    },

    /* SETTINGS */
    setTheme(el) {
      Store.update((s) => { s.settings.theme = el.dataset.theme; });
      applyTheme(); render();
    },
    savePriorityColors() {
      Store.update((s) => {
        s.settings.colors = {
          high: safeCssColor(val("colorHigh")) || "#fca5a5",
          med: safeCssColor(val("colorMed")) || "#fcd34d",
          low: safeCssColor(val("colorLow")) || "#93c5fd",
        };
      });
      C.toast("Priority colors saved"); render();
    },
    addFreeze() { Store.update((s) => { s.streakFreezes = (s.streakFreezes || 0) + 1; }); render(); },
    toggleNotifications() { toggleNotifications(); },
    toggleReviewNudges(el) {
      Store.update((s) => { s.settings.reviewNudges = !!el.checked; });
      C.toast(el.checked ? "Review nudges on" : "Review nudges off");
    },
    testNotification() { notify("L", "Loud reminder test", { loud: true }); },
    exportCanvas() { exportCanvas(); },

    /* SEARCH navigation */
    gotoView(el) {
      document.getElementById("searchResults").classList.remove("show");
      const si = document.getElementById("searchInput");
      if (si) si.value = "";
      const v = normalizeView(el.dataset.view || "today");
      if (v.startsWith("section:")) { UI.sectionId = v.slice(8); render("section"); }
      else render(v);
    },

    /* REMINDERS */
    addReminder() {
      const text = val("remText");
      if (!text) return C.toast("Enter a reminder");
      const kind = val("remKind") || "once";
      Store.update((s) => s.reminders.push({
        id: uid(), text, kind,
        weekday: val("remWeekday"), dom: val("remDom"), date: val("remDate"), time: val("remTime"),
        created: todayStr(),
      }));
      C.toast("Reminder added"); render();
    },
    delReminder(el) { del("reminders", el.dataset.id); },
    toggleReminderDone(el) {
      const id = el.dataset.id;
      Store.update(() => { const l = Store.dayLog(); l.remindersDone = l.remindersDone || {}; l.remindersDone[id] = !l.remindersDone[id]; });
      render();
    },
    openCurrTrack(el) {
      UI.currTab = "tracks";
      UI.currFocusTrack = el.dataset.id;
      render("curriculum");
    },

    /* CALENDAR */
    setCalMode(el) { UI.calMode = el.dataset.mode; render(); },
    weekShift(el) {
      const dir = +el.dataset.dir;
      if (dir === 0) { UI.calWeek = null; return render(); }
      const base = UI.calWeek ? new Date(UI.calWeek + "T00:00:00") : weekStart();
      base.setDate(base.getDate() + dir * 7);
      UI.calWeek = dateStr(weekStart(base)); render();
    },
    monthShift(el) {
      const dir = +el.dataset.dir;
      if (dir === 0) { UI.calMonth = null; return render(); }
      UI.calMonth = addMonths(UI.calMonth || monthOf(), dir); render();
    },
    addBlock() {
      const label = val("blkLabel"); const date = val("blkDate");
      if (!label || !date) return C.toast("Need a date and label");
      Store.update((s) => s.timeBlocks.push({ id: uid(), date, start: val("blkStart"), end: val("blkEnd"), label, taskId: val("blkTask") || null }));
      C.toast("Block added"); render();
    },
    delBlock(el) { del("timeBlocks", el.dataset.id); },
    addWeeklyBlock() {
      const label = val("wblkLabel");
      if (!label) return C.toast("Enter a label");
      Store.update((s) => s.weeklyBlocks.push({ id: uid(), weekday: val("wblkDay"), start: val("wblkStart"), end: val("wblkEnd"), label }));
      C.toast("Recurring block added"); render();
    },
    delWeeklyBlock(el) { del("weeklyBlocks", el.dataset.id); },
    applyPhoneWindowTemplate() {
      if (typeof PRESETS === "undefined" || !PRESETS["p-12week-cse"]) return C.toast("Template unavailable");
      const blocks = PRESETS["p-12week-cse"].weeklyBlocks.filter((b) => /phone/i.test(b.label));
      Store.update((s) => {
        s.weeklyBlocks = s.weeklyBlocks || [];
        blocks.forEach((b) => {
          if (!s.weeklyBlocks.some((x) => x.label === b.label && +x.weekday === +b.weekday && x.start === b.start)) {
            s.weeklyBlocks.push(Object.assign({ id: uid() }, b));
          }
        });
      });
      C.toast("Phone windows added to calendar");
      render("calendar");
    },
    importPreset(el) {
      const key = el.dataset.preset || "p-12week-cse";
      if (typeof PRESETS === "undefined" || !PRESETS[key]) return C.toast("Preset not found");
      if (!confirm("Apply preset? Merges schedule, goals, and reminders — keeps your logs.")) return;
      if (!Store.applyPreset(key)) return C.toast("Preset failed");
      if (typeof Audit !== "undefined") Audit.log("preset.apply", key);
      if (typeof syncReminderSnapshotToDesktop === "function") syncReminderSnapshotToDesktop();
      C.toast("Preset applied");
      render("settings");
    },
    async toggleDesktopAutostart(el) {
      if (typeof Desktop === "undefined" || !Desktop.isDesktop()) return C.toast("Desktop app only");
      const on = el.checked;
      const ok = await Desktop.setAutostart(on);
      C.toast(ok ? (on ? "Autostart enabled" : "Autostart disabled") : "Autostart failed");
    },
    async checkForUpdates() {
      if (typeof Desktop === "undefined" || !Desktop.isDesktop()) return C.toast("Desktop app only");
      const msg = await Desktop.checkForUpdates();
      C.toast(msg || "Update check done");
    },
    scrollToChecklist() {
      const el = document.getElementById("todayMustDo") || document.querySelector(".habit-grid");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    addEvent() {
      const title = val("evTitle"); const date = val("evDate");
      if (!title || !date) return C.toast("Need a title and date");
      Store.update((s) => s.events.push({ id: uid(), title, date, start: val("evStart") }));
      C.toast("Event added"); render();
    },
    delEvent(el) { del("events", el.dataset.id); },

    /* TIME TRACKING */
    timerStart() {
      if (Store.get().activeTimer) return;
      Store.update((s) => { s.activeTimer = { label: val("timerLabel"), category: val("timerCat") || "Other", startedAt: Date.now() }; });
      render();
    },
    timerStop() {
      const t = Store.get().activeTimer;
      if (!t) return;
      const seconds = Store.timerElapsed();
      Store.update((s) => { s.timeLogs.push({ id: uid(), label: t.label, category: t.category, seconds, date: todayStr() }); s.activeTimer = null; });
      C.toast(`Logged ${fmtDur(seconds)}`); render();
    },
    delTimeLog(el) { del("timeLogs", el.dataset.id); },

    /* TRACKERS */
    addTracker() {
      const name = val("trkName");
      if (!name) return C.toast("Enter a name");
      Store.update((s) => s.trackers.push({ id: uid(), name, icon: val("trkIcon") || "•", type: val("trkType") || "number", unit: val("trkUnit"), entries: {} }));
      C.toast("Tracker added"); render();
    },
    addTrackerPreset(el) {
      const p = (DATA.trackerPresets || [])[+el.dataset.idx];
      if (!p) return;
      Store.update((s) => s.trackers.push({ id: uid(), name: p.name, icon: p.icon, type: p.type, unit: p.unit, entries: {} }));
      C.toast(p.name + " added"); render();
    },
    delTracker(el) { del("trackers", el.dataset.id); },
    logTrackerNumber(el) {
      const id = el.dataset.id; const v = num("trk_" + id);
      Store.update((s) => { const t = s.trackers.find((x) => x.id === id); if (t) t.entries[todayStr()] = v; });
      C.toast("Logged"); render();
    },
    toggleTrackerHabit(el) {
      const id = el.dataset.id; const d = todayStr();
      Store.update((s) => { const t = s.trackers.find((x) => x.id === id); if (t) { if (t.entries[d]) delete t.entries[d]; else t.entries[d] = true; } });
      render();
    },
    saveTrackerNote(el) {
      const id = el.dataset.id; const v = el.value;
      Store.update((s) => { const t = s.trackers.find((x) => x.id === id); if (t) t.entries[todayStr()] = v; });
    },

    /* BACKUP */
    copyBackup() {
      const payload = Store.exportPayload ? Store.exportPayload() : Store.get();
      const text = JSON.stringify(payload);
      try {
        navigator.clipboard.writeText(text).then(() => C.toast("Backup copied to clipboard"), () => C.toast("Copy failed"));
      } catch (e) { C.toast("Copy not supported"); }
    },
    restoreSnapshot() {
      Store.loadSnapshotsAsync().then((snaps) => {
        try {
          if (!snaps.length) return C.toast("No snapshots yet");
          const latest = snaps[snaps.length - 1];
          if (!confirm(`Restore snapshot from ${latest.date}? This replaces current data.`)) return;
          Store.replaceValidated(latest.data);
          render("today");
          C.toast("Snapshot restored");
        } catch (e) { C.toast("Restore failed — " + (e.message || "invalid data")); }
      }).catch(() => C.toast("Restore failed"));
    },

    /* RESOURCES */
    addResource() {
      const title = val("resTitle");
      if (!title) return C.toast("Enter a title");
      const type = val("resType") || "link";
      const note = val("resNote");
      const [linkType, linkId] = (val("resTarget") || "").split(":");
      const save = (url) => {
        Store.update((s) => s.resources.push({ id: uid(), title, type, url: url || "", note, linkType: linkType || "", linkId: linkId || "", date: todayStr() }));
        C.toast("Resource saved"); render();
      };
      const fileEl = document.getElementById("resFile");
      const file = fileEl && fileEl.files && fileEl.files[0];
      if (type === "image" && file) {
        if (file.size > 1500000) return C.toast("Image too big (keep under ~1.5 MB)");
        const reader = new FileReader();
        reader.onload = () => save(reader.result);
        reader.onerror = () => C.toast("Couldn't read image");
        reader.readAsDataURL(file);
        return;
      }
      save(val("resUrl"));
    },
    delResource(el) { del("resources", el.dataset.id); },

    /* FINANCE */
    setFinTab(el) { UI.finTab = el.dataset.tab; render("finance"); },
    addSubscription() {
      const name = val("subName");
      if (!name) return C.toast("Name required");
      const amount = num("subAmount");
      if (!amount) return C.toast("Amount required");
      Store.update((s) => {
        s.finance.subscriptions = s.finance.subscriptions || [];
        s.finance.subscriptions.push({
          id: uid(), name, amount,
          cycle: val("subCycle") || "monthly",
          nextDue: val("subNextDue") || "",
          note: val("subNote") || "",
        });
      });
      C.toast("Subscription added"); render("finance");
    },
    delSubscription(el) {
      Store.update((s) => {
        s.finance.subscriptions = (s.finance.subscriptions || []).filter((x) => x.id !== el.dataset.id);
      });
      render("finance");
    },
    setCurrency(el) { const v = el.value.trim() || "₹"; Store.update((s) => { s.finance.currency = v; }); render(); },
    addAccount() {
      const name = val("accName");
      if (!name) return C.toast("Enter account name");
      Store.update((s) => s.finance.accounts.push({ id: uid(), name, type: val("accType") || "cash", opening: num("accOpening") }));
      C.toast("Account added"); render();
    },
    delAccount(el) {
      const id = el.dataset.id;
      const has = Store.get().finance.txns.some((t) => t.accountId === id || t.toAccountId === id);
      if (has && !confirm("This account has transactions. Delete anyway? (transactions are kept but will show '—')")) return;
      Store.update((s) => { s.finance.accounts = s.finance.accounts.filter((a) => a.id !== id); });
      render();
    },
    addTxn() {
      const amount = num("txAmount");
      if (!amount) return C.toast("Enter an amount");
      const type = val("txType") || "expense";
      const accountId = val("txAccount");
      if (!accountId) return C.toast("Pick an account");
      const toAccountId = val("txToAccount");
      if (type === "transfer" && !toAccountId) return C.toast("Pick a destination account");
      Store.update((s) => s.finance.txns.push({ id: uid(), date: val("txDate") || todayStr(), type, amount, accountId, toAccountId: toAccountId || null, category: val("txCategory"), note: val("txNote") }));
      C.toast("Transaction added"); render();
    },
    delTxn(el) {
      const id = el.dataset.id;
      Store.update((s) => { s.finance.txns = s.finance.txns.filter((t) => t.id !== id); });
      render();
    },
    addBudget() {
      const category = val("budCat"); const limit = num("budLimit");
      if (!category || !limit) return C.toast("Enter category and limit");
      Store.update((s) => s.finance.budgets.push({ id: uid(), category, limit }));
      C.toast("Budget assigned"); UI.finTab = "budgets"; render("finance");
    },
    editBudgetLimit(el) {
      const id = el.dataset.id;
      const limit = parseFloat(el.value);
      if (!id || isNaN(limit) || limit < 0) return;
      Store.update((s) => {
        const b = (s.finance.budgets || []).find((x) => x.id === id);
        if (b) b.limit = limit;
      });
    },
    quickAddBudget(el) {
      const cat = el.dataset.cat;
      if (!cat) return;
      const ym = monthOf();
      const spent = (Store.spendByCategory(ym)[cat] || 0);
      const suggest = Math.ceil(spent * 1.2 / 100) * 100 || 1000;
      Store.update((s) => {
        if ((s.finance.budgets || []).some((b) => b.category === cat)) return;
        s.finance.budgets.push({ id: uid(), category: cat, limit: suggest });
      });
      C.toast(`Budget for ${cat}`); UI.finTab = "budgets"; render("finance");
    },
    delBudget(el) { const id = el.dataset.id; Store.update((s) => { s.finance.budgets = s.finance.budgets.filter((b) => b.id !== id); }); render(); },
    addBom() {
      const name = val("bomName");
      if (!name) return C.toast("Enter a project name");
      Store.update((s) => s.finance.boms.push({ id: uid(), name, budget: num("bomBudget"), items: [] }));
      C.toast("BOM created"); render();
    },
    delBom(el) { const id = el.dataset.id; Store.update((s) => { s.finance.boms = s.finance.boms.filter((b) => b.id !== id); }); render(); },
    addBomItem(el) {
      const bid = el.dataset.bom;
      const name = val("bomItem_" + bid);
      if (!name) return;
      Store.update((s) => { const b = s.finance.boms.find((x) => x.id === bid); if (b) b.items.push({ id: uid(), name, qty: num("bomQty_" + bid) || 1, unitCost: num("bomCost_" + bid), bought: false }); });
      render();
    },
    delBomItem(el) {
      const bid = el.dataset.bom, id = el.dataset.id;
      Store.update((s) => { const b = s.finance.boms.find((x) => x.id === bid); if (b) b.items = b.items.filter((i) => i.id !== id); });
      render();
    },
    toggleBomItem(el) {
      const bid = el.dataset.bom, id = el.dataset.id;
      Store.update((s) => { const b = s.finance.boms.find((x) => x.id === bid); const i = b && b.items.find((x) => x.id === id); if (i) i.bought = !i.bought; });
      render();
    },

    exportData() { exportData(); },
    exportObsidian() { exportObsidian(); },
    exportHabitsCSV() {
      if (typeof SheetsSync === "undefined") return C.toast("Sheets module not loaded");
      download(`l-habits-${todayStr()}.csv`, SheetsSync.exportCSV(), "text/csv");
      C.toast("Habit CSV downloaded — import into Google Sheets if not using auto-sync");
    },
    saveHabitSheetsSettings() {
      if (typeof SheetsSync === "undefined") return;
      const enabled = !!document.getElementById("habitSheetsEnabled")?.checked;
      const twoWay = !!document.getElementById("habitSheetsTwoWay")?.checked;
      const autoSync = !!document.getElementById("habitSheetsAuto")?.checked;
      const pullOnStart = !!document.getElementById("habitSheetsPullStart")?.checked;
      SheetsSync.saveMeta({
        enabled,
        twoWay,
        autoSync,
        pullOnStart,
        webhookUrl: val("habitSheetsWebhook"),
        sheetUrl: val("habitSheetsUrl"),
        secret: val("habitSheetsSecret"),
      });
      C.toast("Google Sheets settings saved");
      render("settings");
    },
    async syncHabitsSheet() {
      if (typeof SheetsSync === "undefined") return C.toast("Sheets module not loaded");
      C.toast("Syncing both ways…");
      const r = await SheetsSync.syncNow();
      if (r.ok) {
        C.toast(r.message || "Synced");
        render(typeof current !== "undefined" ? current : "today");
      } else C.toast("Sync failed: " + (r.error || "unknown"));
    },
    async pullHabitsSheet() {
      if (typeof SheetsSync === "undefined") return C.toast("Sheets module not loaded");
      C.toast("Pulling from Google Sheet…");
      const r = await SheetsSync.pullFromSheet();
      if (r.ok) {
        C.toast(r.message || "Pulled from sheet");
        render(typeof current !== "undefined" ? current : "today");
      } else C.toast("Pull failed: " + (r.error || "unknown"));
    },
    async pushHabitsSheet() {
      if (typeof SheetsSync === "undefined") return C.toast("Sheets module not loaded");
      C.toast("Pushing to Google Sheet…");
      const r = await SheetsSync.pushToSheet();
      if (r.ok) {
        SheetsSync.saveMeta({ lastSync: new Date().toISOString(), lastError: null });
        C.toast(r.message || "Pushed to sheet");
      } else C.toast("Push failed: " + (r.error || "unknown"));
    },
    openHabitSheet() {
      const url = (typeof SheetsSync !== "undefined" ? SheetsSync.settings().sheetUrl : "") || "";
      if (!url) return C.toast("Add your Google Sheet URL in Settings");
      window.open(url, "_blank", "noopener");
    },

    /* PRIVACY LOCKS */
    async unlockSection(el) {
      const id = el.dataset.lock;
      const pw = val("unlockPw");
      if (!pw) return C.toast("Enter your password");
      if (await Lock.unlock(id, pw)) {
        if (typeof Audit !== "undefined") Audit.log("lock.unlock", id);
        C.toast("Unlocked"); render();
      }
      else C.toast("Wrong password");
    },
    async setLockPassword() {
      const id = val("lockTarget");
      const pw = val("lockPassword");
      const pw2 = val("lockPassword2");
      if (!id) return C.toast("Pick a section to lock");
      if (!pw || pw.length < 4) return C.toast("Use at least 4 characters");
      if (pw !== pw2) return C.toast("Passwords do not match");
      await Lock.setPassword(id, pw);
      if (typeof Audit !== "undefined") Audit.log("lock.set", id);
      C.toast("Password set for " + Lock.label(id));
      clearVal("lockPassword"); clearVal("lockPassword2");
      render();
    },
    removeLock(el) {
      const id = el.dataset.lock;
      if (!confirm("Remove the password lock on " + Lock.label(id) + "?")) return;
      Lock.remove(id);
      if (typeof Audit !== "undefined") Audit.log("lock.remove", id);
      C.toast("Lock removed");
      render();
    },
    lockAllNow() {
      Lock.lockAll();
      if (typeof Audit !== "undefined") Audit.log("lock.all", "session cleared");
      C.toast("All sections locked for this session");
      render();
    },

    /* FINANCE IOUs */
    addIou() {
      const person = val("iouPerson");
      if (!person) return C.toast("Who is this with?");
      const amount = num("iouAmount");
      if (!amount) return C.toast("Enter an amount");
      const kind = val("iouKind") || "lent";
      Store.update(() => {
        Store.fin().ious.push({ id: uid(), person, amount, kind, note: val("iouNote"), date: val("iouDate") || todayStr(), settled: false });
      });
      C.toast("IOU logged");
      render();
    },
    toggleIouSettled(el) {
      Store.update(() => {
        const i = Store.fin().ious.find((x) => x.id === el.dataset.id);
        if (i) i.settled = !i.settled;
      });
      render();
    },
    delIou(el) {
      const id = el.dataset.id;
      Store.update((s) => { Store.fin().ious = Store.fin().ious.filter((x) => x.id !== id); });
      render();
    },

    /* TODAY LAYOUT EDITOR */
    toggleTodayEditor() { UI.todayEditor = !UI.todayEditor; render("today"); },
    todayBlockToggle(el) {
      Store.update(() => {
        const b = Store.ensureTodayLayout().blocks.find((x) => x.id === el.dataset.id);
        if (b) b.visible = !b.visible;
      });
      render("today");
    },
    todayBlockUp(el) {
      Store.update(() => {
        const blocks = Store.ensureTodayLayout().blocks.sort((a, b) => a.order - b.order);
        const i = blocks.findIndex((x) => x.id === el.dataset.id);
        if (i > 0) { blocks[i].order--; blocks[i - 1].order++; }
      });
      render("today");
    },
    todayBlockDown(el) {
      Store.update(() => {
        const blocks = Store.ensureTodayLayout().blocks.sort((a, b) => a.order - b.order);
        const i = blocks.findIndex((x) => x.id === el.dataset.id);
        if (i >= 0 && i < blocks.length - 1) { blocks[i].order++; blocks[i + 1].order--; }
      });
      render("today");
    },

    /* FITNESS ROUTINES */
    setFitTab(el) { UI.fitTab = el.dataset.tab; render("fitness"); },
    addFitRoutine() {
      const name = val("routineName");
      if (!name) return C.toast("Name the routine");
      const color = val("routineColor") || "#6ee7b7";
      Store.update((s) => s.fitnessRoutines.push({ id: uid(), name, color, days: [], exercises: [] }));
      C.toast("Routine created"); render("fitness");
    },
    importFitTemplates() {
      if (!confirm("Replace all routines with the default 4-day split?")) return;
      Store.update((s) => {
        s.fitnessRoutines = [];
        const dayMap = { upper: [1], lower: [2], pull: [4], conditioning: [6] };
        (DATA.workouts || []).forEach((w, i) => {
          s.fitnessRoutines.push({
            id: uid(), name: w.name,
            color: (DATA.tileColors && DATA.tileColors[i % DATA.tileColors.length]) || "#6ee7b7",
            days: dayMap[w.id] || [],
            exercises: (w.exercises || []).map((e) => {
              const parts = String(e.sets || "3 x 10").split(/\s*x\s*/i);
              return { id: uid(), name: e.name, sets: (parts[0] || "3").trim(), reps: (parts[1] || "10").trim(), note: "" };
            }),
          });
        });
      });
      UI.fitRoutineId = null;
      C.toast("Split imported"); render("fitness");
    },
    toggleFitRoutineExpand(el) {
      const id = el.dataset.id;
      UI.fitRoutineId = UI.fitRoutineId === id ? null : id;
      render("fitness");
    },
    toggleFitRoutineDay(el) {
      const id = el.dataset.id, day = +el.dataset.day;
      Store.update((s) => {
        const r = s.fitnessRoutines.find((x) => x.id === id);
        if (!r) return;
        r.days = r.days || [];
        const i = r.days.indexOf(day);
        if (i >= 0) r.days.splice(i, 1); else r.days.push(day);
        r.days.sort((a, b) => a - b);
      });
      UI.fitRoutineId = id;
      render("fitness");
    },
    editFitRoutine(el) {
      const r = Store.routineById(el.dataset.id);
      if (!r) return;
      C.openModal("Edit routine", `
        <label class="field"><span>Name</span><input type="text" id="modalFitName" value="${esc(r.name)}" /></label>
        <label class="field"><span>Accent color</span><input type="color" id="modalFitColor" class="color-swatch" value="${safeCssColor(r.color) || "#6ee7b7"}" /></label>
      `, `<button class="btn" data-action="saveFitRoutineModal" data-id="${esc(r.id)}">Save</button>
         <button class="btn ghost" data-action="closeModal">Cancel</button>`);
    },
    saveFitRoutineModal(el) {
      const name = val("modalFitName");
      if (!name) return C.toast("Name required");
      Store.update((s) => {
        const r = s.fitnessRoutines.find((x) => x.id === el.dataset.id);
        if (r) { r.name = name; r.color = val("modalFitColor") || r.color; }
      });
      C.closeModal(); C.toast("Saved"); UI.fitRoutineId = el.dataset.id; render("fitness");
    },
    addFitExerciseInline(el) {
      const rid = el.dataset.id;
      const name = val("exName_" + rid);
      if (!name) return C.toast("Exercise name?");
      Store.update((s) => {
        const r = s.fitnessRoutines.find((x) => x.id === rid);
        if (r) r.exercises.push({ id: uid(), name, sets: val("exSets_" + rid) || "3", reps: val("exReps_" + rid) || "10", note: "" });
      });
      UI.fitRoutineId = rid; render("fitness");
    },
    editFitExercise(el) {
      const r = Store.routineById(el.dataset.rid);
      const ex = r && (r.exercises || []).find((x) => x.id === el.dataset.id);
      if (!ex) return;
      C.openModal("Edit exercise", `
        <label class="field"><span>Name</span><input type="text" id="modalExName" value="${esc(ex.name)}" /></label>
        <div class="row">
          <label class="field" style="margin:0"><span>Sets</span><input type="text" id="modalExSets" value="${esc(ex.sets)}" /></label>
          <label class="field" style="margin:0"><span>Reps</span><input type="text" id="modalExReps" value="${esc(ex.reps)}" /></label>
        </div>
        <label class="field"><span>Note</span><input type="text" id="modalExNote" value="${esc(ex.note || "")}" /></label>
      `, `<button class="btn" data-action="saveFitExerciseModal" data-rid="${esc(el.dataset.rid)}" data-id="${esc(ex.id)}">Save</button>
         <button class="btn ghost" data-action="closeModal">Cancel</button>`);
    },
    saveFitExerciseModal(el) {
      const name = val("modalExName");
      if (!name) return C.toast("Name required");
      Store.update((s) => {
        const r = s.fitnessRoutines.find((x) => x.id === el.dataset.rid);
        const ex = r && (r.exercises || []).find((x) => x.id === el.dataset.id);
        if (ex) {
          ex.name = name;
          ex.sets = val("modalExSets") || ex.sets;
          ex.reps = val("modalExReps") || ex.reps;
          ex.note = val("modalExNote") || "";
        }
      });
      C.closeModal(); UI.fitRoutineId = el.dataset.rid; render("fitness");
    },
    delFitExercise(el) {
      Store.update((s) => {
        const r = s.fitnessRoutines.find((x) => x.id === el.dataset.rid);
        if (r) r.exercises = (r.exercises || []).filter((x) => x.id !== el.dataset.id);
      });
      UI.fitRoutineId = el.dataset.rid; render("fitness");
    },
    addFitExercise() {
      Actions.addFitExerciseInline({ dataset: { id: val("routinePick") } });
    },
    delFitRoutine(el) {
      if (!confirm("Delete this routine?")) return;
      Store.update((s) => { s.fitnessRoutines = s.fitnessRoutines.filter((x) => x.id !== el.dataset.id); });
      if (UI.fitRoutineId === el.dataset.id) UI.fitRoutineId = null;
      render("fitness");
    },
    startFitSession(el) {
      if (el.dataset.id === "routine_calisthenics") Store.ensureCalisthenicsRoutine();
      const r = Store.routineById(el.dataset.id);
      if (!r) return;
      Store.update((s) => {
        s.activeFitnessSession = {
          routineId: r.id,
          started: todayStr(),
          startedAt: Date.now(),
          exercises: (r.exercises || []).map((e) => Store.initSessionExercise(e, r.id)),
        };
      });
      UI.fitTab = "session";
      C.toast("Workout started");
      render("fitness");
    },
    blurFitSetField(el) {
      const exId = el.dataset.ex;
      const setIdx = +el.dataset.set;
      const field = el.dataset.field;
      const val = el.value === "" ? 0 : parseFloat(el.value);
      Store.update((s) => {
        const sess = s.activeFitnessSession;
        if (!sess) return;
        const ex = (sess.exercises || []).find((x) => x.id === exId);
        if (!ex || !ex.sets || !ex.sets[setIdx]) return;
        ex.sets[setIdx][field] = isNaN(val) ? 0 : val;
      });
    },
    toggleFitSetDone(el) {
      const exId = el.dataset.ex;
      const setIdx = +el.dataset.set;
      Store.update((s) => {
        const sess = s.activeFitnessSession;
        if (!sess) return;
        const ex = (sess.exercises || []).find((x) => x.id === exId);
        if (!ex || !ex.sets || !ex.sets[setIdx]) return;
        ex.sets[setIdx].done = !ex.sets[setIdx].done;
        ex.skipped = false;
        ex.done = ex.sets.length > 0 && ex.sets.every((st) => st.done);
      });
      if (typeof Sounds !== "undefined") Sounds.tap();
      render("fitness");
    },
    addFitSet(el) {
      const exId = el.dataset.ex;
      Store.update((s) => {
        const sess = s.activeFitnessSession;
        if (!sess) return;
        const ex = (sess.exercises || []).find((x) => x.id === exId);
        if (!ex) return;
        const last = (ex.sets || [])[ex.sets.length - 1] || { reps: ex.targetReps || 10, weightKg: 0, durationSec: 0 };
        ex.sets = ex.sets || [];
        ex.sets.push({ reps: last.reps || 0, weightKg: last.weightKg || 0, durationSec: last.durationSec || 0, done: false });
        ex.done = false;
      });
      render("fitness");
    },
    fitSetUndo(el) {
      const exId = el.dataset.id;
      Store.update((s) => {
        const ex = (s.activeFitnessSession && s.activeFitnessSession.exercises || []).find((x) => x.id === exId);
        if (!ex || !ex.sets) return;
        const lastDone = [...ex.sets].reverse().findIndex((st) => st.done);
        if (lastDone < 0) return;
        const idx = ex.sets.length - 1 - lastDone;
        ex.sets[idx].done = false;
        ex.done = false;
      });
      render("fitness");
    },
    toggleFitEx(el) {
      Store.update((s) => {
        const e = (s.activeFitnessSession && s.activeFitnessSession.exercises || []).find((x) => x.id === el.dataset.id);
        if (!e) return;
        e.skipped = !e.skipped;
        if (e.skipped) {
          e.done = true;
          (e.sets || []).forEach((st) => { st.done = false; });
        } else {
          e.done = (e.sets || []).length > 0 && (e.sets || []).every((st) => st.done);
        }
      });
      render("fitness");
    },
    completeFitSession() {
      Store.update((s) => {
        const sess = s.activeFitnessSession;
        if (!sess) return;
        const routine = s.fitnessRoutines.find((x) => x.id === sess.routineId);
        const endedAt = Date.now();
        const durationMin = sess.startedAt ? Math.max(1, Math.round((endedAt - sess.startedAt) / 60000)) : null;
        const exercises = (sess.exercises || []).map((ex) => JSON.parse(JSON.stringify(Store.normalizeSessionExercise(ex, sess.routineId))));
        s.fitnessSessions.push({
          id: uid(),
          routineId: sess.routineId,
          routineName: routine ? routine.name : "",
          date: todayStr(),
          startedAt: sess.startedAt || endedAt,
          durationMin,
          exercises,
        });
        s.activeFitnessSession = null;
        const l = Store.dayLog();
        l.checks.workout = true;
        if (routine) l.workoutId = routine.id;
      });
      C.toast("Workout logged"); UI.fitTab = "log"; render("fitness");
    },
    cancelFitSession() {
      if (!confirm("Cancel this session? Progress won't be saved.")) return;
      Store.update((s) => { s.activeFitnessSession = null; });
      render("fitness");
    },

    openProgressPhotoCapture() {
      C.openModal("Friday progress photo", `
        <div class="fit-photo-capture">
          <video id="fitPhotoVideo" autoplay playsinline muted class="fit-photo-video"></video>
          <p class="note">Same pose each week — front or side, consistent lighting. Stays on this device.</p>
          <input type="file" id="fitPhotoFile" accept="image/*" capture="user" style="display:none" />
        </div>`,
        `<button class="btn" data-action="snapProgressPhoto">Capture</button>
         <button class="btn ghost" data-action="pickProgressPhotoFile">Upload instead</button>
         <button class="btn ghost" data-action="closeModal">Cancel</button>`);
      setTimeout(() => {
        startFitPhotoCamera();
        const f = document.getElementById("fitPhotoFile");
        if (f && !f.dataset.bound) {
          f.dataset.bound = "1";
          f.addEventListener("change", () => handleFitPhotoFileInput(f));
        }
      }, 60);
    },
    snapProgressPhoto() {
      const video = document.getElementById("fitPhotoVideo");
      if (!video || !video.videoWidth) {
        return C.toast("Camera not ready — use Upload instead");
      }
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
      saveProgressPhotoFromDataUrl(canvas.toDataURL("image/jpeg", 0.88));
    },
    pickProgressPhotoFile() {
      const f = document.getElementById("fitPhotoFile");
      if (f) f.click();
      else C.toast("File picker unavailable");
    },
    triggerFitPhotoFile() {
      const f = document.getElementById("fitPhotoQuickFile");
      if (f) f.click();
    },
    async viewProgressPhoto(el) {
      const p = (Store.get().progressPhotos || []).find((x) => x.id === el.dataset.id);
      if (!p) return C.toast("Photo not found");
      let src = p.data ? `data:${p.mime || "image/jpeg"};base64,${p.data}` : null;
      if (!src && p.blobId && typeof BlobStore !== "undefined") {
        src = await BlobStore.getObjectUrl(p.blobId);
      }
      if (!src) return C.toast("Photo not found");
      C.openModal(`Progress · ${prettyDate(p.date)}`, `
        <img src="${src}" alt="" class="fit-photo-full" />
        ${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}`,
        `<button class="btn ghost" data-action="delProgressPhoto" data-id="${esc(p.id)}">Delete</button>
         <button class="btn ghost" data-action="closeModal">Close</button>`);
    },
    async delProgressPhoto(el) {
      if (!confirm("Delete this progress photo?")) return;
      const id = el.dataset.id;
      const p = (Store.get().progressPhotos || []).find((x) => x.id === id);
      Store.update((s) => {
        s.progressPhotos = (s.progressPhotos || []).filter((x) => x.id !== id);
      });
      if (p && p.blobId && typeof BlobStore !== "undefined") {
        try { await BlobStore.del(p.blobId); } catch (_) {}
      }
      C.closeModal();
      C.toast("Photo deleted");
      render("fitness");
    },

    /* KANBAN / CRM / PIPELINE */
    kanbanMove(el) {
      const col = el.dataset.col;
      Store.update((s) => {
        const t = s.customTasks.find((x) => x.id === el.dataset.id);
        if (!t) return;
        t.kanban = col;
        t.done = col === "done";
      });
      render();
    },
    kanbanAdd(el) {
      const col = el.dataset.col || "todo";
      const inp = document.getElementById("kanbanNew_" + col);
      const text = inp && inp.value.trim();
      if (!text) { C.toast("Type a card title first"); return; }
      Store.update((s) => s.customTasks.push({
        id: uid(), text, cat: "general", done: col === "done", created: todayStr(), priority: 2, kanban: col,
      }));
      if (inp) inp.value = "";
      C.toast("Card added"); render(current === "kanban" ? "kanban" : current);
    },

    /* PAGES (template documents) */
    createPage(el) {
      const template = el.dataset.template || "notes";
      const tpl = (DATA.pageTemplates || []).find((t) => t.id === template);
      const title = window.prompt("Page title:", tpl ? tpl.name : "New page");
      if (title === null || !title.trim()) return;
      const id = uid();
      Store.update((s) => {
        s.pages = s.pages || [];
        s.pages.push({ id, title: title.trim(), template, created: todayStr(), data: {} });
      });
      UI.pageId = id;
      render("page");
    },
    openPage(el) {
      UI.pageId = el.dataset.id;
      render("page");
    },
    backToPages() {
      UI.pageId = null;
      render("pages");
    },
    deletePage(el) {
      if (!confirm("Delete this page?")) return;
      Store.update((s) => { s.pages = (s.pages || []).filter((p) => p.id !== el.dataset.id); });
      if (UI.pageId === el.dataset.id) UI.pageId = null;
      render(UI.pageId ? "page" : "pages");
    },
    renamePage(el) {
      const title = val("pageTitleEdit");
      if (!title) return C.toast("Title required");
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === el.dataset.id);
        if (p) p.title = title;
      });
      C.toast("Renamed"); render("page");
    },
    pageKanbanAdd(el) {
      const pageId = el.dataset.page, colId = el.dataset.col;
      const inp = document.getElementById("pageKanban_" + pageId + "_" + colId);
      const text = inp && inp.value.trim();
      if (!text) { C.toast("Type a card title first"); return; }
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === pageId);
        if (!p) return;
        if (!p.data.columns) p.data.columns = (DATA.kanbanCols || []).map((c) => ({ id: c.id, label: c.label, wip: c.wip, cards: [] }));
        const col = p.data.columns.find((c) => c.id === colId);
        if (col) col.cards.push({ id: uid(), text, priority: 2, color: "" });
      });
      if (inp) inp.value = "";
      C.toast("Card added"); render("page");
    },
    pageKanbanDelCard(el) {
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === el.dataset.page);
        if (!p || !p.data.columns) return;
        const col = p.data.columns.find((c) => c.id === el.dataset.col);
        if (col) col.cards = (col.cards || []).filter((c) => c.id !== el.dataset.id);
      });
      render("page");
    },
    pageCrmAdd(el) {
      const pageId = el.dataset.page;
      const name = val("pageCrmName_" + pageId);
      if (!name) return C.toast("Enter a name");
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === pageId);
        if (!p) return;
        if (!p.data.people) p.data.people = [];
        p.data.people.push({ id: uid(), name, email: val("pageCrmEmail_" + pageId), birthday: val("pageCrmBday_" + pageId), note: "", lastContact: "" });
      });
      render("page");
    },
    pageCrmTouch(el) {
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === el.dataset.page);
        const person = p && p.data.people && p.data.people.find((x) => x.id === el.dataset.id);
        if (person) person.lastContact = todayStr();
      });
      render("page");
    },
    pageCrmDel(el) {
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === el.dataset.page);
        if (p && p.data.people) p.data.people = p.data.people.filter((x) => x.id !== el.dataset.id);
      });
      render("page");
    },
    pageJobAdd(el) {
      const pageId = el.dataset.page;
      const company = val("pageJobCo_" + pageId);
      if (!company) return C.toast("Company name?");
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === pageId);
        if (!p) return;
        if (!p.data.jobs) p.data.jobs = [];
        p.data.jobs.push({ id: uid(), company, role: val("pageJobRole_" + pageId), stage: val("pageJobStage_" + pageId) || "Applied", date: todayStr(), note: "", link: "" });
      });
      render("page");
    },
    pageJobDel(el) {
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === el.dataset.page);
        if (p && p.data.jobs) p.data.jobs = p.data.jobs.filter((x) => x.id !== el.dataset.id);
      });
      render("page");
    },
    pageNotesSave(el) {
      const body = val("pageNotesBody_" + el.dataset.page);
      Store.update((s) => {
        const p = (s.pages || []).find((x) => x.id === el.dataset.page);
        if (p) { p.data = p.data || {}; p.data.body = body; }
      });
      C.toast("Saved");
    },
    addPerson() {
      const name = val("personName");
      if (!name) return C.toast("Enter a name");
      Store.update((s) => s.people.push({ id: uid(), name, email: val("personEmail"), birthday: val("personBday"), note: val("personNote"), lastContact: "" }));
      render();
    },
    touchPerson(el) {
      Store.update((s) => {
        const p = s.people.find((x) => x.id === el.dataset.id);
        if (p) p.lastContact = todayStr();
      });
      render();
    },
    delPerson(el) { Store.update((s) => { s.people = s.people.filter((x) => x.id !== el.dataset.id); }); render(); },
    addJob() {
      const company = val("jobCompany");
      if (!company) return C.toast("Company name?");
      Store.update((s) => s.jobPipeline.push({ id: uid(), company, role: val("jobRole"), stage: "applied", date: todayStr(), note: "", link: "" }));
      render();
    },
    moveJob(el) {
      Store.update((s) => {
        const j = s.jobPipeline.find((x) => x.id === el.dataset.id);
        if (j) j.stage = el.dataset.stage;
      });
      render();
    },
    delJob(el) { Store.update((s) => { s.jobPipeline = s.jobPipeline.filter((x) => x.id !== el.dataset.id); }); render(); },

    /* COACH (Ollama) */
    saveCoachSettings() {
      Store.update((s) => {
        s.settings.ollamaUrl = val("coachUrl") || "http://127.0.0.1:11434";
        s.settings.ollamaModel = val("coachModel") || "llama3.2";
      });
      C.toast("Coach settings saved");
    },
    async testCoach() {
      const st = Store.get().settings || {};
      const base = (st.ollamaUrl || "http://127.0.0.1:11434").replace(/\/$/, "");
      const el = document.getElementById("coachReply");
      if (el) el.textContent = "Testing connection…";
      try {
        const res = await fetch(base + "/api/tags");
        const data = await res.json();
        const models = (data.models || []).map((m) => m.name).join(", ") || "none";
        if (el) el.textContent = "Connected. Models installed: " + models;
      } catch (e) {
        if (el) el.textContent = "Cannot reach Ollama at " + base + ". Is it running? See COACH.md for setup.";
      }
    },
    async askCoach() {
      const prompt = val("coachPrompt") || "Review my week.";
      const rm = Store.reviewMetrics("weekly");
      const fs = Store.fitnessStats();
      const fl = Store.fluteStats();
      const opp = Store.opportunityAppliedThisWeek();
      const acad = Store.academicsStatus();
      const proj = Store.projectStats();
      const goals = (Store.get().goals || []).slice(0, 5).map((g) => g.title).join("; ");
      const el = document.getElementById("coachReply");
      if (el) el.textContent = "Thinking…";
      try {
        const content = await ollamaChat([
          { role: "system", content: `Concise assistant. Weekly: execution ${rm.execScore}%, focus ${rm.focusMin}m, DSA ${rm.dsa}, workouts ${fs.weekSessions}, mood ${rm.mood}/5. Flute: ${fl.weekSessions} sessions, ${fl.streak}d streak. Project: ${proj.done}/${proj.total} milestones, ${proj.projectCount} projects. Academics: ${acad.nextAsg ? acad.nextAsg.title + " due " + acad.nextAsg.due : "ok"}. Opportunity apply this week: ${opp.ok ? "yes" : "NO"}. Goals: ${goals || "none"}. DSA topic today: ${Store.dsaTopicToday().topic}. Be direct.` },
          { role: "user", content: prompt },
        ]);
        if (el) el.textContent = content || "(empty reply)";
      } catch (e) {
        const st = Store.get().settings || {};
        const base = (st.ollamaUrl || "http://127.0.0.1:11434").replace(/\/$/, "");
        const model = st.ollamaModel || "llama3.2";
        if (el) el.textContent = "Could not reach Ollama at " + base + " (model: " + model + ").\n\n1. Install Ollama from https://ollama.com\n2. Run: ollama pull " + model + "\n3. Keep Ollama running\n4. Click Test connection\n\nSee COACH.md in the project folder for full instructions.";
      }
    },

    /* SYNC (PocketBase) */
    saveSyncEncryption() {
      Sync.setEncryptionPassphrase(val("syncEncPassphrase"));
      const enabled = document.getElementById("syncEncEnabled")?.checked !== false;
      const pullOnStart = document.getElementById("syncPullOnStart")?.checked === true;
      Store.update((s) => {
        s.settings.sync = Object.assign(Sync.cfg(), { encryptionEnabled: enabled, pullOnStart });
        if (enabled && !s.settings.sync.encryptionSalt && typeof SyncCrypto !== "undefined") {
          s.settings.sync.encryptionSalt = SyncCrypto.randomSalt();
        }
      });
      C.toast("Sync settings saved");
    },
    async syncLogin() {
      try {
        Sync.setEncryptionPassphrase(val("syncEncPassphrase"));
        await Sync.login(val("syncEmail"), val("syncPassword"));
        C.toast("Logged in to sync server");
        render("settings");
      } catch (e) { C.toast("Login failed: " + e.message); }
    },
    async syncPush() {
      try {
        Sync.setEncryptionPassphrase(val("syncEncPassphrase"));
        await Sync.pushState();
        C.toast("Pushed to cloud (encrypted if enabled)");
        render();
      } catch (e) { C.toast("Push failed: " + e.message); }
    },
    async syncPull() {
      Sync.setEncryptionPassphrase(val("syncEncPassphrase"));
      if (!confirm("Pull replaces local data with the cloud copy. Continue?")) return;
      try {
        let r = await Sync.pullState();
        if (r.conflict) {
          if (!confirm(`This device was edited more recently (${r.localAt}) than cloud (${r.remoteAt}). Overwrite anyway?`)) return;
          r = await Sync.pullState({ force: true });
        }
        if (r.ok) { C.toast("Pulled from cloud"); render("today"); }
        else C.toast(r.reason || "Nothing to pull");
      } catch (e) { C.toast("Pull failed: " + e.message); }
    },
    syncLogout() {
      Sync.logout();
      C.toast("Logged out of sync");
      render();
    },
    saveSyncUrl() {
      Store.update((s) => {
        s.settings.sync = Object.assign(Sync.cfg(), { url: val("syncUrl"), enabled: true });
      });
      C.toast("Sync URL saved");
    },

    /* ICS + DESKTOP */
    exportICS() {
      const md = ICS.exportICS(ICS.allEventsFromState(Store.get()));
      download(`l-os-${todayStr()}.ics`, md, "text/calendar");
      C.toast("Calendar exported");
    },
    importICSFile() { document.getElementById("icsImportFile").click(); },
    async pickBackupFolder() {
      await Actions.pickDataFolder();
    },
    async pickDataFolder() {
      if (typeof LocalFiles === "undefined") return C.toast("Local files unavailable");
      try {
        const label = await LocalFiles.pickFolder();
        if (!label) return C.toast("Cancelled");
        const pulled = await Store.refreshFromLocalFiles();
        if (!pulled.applied) {
          const payload = Store.exportPayload();
          await LocalFiles.writeLive(payload);
          if (typeof LocalFiles.markApplied === "function") LocalFiles.markApplied(payload);
        }
        C.toast(pulled.applied ? "Shared folder set — loaded existing data" : "Shared folder set — live file saved");
        render("settings");
      } catch (e) {
        C.toast(e.message || "Could not access folder");
      }
    },
    async syncFromFolder() {
      if (typeof Store.refreshFromLocalFiles !== "function") return C.toast("Sync unavailable");
      const r = await Store.refreshFromLocalFiles({ force: true });
      if (r.applied) {
        C.toast("Synced from shared folder");
        applySyncUi(r);
      } else if (r.reason === "no file") {
        C.toast("No l-os-live.json yet — make a change in the other browser first");
      } else if (r.reason === "unavailable") {
        C.toast("Choose a shared folder in Settings first");
      } else {
        C.toast(r.reason === "up to date" ? "Already up to date" : (r.reason || "Nothing to sync"));
      }
    },
    async runMonthlyBackupNow() {
      if (typeof LocalFiles === "undefined") return;
      const ok = await LocalFiles.maybeMonthlyBackup(Store.exportPayload());
      C.toast(ok ? "Monthly backup saved" : "Set a data folder first");
      render("settings");
    },
  };

  function trackById(s, id) { return (s.curriculum.tracks || []).find((t) => t.id === id); }

  function del(arrKey, id) {
    Store.update((s) => { s[arrKey] = s[arrKey].filter((x) => x.id !== id); });
    render();
  }

  /* ----- event wiring ----- */
  /* ----- sidebar collapse + mobile drawer ----- */
  function applyNavCollapsed() {
    const on = localStorage.getItem("los.navCollapsed") === "1";
    document.getElementById("app").classList.toggle("nav-collapsed", on);
  }
  function closeDrawer() { document.getElementById("app").classList.remove("sidebar-open"); }

  function bind() {
    const nav = document.getElementById("nav");
    if (nav && !nav.dataset.bound) {
      nav.dataset.bound = "1";
      nav.addEventListener("click", (e) => {
        const toggle = e.target.closest("[data-nav-toggle]");
        if (toggle) {
          const zoneId = toggle.dataset.navToggle;
          const acc = toggle.closest(".nav-accordion");
          const willOpen = acc && !acc.classList.contains("open");
          setNavAccordionOpen(willOpen ? zoneId : "");
          return;
        }
        const btn = e.target.closest(".nav-item");
        if (btn && btn.dataset.view) { render(btn.dataset.view); closeDrawer(); }
      });
    }

    const cmdPalette = document.getElementById("cmdPalette");
    if (cmdPalette && !cmdPalette.dataset.bound) {
      cmdPalette.dataset.bound = "1";
      cmdPalette.addEventListener("click", (e) => {
        if (e.target.closest("[data-action='closeCmdPalette']")) { hideCmdPalette(); return; }
        const row = e.target.closest(".cmd-palette-row");
        if (row && row.dataset.view) cmdPaletteGo(row.dataset.view);
      });
      const cmdInput = document.getElementById("cmdPaletteInput");
      if (cmdInput) {
        let cmdTimer;
        cmdInput.addEventListener("input", () => {
          clearTimeout(cmdTimer);
          cmdTimer = setTimeout(() => { cmdSel = 0; paintCmdPalette(cmdInput.value); }, 80);
        });
        cmdInput.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            cmdSel = Math.min(cmdSel + 1, Math.max(0, cmdHits.length - 1));
            paintCmdPalette(cmdInput.value);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            cmdSel = Math.max(cmdSel - 1, 0);
            paintCmdPalette(cmdInput.value);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (cmdHits[cmdSel]) cmdPaletteGo(cmdHits[cmdSel].view);
          } else if (e.key === "Escape") {
            e.preventDefault();
            hideCmdPalette();
          }
        });
      }
    }
    const cmdPaletteBtn = document.getElementById("cmdPaletteBtn");
    if (cmdPaletteBtn) cmdPaletteBtn.addEventListener("click", openCmdPalette);

    // collapse / expand the sidebar (desktop)
    const navToggle = document.getElementById("navToggle");
    if (navToggle) navToggle.addEventListener("click", () => {
      const app = document.getElementById("app");
      const on = !app.classList.contains("nav-collapsed");
      app.classList.toggle("nav-collapsed", on);
      localStorage.setItem("los.navCollapsed", on ? "1" : "0");
    });

    const settingsBtn = document.getElementById("settingsBtn");
    if (settingsBtn) settingsBtn.addEventListener("click", () => { render("settings"); closeDrawer(); });

    // mobile drawer
    const menuBtn = document.getElementById("menuBtn");
    if (menuBtn) menuBtn.addEventListener("click", () => document.getElementById("app").classList.toggle("sidebar-open"));
    const backdrop = document.getElementById("backdrop");
    if (backdrop) backdrop.addEventListener("click", closeDrawer);

    // global quick-capture
    const captureBtn = document.getElementById("captureBtn");
    if (captureBtn) captureBtn.addEventListener("click", () => Actions.quickCapture());

    // live widget dock
    const widgetBtn = document.getElementById("widgetBtn");
    if (widgetBtn) widgetBtn.addEventListener("click", toggleWidget);
    const widgetClose = document.getElementById("widgetClose");
    if (widgetClose) widgetClose.addEventListener("click", toggleWidget);
    const widgetBody = document.getElementById("widgetBody");
    if (widgetBody) widgetBody.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const fn = Actions[el.dataset.action];
      if (fn) fn(el);
    });
    const sessionBar = document.getElementById("sessionBar");
    if (sessionBar) sessionBar.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const fn = Actions[el.dataset.action];
      if (fn) fn(el);
    });
    const modalRoot = document.getElementById("modalRoot");
    if (modalRoot) modalRoot.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const fn = Actions[el.dataset.action];
      if (fn) fn(el);
    });
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "L" || e.key === "l")) { e.preventDefault(); Actions.quickCapture(); }
      const cmdOpen = document.getElementById("cmdPalette") && !document.getElementById("cmdPalette").classList.contains("hidden");
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (cmdOpen) hideCmdPalette();
        else openCmdPalette();
      }
      if (e.key === "Escape") hideCmdPalette();
    });

    const content = document.getElementById("content");
    if (!content) return;
    content.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const tag = el.tagName.toLowerCase();
      if (tag === "input" || tag === "select" || tag === "textarea") return; // handled on change
      const fn = Actions[el.dataset.action];
      if (fn) fn(el);
    });
    content.addEventListener("change", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const tag = el.tagName.toLowerCase();
      if (tag !== "input" && tag !== "select" && tag !== "textarea") return;
      const fn = Actions[el.dataset.action];
      if (fn) fn(el);
    });
    // Enter key submits the nearest quick-add input, or unlocks a locked section
    content.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const el = e.target;
      if (el.tagName === "INPUT" && el.type === "password" && el.id === "unlockPw") {
        const btn = content.querySelector('[data-action="unlockSection"]');
        if (btn) { e.preventDefault(); Actions.unlockSection(btn); return; }
      }
      if (el.tagName === "INPUT" && el.type === "text") {
        const btn = el.closest(".row")?.querySelector("button[data-action]");
        if (btn) { e.preventDefault(); Actions[btn.dataset.action]?.(btn); }
      }
    });

    const reminderAlerts = document.getElementById("reminderAlerts");
    if (reminderAlerts) reminderAlerts.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const fn = Actions[el.dataset.action];
      if (fn) fn(el);
    });

    const importFile = document.getElementById("importFile");
    if (importFile && !importFile.dataset.bound) {
      importFile.dataset.bound = "1";
      importFile.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(reader.result);
            const v = validateImport(data);
            if (!v.ok) throw new Error(v.error);
            if (!confirm("Importing will replace your current data. Continue?")) return;
            if (typeof Audit !== "undefined") Audit.log("import.json", file.name);
            Store.replaceValidated(data);
            render("today");
            C.toast("Backup imported");
          } catch (err) {
            C.toast("Import failed — " + (err.message || "invalid file"));
          } finally {
            importFile.value = "";
          }
        };
        reader.readAsText(file);
      });
    }

    const searchInput = document.getElementById("searchInput");
    const searchResults = document.getElementById("searchResults");
    if (searchInput && searchResults) {
      const runSearch = () => {
        const q = searchInput.value.trim();
        if (!q) { searchResults.classList.remove("show"); searchResults.innerHTML = ""; return; }
        const hits = Store.search(q);
        searchResults.innerHTML = hits.length
          ? hits.map((h) => `<div class="search-row" data-action="gotoView" data-view="${esc(h.view)}"><span class="st">${esc(h.type)}</span><span class="sx">${esc(h.text)}</span></div>`).join("")
          : `<div class="search-row"><span class="sx">No matches</span></div>`;
        searchResults.classList.add("show");
      };
      let searchTimer;
      searchInput.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 120); });
      searchResults.addEventListener("click", (e) => {
        const row = e.target.closest("[data-action='gotoView']");
        if (row) Actions.gotoView(row);
      });
      document.addEventListener("click", (e) => {
        if (!e.target.closest(".search-wrap")) searchResults.classList.remove("show");
      });
    }

    const themeToggle = document.getElementById("themeToggle");
    if (themeToggle && !themeToggle.dataset.bound) {
      themeToggle.dataset.bound = "1";
      themeToggle.addEventListener("click", () => {
        const order = ["matte", "dark", "midnight", "oni", "light"];
        Store.update((s) => {
          const cur = s.settings.theme || "matte";
          s.settings.theme = order[(order.indexOf(cur) + 1) % order.length];
        });
        applyTheme(); render(current);
      });
    }

    const icsImport = document.getElementById("icsImportFile");
    if (icsImport) {
      icsImport.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const events = ICS.parseICS(reader.result);
            Store.update((s) => { events.forEach((ev) => s.events.push(ev)); });
            C.toast("Imported " + events.length + " events");
            render("calendar");
          } catch (err) { C.toast("ICS import failed"); }
          finally { icsImport.value = ""; }
        };
        reader.readAsText(file);
      });
    }
  }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportData() {
    if (typeof Audit !== "undefined") Audit.log("export.json", todayStr());
    const payload = Store.exportPayload ? Store.exportPayload() : { format: "l-os-v1", ...Store.get() };
    download(`l-os-backup-${todayStr()}.json`, JSON.stringify(payload, null, 2), "application/json");
    C.toast("Backup downloaded (v2 split — hot + canvas + cold)");
  }

  function exportObsidian() {
    const s = Store.get();
    let md = `# L — ${prettyDate(todayStr())}\n\ntags: [los]\n\n`;

    md += `## Current focus\n`;
    Store.currentAssignments().forEach((a) => {
      if (a.current) md += `- **${a.track.name}** (by ${a.current.endDate}): ${a.current.topic.title} — ${a.current.topic.detail || ""}\n`;
    });

    md += `\n## Curriculum\n`;
    (s.curriculum.tracks || []).forEach((t) => {
      md += `\n### ${t.icon} ${t.name}\n`;
      Store.trackStatus(t).forEach((r) => {
        const box = r.topic.done ? "x" : " ";
        md += `- [${box}] ${r.startDate}–${r.endDate} — ${r.topic.title}${r.topic.detail ? ` — ${r.topic.detail}` : ""}\n`;
      });
    });

    md += `\n## Tasks\n`;
    (s.customTasks || []).forEach((t) => { md += `- [${t.done ? "x" : " "}] (${t.cat}) ${t.text}\n`; });

    md += `\n## Ideas\n`;
    s.ideas.forEach((i) => { md += `- [${i.tag}] ${i.text} _(${i.date})_\n`; });

    md += `\n## Think about\n`;
    (s.thinkAbout || []).forEach((i) => { md += `- ${i.text} _(${i.date})_\n`; });

    md += `\n## Recent daily logs\n`;
    Object.keys(s.dailyLog).sort().reverse().slice(0, 30).forEach((date) => {
      const l = s.dailyLog[date];
      const done = Object.values(l.checks || {}).filter(Boolean).length;
      md += `\n### ${date}\n- Checks: ${done}\n`;
      if (l.proteinG) md += `- Protein: ${l.proteinG} g\n`;
      if (l.steps) md += `- Steps: ${l.steps}\n`;
      if (l.workoutId) md += `- Workout: ${l.workoutId}\n`;
      if (l.fluteMin) md += `- Flute: ${l.fluteMin} min\n`;
      if (l.journal) md += `- Journal: ${l.journal}\n`;
    });

    download(`l-os-obsidian-${todayStr()}.md`, md, "text/markdown");
    C.toast("Markdown exported for Obsidian");
  }

  /* ----- Pomodoro focus timer (module-scoped so it survives re-renders) ----- */
  function freshFocus() {
    const cfg = Store.get().focusConfig || { workMin: 25, breakMin: 5 };
    return { id: null, remaining: cfg.workMin * 60, phase: "work", running: false, distractions: 0, plannedMin: cfg.workMin, task: "" };
  }
  let focus = freshFocus();

  function focusPaint() {
    const clock = document.getElementById("focusClock");
    if (!clock) return;
    let rem = focus.remaining;
    if (rem <= 0 && !focus.running) rem = (Store.get().focusConfig.workMin || 25) * 60;
    const m = Math.floor(rem / 60), sec = rem % 60;
    clock.textContent = `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    const arc = document.getElementById("pomodoroRingArc");
    if (arc) {
      const cfg = Store.get().focusConfig || { workMin: 25, breakMin: 5 };
      const total = focus.phase === "break" ? (cfg.breakMin || 5) * 60 : (focus.plannedMin || cfg.workMin || 25) * 60;
      const r = 54, c = 2 * Math.PI * r;
      const pct = total ? rem / total : 0;
      arc.setAttribute("stroke-dashoffset", String(c - pct * c));
    }
    const ph = document.getElementById("focusPhase");
    if (ph) ph.textContent = `${focus.running ? "running" : "ready/paused"} · ${focus.phase} session`;
    const dc = document.getElementById("distCount");
    if (dc) dc.textContent = focus.distractions;
  }

  function focusTick() {
    if (!focus.running) return;
    if (focus.remaining > 0) { focus.remaining--; focusPaint(); return; }
    clearInterval(focus.id); focus.id = null; focus.running = false;
    const cfg = Store.get().focusConfig;
    if (focus.phase === "work") {
      Store.update((s) => s.focusSessions.push({ id: uid(), date: todayStr(), minutes: focus.plannedMin, task: focus.task, distractions: focus.distractions }));
      notify("Focus session done ✅", `Nice. Take a ${cfg.breakMin}-min break.`);
      if (typeof Sounds !== "undefined") Sounds.complete();
      focus.phase = "break"; focus.distractions = 0; focus.remaining = cfg.breakMin * 60;
    } else {
      notify("Break over ☕", "Back to it — start the next session.");
      focus.phase = "work"; focus.remaining = cfg.workMin * 60; focus.plannedMin = cfg.workMin;
    }
    if (current === "focus") render(); else focusPaint();
  }

  function focusStart() {
    if (focus.running) return;
    if (focus.remaining <= 0) { const cfg = Store.get().focusConfig; focus.remaining = cfg.workMin * 60; focus.phase = "work"; focus.plannedMin = cfg.workMin; }
    focus.task = val("focusTask") || focus.task;
    focus.running = true;
    clearInterval(focus.id);
    focus.id = setInterval(focusTick, 1000);
    focusPaint();
  }

  /* ----- interactive week time-grid (drag-create / move / resize / right-click) ----- */
  let ctxEl = null;
  function closeCtxMenu() {
    if (ctxEl) { ctxEl.remove(); ctxEl = null; document.removeEventListener("pointerdown", ctxOutside, true); }
  }
  function ctxOutside(e) { if (ctxEl && !ctxEl.contains(e.target)) closeCtxMenu(); }
  function openCtxMenu(x, y, items) {
    closeCtxMenu();
    const menu = document.createElement("div");
    menu.className = "ctx-menu";
    items.forEach((it) => {
      const b = document.createElement("button");
      if (it.danger) b.className = "danger";
      b.textContent = it.label;
      b.addEventListener("click", () => { closeCtxMenu(); it.fn(); });
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    ctxEl = menu;
    const mw = 160, mh = items.length * 40 + 14;
    menu.style.left = Math.min(x, window.innerWidth - mw) + "px";
    menu.style.top = Math.min(y, window.innerHeight - mh) + "px";
    setTimeout(() => document.addEventListener("pointerdown", ctxOutside, true), 0);
  }
  window.openCtxMenu = openCtxMenu;

  function calGridBind() {
    const grid = document.getElementById("calGrid");
    if (!grid) return;
    closeCtxMenu();
    const HOURH = CAL_HOURH, H0 = CAL_H0, H1 = CAL_H1, SNAP = 30;
    const minTop = (min) => ((min - H0 * 60) / 60) * HOURH;
    const minAt = (col, clientY) => {
      const r = col.getBoundingClientRect();
      let m = H0 * 60 + ((clientY - r.top) / HOURH) * 60;
      m = Math.round(m / SNAP) * SNAP;
      return Math.max(H0 * 60, Math.min(H1 * 60, m));
    };
    const colAt = (x, y) => { const el = document.elementFromPoint(x, y); return el ? el.closest(".cal-col") : null; };
    let st = null;

    function onMove(e) {
      if (!st) return;
      if (st.mode === "create") {
        const m = minAt(st.col, e.clientY);
        const a = Math.min(st.anchor, m), b = Math.max(st.anchor, m);
        st.a = a; st.b = (b - a < SNAP) ? a + SNAP : b;
        st.ghost.style.top = minTop(a) + "px";
        st.ghost.style.height = Math.max(16, ((st.b - a) / 60) * HOURH) + "px";
      } else if (st.mode === "move") {
        const col = colAt(e.clientX, e.clientY) || st.el.parentElement;
        let ns = Math.round((minAt(col, e.clientY) - st.grab) / SNAP) * SNAP;
        ns = Math.max(H0 * 60, Math.min(H1 * 60 - st.dur, ns));
        st.newStart = ns; st.newDate = col.dataset.date;
        if (col !== st.el.parentElement) col.appendChild(st.el);
        st.el.style.top = minTop(ns) + "px";
      } else if (st.mode === "resize") {
        const m = minAt(st.el.parentElement, e.clientY);
        st.newEnd = Math.max(st.startMin + SNAP, m);
        st.el.style.height = Math.max(16, ((st.newEnd - st.startMin) / 60) * HOURH) + "px";
      }
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      grid.classList.remove("dragging");
      const cur = st; st = null;
      if (!cur) return;
      if (cur.el) cur.el.style.pointerEvents = "";
      if (cur.mode === "create") {
        if (cur.ghost && cur.ghost.parentElement) cur.ghost.parentElement.removeChild(cur.ghost);
        const a = cur.a != null ? cur.a : cur.anchor, b = cur.b != null ? cur.b : cur.anchor + 60;
        openBlockModal({ date: cur.date, startMin: a, endMin: b });
      } else if (cur.mode === "move") {
        if (cur.newStart != null) Store.update((s) => { const b = s.timeBlocks.find((x) => x.id === cur.id); if (b) { b.start = calMinToHM(cur.newStart); b.end = calMinToHM(cur.newStart + cur.dur); b.date = cur.newDate || b.date; } });
        render();
      } else if (cur.mode === "resize") {
        if (cur.newEnd != null) Store.update((s) => { const b = s.timeBlocks.find((x) => x.id === cur.id); if (b) b.end = calMinToHM(cur.newEnd); });
        render();
      }
    }
    grid.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return;
      const col = e.target.closest(".cal-col");
      const ev = e.target.closest(".cal-ev");
      const handle = e.target.closest(".cal-ev-resize");
      if (ev && ev.classList.contains("readonly")) return;
      if (handle && ev) {
        st = { mode: "resize", el: ev, id: ev.dataset.id, startMin: +ev.dataset.start };
      } else if (ev) {
        const a = +ev.dataset.start, b = +ev.dataset.end;
        st = { mode: "move", el: ev, id: ev.dataset.id, dur: b - a, grab: (col ? minAt(col, e.clientY) : a) - a };
        ev.style.pointerEvents = "none";
      } else if (col) {
        const ghost = document.createElement("div");
        ghost.className = "cal-ghost";
        col.appendChild(ghost);
        st = { mode: "create", col, date: col.dataset.date, anchor: minAt(col, e.clientY), ghost };
      } else return;
      grid.classList.add("dragging");
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp, { once: true });
      e.preventDefault();
    });
    grid.addEventListener("contextmenu", (e) => {
      const ev = e.target.closest(".cal-ev");
      const col = e.target.closest(".cal-col");
      if (ev && !ev.classList.contains("readonly")) {
        e.preventDefault();
        const id = ev.dataset.id;
        openCtxMenu(e.clientX, e.clientY, [
          { label: "Edit block", fn: () => openBlockModal({ blockId: id }) },
          { label: "Delete", danger: true, fn: () => { Store.update((s) => { s.timeBlocks = s.timeBlocks.filter((x) => x.id !== id); }); render(); } },
        ]);
      } else if (col) {
        e.preventDefault();
        const m = minAt(col, e.clientY), date = col.dataset.date;
        openCtxMenu(e.clientX, e.clientY, [
          { label: "Add block here", fn: () => openBlockModal({ date, startMin: m, endMin: m + 60 }) },
        ]);
      }
    });
    if (Store.experienceOn("motion", "calendar")) {
      const todayCol = grid.querySelector(`.cal-col[data-date="${todayStr()}"]`);
      let line = grid.querySelector(".cal-now-line");
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      if (todayCol && mins >= H0 * 60 && mins <= H1 * 60) {
        if (!line) { line = document.createElement("div"); line.className = "cal-now-line"; todayCol.appendChild(line); }
        line.style.top = minTop(mins) + "px";
      } else if (line) line.remove();
    }
  }

  function applyExperienceClass() {
    const app = document.getElementById("app");
    if (!app || typeof Store.experienceOn !== "function") return;
    const on = Store.experienceOn("motion");
    app.classList.toggle("motion-on", on);
    app.classList.toggle("motion-off", !on);
  }

  function bindDetailNotes() {
    document.querySelectorAll(".detail-notes").forEach((ta) => {
      if (ta.dataset.bound) return;
      ta.dataset.bound = "1";
      ta.addEventListener("blur", () => Actions.saveDetailNotes(ta));
    });
    document.querySelectorAll("#detailMinutes").forEach((inp) => {
      if (inp.dataset.bound) return;
      inp.dataset.bound = "1";
      inp.addEventListener("change", () => Actions.blurDetailMinutes(inp));
    });
    document.querySelectorAll("#detailDueDate, #detailRemindTime").forEach((inp) => {
      if (inp.dataset.bound) return;
      inp.dataset.bound = "1";
      inp.addEventListener("change", () => {
        const fn = Actions[inp.dataset.action];
        if (fn) fn(inp);
      });
    });
  }

  function paintSessionElapsed(selector) {
    document.querySelectorAll(selector).forEach((el) => {
      const start = parseInt(el.dataset.startedAt, 10);
      if (!start) return;
      const sec = Math.floor((Date.now() - start) / 1000);
      const m = Math.floor(sec / 60), s = sec % 60;
      el.textContent = `${pad2(m)}:${pad2(s)}`;
    });
  }

  function fluteBind() {
    paintSessionElapsed(".flute-elapsed[data-started-at]");
    const quick = document.getElementById("fluteRecFile");
    if (quick && !quick.dataset.bound) {
      quick.dataset.bound = "1";
      quick.addEventListener("change", () => handleFluteRecFile(quick));
    }
    bindDetailNotes();
    if (!_fluteElapsedTimer) _fluteElapsedTimer = setInterval(() => {
      if (current === "flute") paintSessionElapsed(".flute-elapsed[data-started-at]");
    }, 1000);
  }

  function cseBind() {
    paintSessionElapsed(".cse-elapsed[data-started-at]");
    bindDetailNotes();
    if (!_cseElapsedTimer) _cseElapsedTimer = setInterval(() => {
      if (current === "cse") paintSessionElapsed(".cse-elapsed[data-started-at]");
    }, 1000);
  }

  let _fluteElapsedTimer = null;
  let _cseElapsedTimer = null;

  async function handleFluteRecFile(input) {
    const file = input.files && input.files[0];
    if (!file || typeof BlobStore === "undefined") return;
    try {
      const id = uid();
      await BlobStore.put(id, file);
      Store.update((s) => {
        s.fluteRecordings.push({
          id: uid(), date: todayStr(), weekSaturday: Store.saturdayOfWeek(new Date()),
          blobId: id, durationSec: 0, note: file.name,
        });
      });
      if (typeof Sounds !== "undefined") Sounds.success();
      C.toast("Recording saved");
      render("flute");
    } catch (e) {
      C.toast("Could not save recording");
    }
    input.value = "";
  }

  function projectBind() {
    paintSessionElapsed(".proj-elapsed[data-started-at]");
  }

  function fitnessBind() {
    paintFitElapsed();
    const quick = document.getElementById("fitPhotoQuickFile");
    if (quick && !quick.dataset.bound) {
      quick.dataset.bound = "1";
      quick.addEventListener("change", () => handleFitPhotoFileInput(quick));
    }
    hydrateProgressPhotoThumbs();
  }

  function todayBind() {
    const photo = document.getElementById("coolSpotPhotoFile");
    if (photo && !photo.dataset.bound) {
      photo.dataset.bound = "1";
      photo.addEventListener("change", () => handleCoolSpotPhotoInput(photo));
    }
    hydrateCoolSpotThumbs();
    let top3Timer;
    document.querySelectorAll(".top3-input").forEach((inp) => {
      if (inp.dataset.top3Bound) return;
      inp.dataset.top3Bound = "1";
      inp.addEventListener("input", () => {
        clearTimeout(top3Timer);
        top3Timer = setTimeout(() => Actions.saveTop3(inp), 400);
      });
      inp.addEventListener("blur", () => Actions.saveTop3(inp));
    });
  }

  function historyBind() {
    hydrateCoolSpotThumbs();
  }

  async function hydrateCoolSpotThumbs() {
    if (typeof BlobStore === "undefined") return;
    document.querySelectorAll(".cool-spot-thumb[data-blob-id]").forEach(async (btn) => {
      const id = btn.dataset.blobId;
      if (!id || btn.dataset.hydrated) return;
      btn.dataset.hydrated = "1";
      try {
        const url = await BlobStore.getObjectUrl(id);
        if (!url) return;
        let img = btn.querySelector("img");
        if (!img) {
          img = document.createElement("img");
          img.alt = "";
          img.loading = "lazy";
          btn.insertBefore(img, btn.firstChild);
          const ph = btn.querySelector(".fit-photo-placeholder");
          if (ph) ph.remove();
        }
        img.src = url;
      } catch (_) {}
    });
  }

  async function hydrateProgressPhotoThumbs() {
    if (typeof BlobStore === "undefined") return;
    document.querySelectorAll(".fit-photo-thumb[data-blob-id]").forEach(async (btn) => {
      const id = btn.dataset.blobId;
      if (!id || btn.dataset.hydrated) return;
      btn.dataset.hydrated = "1";
      try {
        const url = await BlobStore.getObjectUrl(id);
        if (!url) return;
        let img = btn.querySelector("img");
        if (!img) {
          img = document.createElement("img");
          img.alt = "";
          img.loading = "lazy";
          btn.insertBefore(img, btn.firstChild);
          const ph = btn.querySelector(".fit-photo-placeholder");
          if (ph) ph.remove();
        }
        img.src = url;
      } catch (_) {}
    });
  }

  function settingsBind() {
    const cb = document.getElementById("desktopAutostart");
    if (cb && !cb.dataset.bound) {
      cb.dataset.bound = "1";
      cb.addEventListener("change", () => Actions.toggleDesktopAutostart(cb));
    }
    const resetConfirm = document.getElementById("resetConfirmText");
    const resetBtn = document.getElementById("resetConfirmBtn");
    if (resetConfirm && resetBtn) {
      const syncReset = () => { resetBtn.disabled = resetConfirm.value.trim() !== "DELETE"; };
      resetConfirm.oninput = syncReset;
      syncReset();
    }
    paintStorageMeter();
  }

  async function paintStorageMeter() {
    const el = document.getElementById("storageMeter");
    if (!el) return;
    let blobMb = 0;
    if (typeof BlobStore !== "undefined" && BlobStore.estimateBytes) {
      try { blobMb = (await BlobStore.estimateBytes()) / (1024 * 1024); } catch (_) {}
    }
    let quotaMb = "—";
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        if (est.quota) quotaMb = (est.quota / (1024 * 1024)).toFixed(0);
      } catch (_) {}
    }
    const jsonKb = Math.round(JSON.stringify(Store.get()).length / 1024);
    const st = Store.storageStats ? Store.storageStats() : { hotKb: jsonKb, canvasKb: 0, dailyKb: 0, coldKb: 0 };
    el.className = "storage-meter";
    el.innerHTML = [
      ["Hot JSON", `${st.hotKb} KB`],
      ["Daily logs", `${st.dailyKb || 0} KB`],
      ["Canvas", `${st.canvasKb} KB`],
      ["Cold logs", `${st.coldKb} KB`],
      ["Blobs", `${blobMb.toFixed(1)} MB`],
      ["Quota", `${quotaMb} MB`],
    ].map(([label, val]) => `<div class="storage-stat"><span class="storage-label">${label}</span><b class="storage-val">${val}</b></div>`).join("");
  }

  function paintFitElapsed() {
    document.querySelectorAll(".fit-elapsed[data-started-at]").forEach((el) => {
      const start = parseInt(el.dataset.startedAt, 10);
      if (!start) return;
      const sec = Math.floor((Date.now() - start) / 1000);
      const m = Math.floor(sec / 60), s = sec % 60;
      el.textContent = `${pad2(m)}:${pad2(s)}`;
    });
  }

  let _sessionBarCtx = null;

  function activeSessionInfo() {
    const s = Store.get();
    if (s.activeProjectSession) {
      const p = Store.projectById(Store.activeProjectId());
      return { label: p ? `${p.name} · build` : "Build session", startedAt: s.activeProjectSession.startedAt, view: "project", tab: "build", finish: "completeProjectSession" };
    }
    if (s.activeDsaSession) {
      return { label: "DSA practice block", startedAt: s.activeDsaSession.startedAt, view: "cse", tab: "dashboard", finish: "completeDsaSession" };
    }
    if (s.activeStudySession) {
      return { label: s.activeStudySession.label || "Study session", startedAt: s.activeStudySession.startedAt, view: "academics", tab: null, finish: "completeStudySession" };
    }
    if (s.activeFluteSession) {
      return { label: "Flute practice", startedAt: s.activeFluteSession.startedAt, view: "flute", tab: "session", finish: "completeFluteSession" };
    }
    if (s.activeFitnessSession) {
      return { label: "Workout", startedAt: s.activeFitnessSession.startedAt || Date.now(), view: "fitness", tab: "session", finish: "completeFitSession" };
    }
    return null;
  }

  function paintSessionBar() {
    const bar = document.getElementById("sessionBar");
    if (!bar) return;
    const info = activeSessionInfo();
    if (!info) {
      bar.classList.add("hidden");
      document.body.classList.remove("session-active");
      _sessionBarCtx = null;
      return;
    }
    _sessionBarCtx = info;
    bar.classList.remove("hidden");
    document.body.classList.add("session-active");
    const labelEl = document.getElementById("sessionBarLabel");
    const elapsedEl = document.getElementById("sessionBarElapsed");
    if (labelEl) labelEl.textContent = info.label;
    if (elapsedEl && info.startedAt) {
      const sec = Math.floor((Date.now() - info.startedAt) / 1000);
      const m = Math.floor(sec / 60), s = sec % 60;
      elapsedEl.textContent = `${pad2(m)}:${pad2(s)}`;
    }
  }

  function kanbanDropTask(board, dragId, col) {
    if (!dragId || !col) return;
    const doingCol = (DATA.kanbanCols || []).find((c) => c.id === "doing");
    const wip = doingCol && doingCol.wip != null ? doingCol.wip : 3;
    let blocked = false;
    Store.update((s) => {
      const t = s.customTasks.find((x) => x.id === dragId);
      if (!t) return;
      if (col === "doing") {
        const doingCount = s.customTasks.filter((x) => !x.done && x.kanban === "doing" && x.id !== dragId).length;
        if (doingCount >= wip) { blocked = true; return; }
      }
      t.kanban = col;
      t.done = col === "done";
    });
    if (blocked) {
      C.toast(`Doing column full (WIP ${wip})`);
      if (typeof Sounds !== "undefined") Sounds.error();
      return;
    }
    if (typeof Sounds !== "undefined") Sounds.tap();
    UI.kanbanTab = "board";
    render("kanban");
  }

  function kanbanBind() {
    const board = document.getElementById("kanbanBoard");
    if (!board) return;
    let dragId = null;
    board.querySelectorAll(".kanban-card[draggable]").forEach((card) => {
      card.addEventListener("dragstart", (e) => {
        if (e.target.closest("button, input, a")) { e.preventDefault(); return; }
        dragId = card.dataset.id;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", dragId); } catch (_) {}
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        dragId = null;
        board.querySelectorAll(".kanban-list").forEach((l) => l.classList.remove("drag-over"));
      });
    });
    board.querySelectorAll(".kanban-list").forEach((list) => {
      list.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        list.classList.add("drag-over");
      });
      list.addEventListener("dragleave", (e) => {
        if (!list.contains(e.relatedTarget)) list.classList.remove("drag-over");
      });
      list.addEventListener("drop", (e) => {
        e.preventDefault();
        list.classList.remove("drag-over");
        const col = list.dataset.dropCol;
        const id = dragId || e.dataTransfer.getData("text/plain");
        kanbanDropTask(board, id, col);
      });
    });
  }

  function pageBind() {
    const board = document.getElementById("pageKanbanBoard");
    if (!board) return;
    let dragId = null, pageId = board.dataset.page;
    board.querySelectorAll(".kanban-card[draggable]").forEach((card) => {
      card.addEventListener("dragstart", (e) => {
        if (e.target.closest("button, input, a")) { e.preventDefault(); return; }
        dragId = card.dataset.cardId;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", dragId); } catch (_) {}
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        dragId = null;
        board.querySelectorAll(".kanban-list").forEach((l) => l.classList.remove("drag-over"));
      });
    });
    board.querySelectorAll(".kanban-list").forEach((list) => {
      list.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        list.classList.add("drag-over");
      });
      list.addEventListener("dragleave", (e) => {
        if (!list.contains(e.relatedTarget)) list.classList.remove("drag-over");
      });
      list.addEventListener("drop", (e) => {
        e.preventDefault();
        list.classList.remove("drag-over");
        const col = list.dataset.dropCol;
        const id = dragId || e.dataTransfer.getData("text/plain");
        dragId = id;
        if (!dragId || !col) return;
        Store.update((s) => {
          const p = (s.pages || []).find((x) => x.id === pageId);
          if (!p || !p.data.columns) return;
          let card = null, fromCol = null;
          p.data.columns.forEach((c) => {
            const hit = (c.cards || []).find((x) => x.id === dragId);
            if (hit) { card = hit; fromCol = c; }
          });
          if (!card || !fromCol) return;
          fromCol.cards = fromCol.cards.filter((x) => x.id !== dragId);
          const dest = p.data.columns.find((c) => c.id === col);
          if (dest) dest.cards.push(card);
        });
        render("page");
      });
    });
  }

  let canvasAttached = false;
  function canvasBind() {
    const wrap = document.getElementById("ideaCanvas");
    if (!wrap || typeof CanvasEngine === "undefined") return;
    canvasAttached = true;
    const state = Store.canvasObj();
    CanvasEngine.attach(wrap, {
      state,
      persist: () => Store.update(() => {}),
      onRender: () => {},
    });
  }

  /* ----- coding profiles sync (Codeforces public API + LeetCode community proxy) ----- */
  let codingSyncing = false;
  /* fetch JSON with a hard timeout so a hung/blocked endpoint can never wedge the sync */
  async function fetchJSON(url, ms = 12000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); return await r.json(); }
    finally { clearTimeout(t); }
  }
  async function refreshCoding() {
    if (codingSyncing) return;
    const c = Store.coding(); // ensures friends/stats exist even on a partially-restored backup
    const cfList = [...new Set([c.cfHandle, ...c.friends.map((f) => f.cf)].filter(Boolean))];
    const lcList = [...new Set([c.lcUser, ...c.friends.map((f) => f.lc)].filter(Boolean))];
    if (!cfList.length && !lcList.length) return C.toast("Add a handle first");
    codingSyncing = true;
    const btn = document.getElementById("cfRefreshBtn");
    if (btn) { btn.textContent = "Syncing…"; btn.disabled = true; }

    try {
      // Codeforces: ratings/ranks in one batched call (lightweight)
      if (cfList.length) {
        try {
          const j = await fetchJSON(`https://codeforces.com/api/user.info?handles=${cfList.map(encodeURIComponent).join(";")}`);
          if (j.status === "OK") {
            Store.update((s) => {
              j.result.forEach((u) => {
                const k = "cf:" + u.handle.toLowerCase();
                s.coding.stats[k] = Object.assign({}, s.coding.stats[k], {
                  rating: u.rating != null ? u.rating : null,
                  rank: u.rank || "unrated",
                  maxRating: u.maxRating != null ? u.maxRating : null,
                  ts: Date.now(),
                });
              });
            });
          }
        } catch (e) { /* offline / blocked / timed out — keep cached */ }
      }

      // Codeforces solved counts: per-handle submission history (best-effort, parallel)
      await Promise.allSettled(cfList.map(async (h) => {
        try {
          const j = await fetchJSON(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(h)}`);
          if (j.status !== "OK") return;
          const solved = new Set();
          j.result.forEach((sub) => { if (sub.verdict === "OK" && sub.problem) solved.add((sub.problem.contestId || "x") + "-" + sub.problem.index); });
          Store.update((s) => { const k = "cf:" + h.toLowerCase(); s.coding.stats[k] = Object.assign({}, s.coding.stats[k], { solved: solved.size, ts: Date.now() }); });
        } catch (e) { /* ignore this handle */ }
      }));

      // LeetCode: per-user via community proxy
      const base = (c.lcApi || "https://alfa-leetcode-api.onrender.com").replace(/\/$/, "");
      await Promise.allSettled(lcList.map(async (u) => {
        try {
          const j = await fetchJSON(`${base}/${encodeURIComponent(u)}/solved`);
          const solved = j.solvedProblem != null ? j.solvedProblem : (j.totalSolved != null ? j.totalSolved : null);
          Store.update((s) => {
            s.coding.stats["lc:" + u.toLowerCase()] = {
              solved, easy: j.easySolved != null ? j.easySolved : null,
              medium: j.mediumSolved != null ? j.mediumSolved : null,
              hard: j.hardSolved != null ? j.hardSolved : null, ts: Date.now(),
            };
          });
        } catch (e) { /* ignore this user */ }
      }));

      Store.update((s) => { s.coding.lastSync = Date.now(); });
      C.toast("Profiles synced");
    } finally {
      // Always release the lock and restore the button, even if something above threw.
      codingSyncing = false;
      if (current === "cse") render();
      else if (btn) { btn.textContent = "↻ Refresh"; btn.disabled = false; }
    }
  }

  /* ----- notifications + loud reminders ----- */
  const firedReminders = new Set();
  const activeReminderAlerts = new Map();

  function playReminderSound() {
    const st = Store.get().settings || {};
    if (st.reminderSound === false || typeof Sounds === "undefined") return;
    Sounds.alarm();
  }

  function paintReminderBanner() {
    const root = document.getElementById("reminderAlerts");
    if (!root) return;
    if (!activeReminderAlerts.size) {
      root.innerHTML = "";
      root.classList.remove("show");
      return;
    }
    root.classList.add("show");
    root.innerHTML = [...activeReminderAlerts.values()].map((r) => `
      <div class="reminder-alert-card block-card">
        <div class="reminder-alert-main">
          <span class="eyebrow">Reminder · ${esc(r.time || "now")}</span>
          <strong>${esc(r.text)}</strong>
        </div>
        <div class="reminder-alert-actions">
          <button class="btn sm" data-action="dismissReminderAlert" data-id="${esc(r.id)}">Done</button>
          <button class="btn ghost sm" data-action="snoozeReminderAlert" data-id="${esc(r.id)}">Snooze 10m</button>
        </div>
      </div>`).join("");
  }

  function pushReminderAlert(r) {
    const key = r.id + "|" + todayStr();
    if (activeReminderAlerts.has(key)) return;
    activeReminderAlerts.set(key, r);
    paintReminderBanner();
    playReminderSound();
    const st = Store.get().settings || {};
    if (st.reminderRepeat !== false) {
      const repeat = setInterval(() => {
        if (!activeReminderAlerts.has(key)) { clearInterval(repeat); return; }
        playReminderSound();
      }, 60000);
      r._repeatTimer = repeat;
    }
  }

  function notify(title, body, opts = {}) {
    if (opts.loud) playReminderSound();
    else if (opts.sound !== false && typeof Sounds !== "undefined") Sounds.reminder();
    C.toast(title.replace(/[^\w\s]/g, "").trim() + (body ? " — " + body : ""));
    try {
      if (Store.get().settings.notifications && typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(title, { body });
      }
    } catch (e) { /* ignore */ }
  }
  function toggleNotifications() {
    const on = Store.get().settings.notifications;
    if (on) { Store.update((s) => { s.settings.notifications = false; }); C.toast("Reminders disabled"); render(); return; }
    if (typeof Notification === "undefined") { C.toast("Notifications not supported"); return; }
    Notification.requestPermission().then((perm) => {
      Store.update((s) => { s.settings.notifications = perm === "granted"; });
      C.toast(perm === "granted" ? "Reminders enabled (with sound)" : "Permission denied");
      render();
    });
  }

  Actions.dismissReminderAlert = function (el) {
    const id = el.dataset.id;
    for (const [key, r] of activeReminderAlerts.entries()) {
      if (!key.startsWith(id + "|")) continue;
      if (r._repeatTimer) clearInterval(r._repeatTimer);
      activeReminderAlerts.delete(key);
    }
    Store.update(() => {
      const l = Store.dayLog();
      l.remindersDone = l.remindersDone || {};
      l.remindersDone[id] = true;
    });
    paintReminderBanner();
    C.toast("Reminder cleared");
  };

  Actions.snoozeReminderAlert = function (el) {
    const id = el.dataset.id;
    for (const [key, r] of activeReminderAlerts.entries()) {
      if (!key.startsWith(id + "|")) continue;
      if (r._repeatTimer) clearInterval(r._repeatTimer);
      activeReminderAlerts.delete(key);
    }
    paintReminderBanner();
    setTimeout(() => {
      const r = (Store.get().reminders || []).find((x) => x.id === id);
      if (r && !Store.reminderDone(id)) pushReminderAlert(r);
    }, 10 * 60 * 1000);
    C.toast("Snoozed 10 minutes");
  };

  /* ----- theme ----- */
  function applyTheme() {
    const theme = (Store.get().settings && Store.get().settings.theme) || "matte";
    document.body.setAttribute("data-theme", theme);
    try { localStorage.setItem("lifeOS.theme", theme); } catch (_) {}
  }

  /* ----- Obsidian Canvas (.canvas / JSONCanvas) export ----- */
  function exportCanvas() {
    const s = Store.get();
    const nodes = [], edges = [];
    const colors = ["1", "2", "3", "4", "5", "6"];
    let colX = 0;
    (s.curriculum.tracks || []).forEach((t, ti) => {
      const x = colX; colX += 360;
      nodes.push({ id: "track_" + t.id, type: "text", text: `# ${t.icon} ${t.name}\n${Store.trackTotalHours(t)}h total`, x, y: -160, width: 300, height: 90, color: colors[ti % colors.length] });
      let prev = "track_" + t.id;
      Store.trackStatus(t).forEach((r, i) => {
        const id = "topic_" + r.topic.id;
        const subs = (r.topic.subtopics || []).map((st) => `- [${st.done ? "x" : " "}] ${st.title} (${st.hours}h)`).join("\n");
        nodes.push({ id, type: "text", text: `## ${r.topic.title}\n${r.hours}h · ${r.startDate}–${r.endDate}\n${subs}`, x, y: i * 220, width: 300, height: 190, color: colors[ti % colors.length] });
        edges.push({ id: "e_" + prev + "_" + id, fromNode: prev, toNode: id });
        prev = id;
      });
    });
    // goals column
    (s.goals || []).forEach((g, gi) => {
      nodes.push({ id: "goal_" + g.id, type: "text", text: `# 🎯 ${g.title}\n${g.deadline ? "Due " + g.deadline + "\n" : ""}${(g.milestones || []).map((m) => `- [${m.done ? "x" : " "}] ${m.text}`).join("\n")}`, x: colX, y: gi * 220, width: 320, height: 190, color: "4" });
    });
    download(`l-os-${todayStr()}.canvas`, JSON.stringify({ nodes, edges }, null, 2), "application/json");
    C.toast("Canvas exported — open it in Obsidian");
  }

  /* ----- daily auto-snapshot backup (rolling, last 7 kept on-device) ----- */
  async function autoSnapshot() {
    try {
      const snaps = await Store.loadSnapshotsAsync();
      const today = todayStr();
      if (snaps.length && snaps[snaps.length - 1].date === today) return;
      snaps.push({ date: today, data: Store.exportPayload ? Store.exportPayload() : Store.get() });
      while (snaps.length > 7) snaps.shift();
      await Store.saveSnapshotsAsync(snaps);
    } catch (e) { /* storage full / unavailable — ignore */ }
  }

  /* ----- live stopwatch tick ----- */
  function startStopwatchTick() {
    setInterval(() => {
      const el = document.getElementById("stopwatchDisplay");
      if (el && Store.get().activeTimer) el.textContent = fmtClock(Store.timerElapsed());
    }, 1000);
  }

  /* ----- floating live widget dock (timers + countdowns + today, across all views) ----- */
  function widgetVisible() { return localStorage.getItem("los.widgetDock") === "1"; }
  function applyWidget() {
    const dock = document.getElementById("widgetDock");
    if (!dock) return;
    dock.classList.toggle("hidden", !widgetVisible());
    if (widgetVisible()) paintWidget();
  }
  function toggleWidget() {
    if (typeof Desktop !== "undefined" && Desktop.isDesktop()) {
      Desktop.toggleWidgetWindow().then((shown) => {
        if (shown === null) {
          localStorage.setItem("los.widgetDock", widgetVisible() ? "0" : "1");
          applyWidget();
        }
      });
      return;
    }
    localStorage.setItem("los.widgetDock", widgetVisible() ? "0" : "1");
    applyWidget();
  }
  function paintWidget() {
    const body = document.getElementById("widgetBody");
    if (!body || !widgetVisible()) return;
    const s = Store.get();
    const wcfg = (s.settings && s.settings.widget) || {};
    const rows = [];
    if (focus && focus.running) {
      const m = Math.floor(focus.remaining / 60), sec = focus.remaining % 60;
      rows.push(`<div class="wg-row"><span class="wg-k">Focus · ${esc(focus.phase)}</span><b class="wg-mono">${pad2(m)}:${pad2(sec)}</b></div>`);
    }
    if (s.activeTimer && wcfg.timer !== false) {
      rows.push(`<div class="wg-row"><span class="wg-k">${esc(s.activeTimer.label || "Timer")}</span><b class="wg-mono">${fmtClock(Store.timerElapsed())}</b></div>`);
    }
    if (wcfg.countdowns !== false) {
      const up = Store.upcomingMilestones ? Store.upcomingMilestones().slice(0, 2) : [];
      up.forEach((mil) => {
        const d = Store.daysUntil(mil.date);
        rows.push(`<div class="wg-row"><span class="wg-k">${esc(mil.title)}</span><b class="wg-mono">${d != null ? d + "d" : "—"}</b></div>`);
      });
    }
    const log = Store.dayLog();
    const items = Store.checklist();
    const done = items.filter((c) => log.checks[c.id]).length;
    rows.push(`<div class="wg-row"><span class="wg-k">Habits</span><b class="wg-mono">${done}/${items.length}</b></div>`);
    if (wcfg.habits !== false) {
      const pending = items.filter((c) => !log.checks[c.id]).slice(0, 4);
      pending.forEach((c) => {
        rows.push(`<button type="button" class="wg-habit" data-action="toggleCheck" data-id="${esc(c.id)}">${esc(c.label)}</button>`);
      });
    }
    if (!rows.length) rows.push(`<div class="wg-row wg-idle"><span class="wg-k">All clear</span></div>`);
    body.innerHTML = rows.join("");
    try { document.title = `L · ${done}/${items.length} habits`; } catch (_) {}
  }

  /* ----- live countdown tick (fills any .live-countdown[data-deadline]) ----- */
  function startCountdownTick() {
    const paint = () => {
      paintFitElapsed();
      const nodes = document.querySelectorAll(".live-countdown[data-deadline]");
      if (!nodes.length) return;
      const now = Date.now();
      nodes.forEach((el) => {
        const dl = el.dataset.deadline;
        if (!dl) { el.textContent = "—"; return; }
        const target = new Date(dl.length === 10 ? dl + "T00:00:00" : dl).getTime();
        const up = el.dataset.countup === "1";
        let diff = up ? now - target : target - now;
        if (diff < 0 && !up) { el.textContent = "passed"; el.classList.add("passed"); return; }
        if (diff < 0) diff = 0;
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const sc = Math.floor((diff % 60000) / 1000);
        el.textContent = (up ? "day " + (d + 1) : (d > 0 ? d + "d " : "") + `${pad2(h)}:${pad2(m)}:${pad2(sc)}`);
      });
    };
    paint();
    setInterval(() => { paint(); paintWidget(); paintSessionBar(); paintFitElapsed(); }, 1000);
  }

  /* ----- reminder notifications (fire once at matching HH:MM while app is open) ----- */
  function startReminderScheduler() {
    setInterval(() => {
      const st = Store.get().settings || {};
      if (!st.notifications) return;
      const now = new Date();
      const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
      Store.remindersDueOn().forEach((r) => {
        if (!r.time || r.time !== hhmm) return;
        if (Store.reminderDone(r.id)) return;
        const key = r.id + "|" + todayStr() + "|" + r.time;
        if (firedReminders.has(key)) return;
        firedReminders.add(key);
        pushReminderAlert(r);
        notify("Reminder", r.text, { loud: true });
      });
    }, 15000);
  }

  /* ----- review nudges — repeat until logged for the period ----- */
  const reviewNudgeLast = {};
  const REVIEW_NUDGE_MS = 2 * 60 * 60 * 1000;

  function startReviewNudgeScheduler() {
    const tick = () => {
      const st = Store.get().settings || {};
      if (st.reviewNudges === false) return;
      const due = Store.reviewDueLevels ? Store.reviewDueLevels() : [];
      if (!due.length) return;

      const key = due.join("|") + "|" + todayStr();
      const now = Date.now();
      if (reviewNudgeLast[key] && now - reviewNudgeLast[key] < REVIEW_NUDGE_MS) return;
      reviewNudgeLast[key] = now;

      const labels = {
        daily: "Daily review due — log it in Reviews",
        weekly: "Weekly review due this weekend — capture, review, plan",
        yearly: `Year review due — log ${new Date().getFullYear()} before the day ends`,
      };
      due.forEach((level) => {
        notify(labels[level] || "Review due", "Open Reviews from the sidebar or Today.");
      });
      paintReviewNavDot();
    };
    tick();
    setInterval(tick, 5 * 60 * 1000);
  }

  function paintReviewNavDot() {
    const due = Store.reviewDueLevels ? Store.reviewDueLevels() : [];
    const on = due.length > 0;
    document.querySelectorAll(".nav-accordion[data-nav-group='reflect'] .nav-accordion-head").forEach((el) => {
      el.classList.toggle("has-reminder", on);
    });
    document.querySelectorAll(".nav-item[data-view='reviews']").forEach((el) => {
      el.classList.toggle("has-reminder", on);
    });
  }

  /* ----- weekly goals review nudge (once per week, first open of the week) ----- */
  function weeklyGoalsNudge() {
    try {
      const s = Store.get();
      if (!s.settings.notifications) return;
      const goals = s.goals || [];
      if (!goals.length) return;
      const wk = dateStr(weekStart());
      if (localStorage.getItem("los.goalsNudge") === wk) return;
      localStorage.setItem("los.goalsNudge", wk);
      const top = goals.slice().sort((a, b) => (b.priority || 5) - (a.priority || 5))[0];
      notify("Weekly goals review", `${goals.length} goals — top: ${top.title} (P${top.priority || 5}).`);
    } catch (e) { /* ignore */ }
  }

  /* ----- PWA: register service worker (never in Tauri desktop) ----- */
  function isDesktopApp() {
    return !!(typeof window !== "undefined" && window.__TAURI__);
  }

  async function clearServiceWorkers() {
    if (!("serviceWorker" in navigator)) return;
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("los-")).map((k) => caches.delete(k)));
      }
    } catch (_) {}
  }

  function registerSW() {
    try {
      if (isDesktopApp()) return;
      if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      }
    } catch (e) { /* ignore */ }
  }

  function setBootMsg(msg) {
    const el = document.getElementById("bootMsg");
    if (el) el.textContent = msg || "";
  }

  function hideBootScreen() {
    const el = document.getElementById("bootScreen");
    if (el) {
      el.classList.add("hidden");
      setTimeout(() => { el.style.display = "none"; }, 300);
    }
  }

  function showBootError(msg) {
    const el = document.getElementById("bootScreen");
    if (!el) return;
    el.innerHTML = `<div class="boot-error">
      <div class="boot-logo"><svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="14" fill="#0f0f0f"/><path d="M18 14h8v22c0 10 4 14 12 14 4 0 8-1 10-3v7c-3 2-7 3-12 3-10 0-18-6-18-20V14z" fill="#3ecf8e"/></svg></div>
      <div class="boot-title">Could not start</div>
      <p class="boot-msg">${esc(String(msg || "Unknown error"))}</p>
      <button class="btn" type="button" onclick="location.reload()">Retry</button>
    </div>`;
    el.classList.remove("hidden");
    el.style.display = "grid";
  }

  async function migrateExperiencePaths() {
    Store.ensureFlutePath();
    Store.ensureDsaPath();
    Store.update((s) => {
      s.settings.experience = Object.assign({
        motion: true, sound: true, ambient: false, webgl: false,
        reducedMotion: false, haptics: true, sectionOverrides: {},
      }, s.settings.experience || {});
      (s.fluteSongs || []).forEach((song) => {
        if (!song.resources) song.resources = [];
        if (!song.coverColor) song.coverColor = DATA.tileColors[Math.abs(hashStr(song.id)) % DATA.tileColors.length];
      });
      s.projectShip = Object.assign({ readme: false, deployed: false, demo: false }, s.projectShip || {});
    });
  }

  async function migrateProgressPhotosToBlob() {
    if (typeof BlobStore === "undefined" || !BlobStore.putDataUrl) return;
    const pending = (Store.get().progressPhotos || []).filter((p) => p.data && !p.blobId);
    if (!pending.length) return;
    for (const p of pending) {
      try {
        const dataUrl = `data:${p.mime || "image/jpeg"};base64,${p.data}`;
        await BlobStore.putDataUrl(p.id, dataUrl);
      } catch (e) {
        console.warn("Blob migrate skip", p.id, e);
      }
    }
    Store.update((s) => {
      (s.progressPhotos || []).forEach((p) => {
        if (p.data && !p.blobId && pending.some((x) => x.id === p.id)) {
          p.blobId = p.id;
          delete p.data;
        }
      });
    });
    if (typeof Audit !== "undefined") Audit.log("blob.migrate", `${pending.length} progress photos`);
  }

  async function migrateDocumentsToBlob() {
    if (typeof BlobStore === "undefined" || !BlobStore.putDataUrl) return;
    const pending = (Store.get().documents || []).filter((d) => d.data && !d.blobId);
    if (!pending.length) return;
    for (const d of pending) {
      try {
        const dataUrl = `data:${d.mime || "application/octet-stream"};base64,${d.data}`;
        const blobId = d.id;
        await BlobStore.putDataUrl(blobId, dataUrl);
      } catch (e) {
        console.warn("Doc blob migrate skip", d.id, e);
      }
    }
    Store.update((s) => {
      (s.documents || []).forEach((d) => {
        if (d.data && !d.blobId && pending.some((x) => x.id === d.id)) {
          d.blobId = d.id;
          delete d.data;
        }
      });
    });
    if (typeof Audit !== "undefined") Audit.log("blob.migrate", `${pending.length} documents`);
  }

  async function init() {
    setBootMsg("Loading your data…");
    try {
      if (isDesktopApp()) await clearServiceWorkers();
      await Store.ready;
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
      await migrateExperiencePaths();
      await migrateProgressPhotosToBlob();
      await migrateDocumentsToBlob();
    } catch (e) {
      console.error("Store.ready failed", e);
      showBootError(e.message || "Storage failed to initialize.");
      return;
    }
    setBootMsg("Starting…");
    try {
      if (typeof Desktop !== "undefined") await Desktop.init();
      if (typeof Sync !== "undefined") await Sync.init();
      bindHashRouter();
      applyTheme();
      paintSidebarNav();
      applyNavCollapsed();
      await autoSnapshot();
      bind();
      startBrowserSync();
      const startView = parseHashView();
      render(startView);
      try {
        const syncCfg = (Store.get().settings && Store.get().settings.sync) || {};
        if (syncCfg.pullOnStart && typeof Sync !== "undefined" && Sync.loggedIn) {
          Sync.pullState().then((r) => { if (r.ok) render(parseHashView()); }).catch(() => {});
        }
        const hs = (Store.get().settings && Store.get().settings.habitSheets) || {};
        if (typeof SheetsSync !== "undefined" && hs.enabled && hs.pullOnStart !== false && (hs.webhookUrl || "").trim()) {
          SheetsSync.syncNow().then((r) => {
            if (r.ok) render(parseHashView());
          }).catch(() => {});
        }
      } catch (_) {}
      applyWidget();
      startStopwatchTick();
      startCountdownTick();
      startReminderScheduler();
      startReviewNudgeScheduler();
      registerSW();
      hideBootScreen();
    } catch (e) {
      console.error("App init failed", e);
      showBootError(e.message || "The app failed to initialize.");
    }
  }
  function patchCalendarWeekIfVisible() {
    if (current !== "calendar") return false;
    if (typeof Views.patchCalendarWeek !== "function") return false;
    if (!Views.patchCalendarWeek()) return false;
    calGridBind();
    return true;
  }

  function applySyncUi(r, opts) {
    if (!r || !r.applied) return;
    const o = opts || {};
    updateLevelBadge();
    const cycle = document.getElementById("cycleLabel");
    if (cycle) cycle.textContent = `Week ${Store.currentWeek()} / ${DATA.cycleWeeks}`;
    const streak = document.getElementById("streakNum");
    if (streak) streak.textContent = Store.streak();

    const content = document.getElementById("content");
    const scroll = content ? content.scrollTop : 0;
    const active = document.activeElement;
    const typing = active && content && content.contains(active)
      && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);

    if (patchCalendarWeekIfVisible()) {
      if (content) content.scrollTop = scroll;
      return;
    }

    if (o.silent && typing) return;
    if (o.silent) return;

    render(current, { preserveScroll: true });
  }

  function startBrowserSync() {
    if (typeof LocalFiles === "undefined" || typeof Store.refreshFromLocalFiles !== "function") return;
    const POLL_MS = 15000;
    let pulling = false;
    async function tryPull(silent) {
      if (pulling || document.visibilityState !== "visible") return;
      const st = LocalFiles.status();
      if (!st.connected) return;
      pulling = true;
      try {
        const r = await Store.refreshFromLocalFiles();
        if (r.applied) applySyncUi(r, { silent: silent !== false });
      } catch (_) {}
      pulling = false;
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") tryPull(true);
    });
    setInterval(() => tryPull(true), POLL_MS);
  }

  return { init, render };
})();

document.addEventListener("DOMContentLoaded", () => { App.init(); });
