/* Life OS — state management with StorageAdapter persistence */
const Store = (() => {
  const KEY = "lifeOS.v1";

  const defaultState = () => ({
    meta: {
      startDate: todayStr(),
      stateUpdatedAt: new Date().toISOString(),
      auditLog: [],
      profile: { name: "", bodyWeightKg: 65, proteinPerKg: 1.8, tabletName: "Tablets", tabletAnchor: null },
      language: "cpp",
      project: null,
    },
    // dailyLog keyed by date -> { checks: {id:true}, proteinG, steps, workoutId, fluteMin, mood }
    dailyLog: {},
    // fitness
    strengthLog: [], // {id,date,exercise,weight,reps,sets}
    strengthPRLog: [], // {id,date,pushups,pullups,plankSec,pullWeightKg,note}
    bodyWeightLog: [], // {id,date,weightKg,note} — single source for body weight trends
    bodyMetrics: [], // legacy — hidden from UI
    progressPhotos: [], // {id,date,weekFriday,mime,size,data,note}
    coolSpots: [], // {id,date,text,blobId,mime,data,createdAt}
    // cse
    dsaLog: [], // {id,date,title,topic,platform,difficulty,solvedAlone,errorNote,patternMissed,whyMissed,trick,reSolveDate,reSolvedAt}
    contestLog: [], // {id,date,name,rank,solved,note}
    practiceLog: [], // unified log {id,date,kind,title,note,meta:{...}}
    neetcodeDone: {}, // slug -> true
    // project
    projectProgress: {}, // {milestoneIndex: true}
    projectLog: [], // {id,date,note}
    activeProjectSession: null, // {startedAt, note, milestoneIdx}
    projectSessions: [], // {id,date,minutes,note,milestoneIdx,projectId}
    projectShip: { readme: false, deployed: false, demo: false },
    // flute
    fluteLog: [], // {id,date,minutes,note}
    fluteSongs: [], // {id,name,status,coverColor,resources[],notes,personalNotes}
    flutePath: [], // path nodes — see ensureFlutePath
    fluteSessions: [], // {id,date,startedAt,endedAt,minutes,nodeId,songId,completed}
    activeFluteSession: null,
    fluteRecordings: [], // {id,date,weekSaturday,blobId,durationSec,songId,note}
    fluteSettings: { metronomeBpm: 72, defaultMinutes: 20, saturdayRecordHour: 19 },
    // dsa practice depth
    dsaPath: [],
    dsaSessions: [],
    activeDsaSession: null,
    activeStudySession: null, // { startedAt, subjectId, label, targetMin }
    // opportunities
    opportunities: [], // {id,title,type,status,deadline,link,note}
    // ideas
    ideas: [], // {id,text,tag,date}
    activeHobbies: ["Fitness", "CSE / DSA", "Flute"],
    // weekly reviews
    reviews: [], // {id,week,date,wins,fails,changes,scores}
    // editable custom tasks (separate from the fixed daily checklist)
    customTasks: [], // {id,text,cat,done,created}
    // daily-checklist customization
    customChecks: [], // {id,label,meta,priority?,color?,since?}
    hiddenChecks: [], // [id]
    checkOverrides: {}, // { [defaultCheckId]: { priority, color } }
    // "things to think about later" board (distinct from idea backlog)
    thinkAbout: [], // {id,text,date}
    // progressive curriculum engine (local, zero-token) — starts empty; optional GATE templates via reseed
    curriculum: seedCurriculum(),
    monthFocus: null, // { month, items:[{id,text,done}] }
    dailySchedule: null, // [{ id, block, items:[{id,text}] }]
    weeklySchedule: null, // [{ id, day, items:[{id,text}] }]
    // ----- v3 additions -----
    goals: [], // {id,title,why,deadline,created,milestones:[{id,text,done}]}
    focusSessions: [], // {id,date,minutes,task,distractions}
    focusConfig: { workMin: 25, breakMin: 5 },
    notes: [], // {id,title,body,date}  (knowledge vault, supports [[links]])
    exams: [], // {id,name,date}
    settings: {
      theme: "light", notifications: false, hiddenWidgets: [], widgetOrder: [],
      locks: {}, sync: {}, backupPath: "",
      colors: { high: "#fca5a5", med: "#fcd34d", low: "#93c5fd" },
      widget: { habits: true, timer: true, countdowns: true },
      reviewNudges: true,
      reminderSound: true,
      reminderRepeat: true,
      priorityIcons: { high: "\u26A1", med: "\u25C6", low: "\u2193" },
      obsidian: {
        vault: "",
        workflows: {
          today: "", reviews: "", finance: "", fitness: "", cse: "", flute: "",
          project: "", academics: "", journal: "", goals: "",
        },
      },
      localFiles: { folderLabel: "", folderPath: "", lastMonthlyBackup: "" },
      ollamaUrl: "http://127.0.0.1:11434",
      ollamaModel: "llama3.2",
      experience: {
        motion: true, sound: true, ambient: false, webgl: false,
        reducedMotion: false, haptics: true, sectionOverrides: {},
      },
      habitSheets: { enabled: false, webhookUrl: "", secret: "", sheetUrl: "", autoSync: true, twoWay: true, pullOnStart: true, lastSync: null, lastPull: null, lastError: null },
    },
    pages: [], // {id,title,template,created,data}
    streakFreezes: 3, // recover missed days
    // ----- v4 additions -----
    reminders: [], // {id,text,kind:'once'|'daily'|'weekly'|'monthly',date,weekday,dom,time,note,created}
    countRules: null, // {id,label,count,period:'daily'|'weekly',weekday?,view?,builtin?} — targets with counts
    timeBlocks: [], // {id,date,start,end,label,taskId,color}  one-off, specific date
    weeklyBlocks: [], // {id,weekday,start,end,label,color}  recurring weekly template
    events: [], // {id,title,date,start,end,note}  calendar events
    timeLogs: [], // {id,label,category,seconds,date}  finished time-tracking sessions
    activeTimer: null, // {label,category,startedAt}  running stopwatch (persists across reload)
    trackers: [], // {id,name,icon,type:'number'|'habit'|'note',unit,goal,entries:{date:val}}
    resources: [], // {id,title,type:'link'|'image'|'video'|'note',url,note,linkType,linkId,date}
    // ----- finance module -----
    finance: {
      currency: "₹",
      accounts: [], // {id,name,type,opening,archived}
      txns: [], // {id,date,type:'expense'|'income'|'transfer',amount,accountId,toAccountId,category,note,bomId}
      budgets: [], // {id,category,limit}  monthly limit per category
      boms: [], // {id,name,budget,items:[{id,name,qty,unitCost,bought}]}  bill of materials per project
      ious: [], // {id,person,amount,kind:'lent'|'borrowed',note,date,settled}
      subscriptions: [], // {id,name,amount,cycle:'monthly'|'yearly',nextDue,accountId,note}
    },
    // ----- academics (college) -----
    academics: {
      semester: "", // free text e.g. "Sem 4"
      subjects: [], // {id,name,code,credits,instructor,units:[{id,title,done}],attended,total,marks:[{id,label,score,max}]}
      classes: [], // {id,subjectId,weekday,start,end,room}  weekly recurring class timetable
      assignments: [], // {id,subjectId,title,due,done,note}
    },
    // ----- coding profiles (Codeforces + LeetCode) -----
    coding: {
      cfHandle: "", // your Codeforces handle
      lcUser: "", // your LeetCode username
      lcApi: "https://alfa-leetcode-api.onrender.com", // community LeetCode proxy (configurable)
      friends: [], // {id,name,cf,lc}
      stats: {}, // "cf:<handle>" -> {rating,rank,maxRating,solved,ts}; "lc:<user>" -> {solved,easy,medium,hard,ts}
      lastSync: 0,
    },
    codingLanguages: [], // { id, name, note }
    dsaWeekPlan: [], // { id, day, topic }
    planEntries: [], // { id, date, label, track, topic, languageId, projectId, subjectId, start, end, notes }
    customProjects: [], // { id, name, note, status, obsidianPath, repoUrl, details, milestones[], tasks[] }
    skillSessions: [], // { id, date, track, label, minutes, languageId, projectId, subjectId }
    // ----- capture: universal inbox + follow-ups (waiting-for) -----
    inbox: [], // {id,text,date}  raw quick-captures to triage
    followUps: [], // {id,text,who,due,done,created}  things you're waiting on from others
    // ----- look-ahead milestones (with prep checklist + reminder lead) -----
    milestones: [], // {id,title,date,note,lead,checklist:[{id,text,done}],linkType,linkId}
    // ----- nutrition (vegetarian-aware) -----
    nutrition: {
      calorieTarget: 2200,
      carbsTarget: 0,
      fatTarget: 0,
      waterTargetMl: 3000,
      meals: [], // {id,date,slot,name,protein,kcal,carbs,fat,planKey?,note}
      water: {}, // date -> ml
      notes: {}, // date -> free text (how you felt, digestion, energy)
    },
    mealPlan: { weekStart: "", days: {} },
    documents: [],
    // ----- user-defined custom sections (build-your-own modules) -----
    customSections: [], // {id,name,icon,layout:'list'|'log'|'table',fields:[{key,label,type}],items:[]}
    // ----- idea canvas (flowchart / mind-map) -----
    ideaCanvas: { nodes: [], edges: [], view: { x: 40, y: 40, scale: 1 } }, // nodes {id,x,y,w,h,text,color}; edges {id,from,to,fromPort,toPort}
    // ----- fitness routines (editable splits) -----
    fitnessRoutines: [], // {id,name,days:[0-6],exercises:[{id,name,sets,reps,note}]}
    fitnessSessions: [], // {id,routineId,date,startedAt?,durationMin?,exercises:[{id,name,kind,sets:[{reps,weightKg,durationSec,done}],done,skipped}]}
    activeFitnessSession: null, // live session — same exercise shape as fitnessSessions
    calisthenicsProgress: {}, // { exerciseId: levelIndex } — current progression step per skill
    // ----- today dashboard layout -----
    todayLayout: null, // {editor:bool, blocks:[{id,key,label,visible,order}]}
    // ----- people CRM -----
    people: [], // {id,name,email,lastContact,birthday,note,giftIdeas}
    // ----- job / internship pipeline -----
    jobPipeline: [], // {id,company,role,stage,date,note,link}
    // ----- identity, vision & wheel of life -----
    self: {
      vision: "", // who you want to become
      antiVision: "", // who you refuse to become
      identities: [], // {id,text,status:'aspirational'|'developing'|'integrated'}
      wheel: {}, // domainKey -> score 0..10
    },
  });

  /* deep-clone the seed tracks and stamp ids + start + done flags */
  function seedCurriculum() {
    return { tracks: [] };
  }

  function loadSeedCurriculumTracks() {
    const seed = JSON.parse(JSON.stringify(DATA.seedCurriculum));
    const start = monthOf();
    seed.tracks.forEach((t) => {
      t.id = t.id || uid();
      t.startMonth = start;
      if (!t.weeklyHours) t.weeklyHours = 6;
      t.topics.forEach((tp) => {
        tp.id = uid(); tp.done = false;
        (tp.subtopics || []).forEach((st) => { st.id = uid(); if (st.done === undefined) st.done = false; });
      });
    });
    return seed;
  }

  let state = defaultState();
  let coldArchive = { dsaArchive: [], fluteArchive: [], focusArchive: [], dsaSessionsArchive: [] };

  const LOG_LIMITS = { dsaLog: 400, fluteLog: 250, focusSessions: 300, dsaSessions: 120, fluteSessions: 120 };

  function stripInlineBlobs(obj) {
    (obj.progressPhotos || []).forEach((p) => { if (p.blobId) delete p.data; });
    (obj.coolSpots || []).forEach((p) => { if (p.blobId) delete p.data; });
    (obj.documents || []).forEach((d) => { if (d.blobId) delete d.data; });
    (obj.fluteRecordings || []).forEach((r) => { if (r.blobId) delete r.data; });
    return obj;
  }

  function archiveOverflowLogs() {
    Object.keys(LOG_LIMITS).forEach((key) => {
      const max = LOG_LIMITS[key];
      const arr = state[key];
      if (!Array.isArray(arr) || arr.length <= max) return;
      const overflow = arr.length - max;
      const slice = arr.splice(0, overflow);
      const archKey = key === "dsaLog" ? "dsaArchive"
        : key === "fluteLog" ? "fluteArchive"
        : key === "focusSessions" ? "focusArchive"
        : key === "dsaSessions" ? "dsaSessionsArchive"
        : "fluteSessionsArchive";
      coldArchive[archKey] = (coldArchive[archKey] || []).concat(slice);
    });
  }

  function hotSnapshot() {
    archiveOverflowLogs();
    const hot = JSON.parse(JSON.stringify(state));
    const canvas = hot.ideaCanvas ? JSON.parse(JSON.stringify(hot.ideaCanvas)) : canvasObj();
    const dailyLog = hot.dailyLog ? JSON.parse(JSON.stringify(hot.dailyLog)) : {};
    delete hot.ideaCanvas;
    delete hot.dailyLog;
    stripInlineBlobs(hot);
    return { hot, canvas, dailyLog };
  }

  async function loadSidecars() {
    if (typeof Storage === "undefined") return;
    try {
      const canvasRaw = Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()
        ? await Storage.loadKey(Storage.KEY_CANVAS)
        : Storage.loadKeySync(Storage.KEY_CANVAS);
      if (canvasRaw) {
        const c = JSON.parse(canvasRaw);
        if (c && typeof c === "object") state.ideaCanvas = c;
      } else if (state.ideaCanvas && (state.ideaCanvas.nodes || []).length) {
        await persistSidecars();
      }
      const dailyRaw = Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()
        ? await Storage.loadKey(Storage.KEY_DAILY)
        : Storage.loadKeySync(Storage.KEY_DAILY);
      if (dailyRaw) {
        const dl = JSON.parse(dailyRaw);
        if (dl && typeof dl === "object" && !Array.isArray(dl)) state.dailyLog = dl;
      } else if (state.dailyLog && Object.keys(state.dailyLog).length) {
        await persistSidecars();
      }
      const coldRaw = Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()
        ? await Storage.loadKey(Storage.KEY_COLD)
        : Storage.loadKeySync(Storage.KEY_COLD);
      if (coldRaw) {
        coldArchive = Object.assign({ dsaArchive: [], fluteArchive: [], focusArchive: [], dsaSessionsArchive: [] }, JSON.parse(coldRaw));
      }
    } catch (e) {
      console.warn("Sidecar load failed", e);
    }
  }

  async function persistSidecars(canvas, dailyLog) {
    if (typeof Storage === "undefined") return;
    const canvasJson = JSON.stringify(canvas || canvasObj());
    const dailyJson = JSON.stringify(dailyLog || state.dailyLog || {});
    const coldJson = JSON.stringify(coldArchive);
    if (Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()) {
      await Storage.saveKey(Storage.KEY_CANVAS, canvasJson);
      await Storage.saveKey(Storage.KEY_DAILY, dailyJson);
      await Storage.saveKey(Storage.KEY_COLD, coldJson);
    } else {
      Storage.saveKeySync(Storage.KEY_CANVAS, canvasJson);
      Storage.saveKeySync(Storage.KEY_DAILY, dailyJson);
      Storage.saveKeySync(Storage.KEY_COLD, coldJson);
    }
  }

  function normalizeLoadedState() {
    if (state.meta && state.meta.project === "lifeos") {
      const has = (state.customProjects || []).some((p) => p.id === "lifeos");
      if (!has) state.meta.project = (state.customProjects && state.customProjects[0]) ? state.customProjects[0].id : null;
    }
    (state.projectSessions || []).forEach((s) => {
      if (!s.projectId && state.meta && state.meta.project) s.projectId = state.meta.project;
    });
    ensureCustomProjects();
    ensureFitnessData();
    return state;
  }

  function mergeLoaded(loaded) {
    if (loaded && typeof loaded === "object" && !Array.isArray(loaded)) {
      if (loaded.format === "l-os-v2" && loaded.hot) {
        state = Object.assign(defaultState(), loaded.hot);
        if (loaded.canvas) state.ideaCanvas = loaded.canvas;
        if (loaded.dailyLog) state.dailyLog = loaded.dailyLog;
        if (loaded.cold) coldArchive = Object.assign(coldArchive, loaded.cold);
      } else {
        state = Object.assign(defaultState(), loaded);
      }
    } else {
      state = defaultState();
    }
    return normalizeLoadedState();
  }

  async function refreshFromLocalFiles(opts) {
    const force = !!(opts && opts.force);
    if (typeof LocalFiles === "undefined") return { applied: false, reason: "unavailable" };
    try {
      await LocalFiles.init();
      const filePayload = await LocalFiles.loadLivePayload();
      if (!filePayload || filePayload.format !== "l-os-v2") {
        return { applied: false, reason: "no file" };
      }
      const fileTs = Date.parse(filePayload.exportedAt || 0)
        || Date.parse((filePayload.hot && filePayload.hot.meta && filePayload.hot.meta.stateUpdatedAt) || 0)
        || 0;
      const localTs = Date.parse(state.meta && state.meta.stateUpdatedAt || 0) || 0;
      if (!force && fileTs <= localTs) {
        return { applied: false, reason: "up to date", fileTs, localTs };
      }
      mergeLoaded(filePayload);
      const { hot, canvas, dailyLog } = hotSnapshot();
      if (typeof Storage !== "undefined") {
        await persistSidecars(canvas, dailyLog);
        if (Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()) await Storage.saveState(hot);
        else Storage.saveStateSync(hot);
      }
      if (typeof LocalFiles.markApplied === "function") LocalFiles.markApplied(filePayload);
      return { applied: true, fileTs, forced: force };
    } catch (e) {
      console.warn("Local file refresh failed", e);
      return { applied: false, reason: e.message || String(e) };
    }
  }

  async function hydrateFromLocalFiles() {
    await refreshFromLocalFiles();
    return state;
  }

  const ready = (typeof Storage !== "undefined")
    ? Storage.init().then(mergeLoaded).then(() => loadSidecars()).then(() => hydrateFromLocalFiles()).catch((e) => {
        console.warn("Storage init failed, using defaults", e);
        return state;
      })
    : Promise.resolve(state);

  let saveWarned = false;
  function save() {
    const { hot, canvas, dailyLog } = hotSnapshot();
    const persist = () => {
      if (typeof Storage === "undefined") return Promise.resolve();
      const sidecars = persistSidecars(canvas, dailyLog);
      if (Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()) {
        return sidecars.then(() => Storage.saveState(hot));
      }
      try {
        Storage.saveKeySync(Storage.KEY_CANVAS, JSON.stringify(canvas));
        Storage.saveKeySync(Storage.KEY_DAILY, JSON.stringify(dailyLog));
        Storage.saveKeySync(Storage.KEY_COLD, JSON.stringify(coldArchive));
        Storage.saveStateSync(hot);
        saveWarned = false;
        return Promise.resolve();
      } catch (e) {
        return Promise.reject(e);
      }
    };
    persist().then(() => {
      const payload = exportPayload();
      if (typeof LocalFiles !== "undefined") LocalFiles.schedulePersist(payload);
      if (typeof Desktop !== "undefined") {
        Desktop.scheduleBackup(payload);
        if (typeof syncReminderSnapshotToDesktop === "function") syncReminderSnapshotToDesktop();
      }
      if (typeof Sync !== "undefined") Sync.schedulePush();
      if (typeof SheetsSync !== "undefined") SheetsSync.scheduleSync();
    }).catch((e) => {
      try { Storage.saveSnapshotsSync([]); } catch (_) {}
      persist().catch((e2) => {
        console.error("Save failed (storage full?)", e2);
        if (!saveWarned && typeof C !== "undefined" && C.toast) {
          C.toast("Storage full — export a backup. New changes may not be saved.");
          saveWarned = true;
        }
      });
    });
  }

  function get() { return state; }

  function update(fn) {
    fn(state);
    state.meta = state.meta || {};
    state.meta.stateUpdatedAt = new Date().toISOString();
    save();
  }

  function reset() {
    state = defaultState();
    save();
  }

  function replace(newState) {
    state = Object.assign(defaultState(), newState);
    save();
  }

  function replaceValidated(newState) {
    let payload = newState;
    if (newState && newState.format === "l-os-v2" && newState.hot) payload = newState.hot;
    const v = typeof validateImport === "function" ? validateImport(payload) : { ok: true };
    if (!v.ok) throw new Error(v.error || "Invalid backup");
    replace(payload);
    if (newState && newState.format === "l-os-v2") {
      if (newState.canvas) state.ideaCanvas = newState.canvas;
      if (newState.dailyLog) state.dailyLog = newState.dailyLog;
      if (newState.cold) coldArchive = Object.assign(coldArchive, newState.cold);
      save();
    }
  }

  function exportPayload() {
    const { hot, canvas, dailyLog } = hotSnapshot();
    return {
      format: "l-os-v2",
      exportedAt: new Date().toISOString(),
      hot,
      canvas,
      cold: coldArchive,
      dailyLog,
    };
  }

  function storageStats() {
    const { hot, canvas, dailyLog } = hotSnapshot();
    const hotKb = Math.round(JSON.stringify(hot).length / 1024);
    const canvasKb = Math.round(JSON.stringify(canvas || {}).length / 1024);
    const dailyKb = Math.round(JSON.stringify(dailyLog || {}).length / 1024);
    const coldKb = Math.round(JSON.stringify(coldArchive || {}).length / 1024);
    const memKb = Math.round(JSON.stringify(state).length / 1024);
    return { hotKb, canvasKb, dailyKb, coldKb, memKb };
  }

  function snapshotCount() {
    if (typeof Storage === "undefined") return 0;
    return Storage.loadSnapshotsSync().length;
  }

  async function loadSnapshotsAsync() {
    if (typeof Storage === "undefined") return [];
    return Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()
      ? Storage.loadSnapshots()
      : Storage.loadSnapshotsSync();
  }

  async function saveSnapshotsAsync(snaps) {
    if (typeof Storage === "undefined") return;
    if (Storage.isUsingIndexedDB && Storage.isUsingIndexedDB()) {
      await Storage.saveSnapshots(snaps);
    } else {
      Storage.saveSnapshotsSync(snaps);
    }
  }

  /* ----- day log helpers ----- */
  function dayLog(date = todayStr()) {
    if (!state.dailyLog[date]) {
      state.dailyLog[date] = { checks: {}, proteinG: 0, steps: 0, workoutId: null, fluteMin: 0,
        mood: 0, sleepHours: 0, calories: 0, tabletTaken: false, focusKey: null,
        calisthenics: [false, false, false], calisthenicsWarmup: {}, ruleCounts: {}, top3: ["", "", ""] };
    }
    if (!state.dailyLog[date].top3) state.dailyLog[date].top3 = ["", "", ""];
    return state.dailyLog[date];
  }

  /* ----- derived stats ----- */
  function currentWeek() {
    const start = new Date(state.meta.startDate);
    const now = new Date(todayStr());
    const diffDays = Math.floor((now - start) / 86400000);
    return Math.min(DATA.cycleWeeks, Math.max(1, Math.floor(diffDays / 7) + 1));
  }

  function streak() {
    // consecutive days with >= 5 checks; up to `streakFreezes` missed days are
    // forgiven (streak-recovery) so a single off-day doesn't reset everything.
    let count = 0, usedFreezes = 0;
    const maxFreezes = state.streakFreezes || 0;
    let d = new Date(todayStr());
    for (let i = 0; i < 400; i++) {
      const log = state.dailyLog[dateStr(d)];
      const done = log ? Object.values(log.checks || {}).filter(Boolean).length : 0;
      if (done >= 5) count++;
      else if (i === 0) { /* today may be incomplete */ }
      else if (usedFreezes < maxFreezes) usedFreezes++;
      else break;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }

  function metricCount(key) {
    switch (key) {
      case "workouts":
        return Object.values(state.dailyLog).filter((l) => l.workoutId).length;
      case "dsa":
        return state.dsaLog.length;
      case "contests":
        return state.contestLog.length;
      case "fluteSongs":
        return state.fluteSongs.filter((s) => s.status === "recorded" || s.status === "playable").length;
      default:
        return 0;
    }
  }

  function proteinTarget() {
    const m = state.meta.profile;
    return Math.round(m.bodyWeightKg * m.proteinPerKg);
  }

  function proteinLogged(date = todayStr()) {
    const meals = proteinToday(date);
    const manual = (state.dailyLog[date] && state.dailyLog[date].proteinG) || 0;
    return Math.max(meals, manual);
  }

  function applyPreset(name) {
    const patch = (typeof PRESETS !== "undefined" && PRESETS[name]) ? PRESETS[name] : null;
    if (!patch) return false;
    update((s) => {
      if (patch.meta) s.meta = Object.assign({}, s.meta, patch.meta);
      if (patch.settings) s.settings = Object.assign({}, s.settings, patch.settings);
      if (patch.finance) s.finance = Object.assign({}, s.finance, patch.finance);
      if (patch.nutrition) s.nutrition = Object.assign({}, s.nutrition, patch.nutrition);
      if (patch.activeHobbies) s.activeHobbies = patch.activeHobbies.slice();
      if (patch.reminders) {
        s.reminders = s.reminders || [];
        patch.reminders.forEach((r) => {
          if (!s.reminders.some((x) => x.text === r.text && x.time === r.time)) {
            s.reminders.push(Object.assign({ id: uid(), created: todayStr() }, r));
          }
        });
      }
      if (patch.weeklyBlocks) {
        s.weeklyBlocks = s.weeklyBlocks || [];
        patch.weeklyBlocks.forEach((b) => {
          if (!s.weeklyBlocks.some((x) => x.label === b.label && +x.weekday === +b.weekday && x.start === b.start)) {
            s.weeklyBlocks.push(Object.assign({ id: uid() }, b));
          }
        });
      }
      if (patch.goals) {
        s.goals = s.goals || [];
        patch.goals.forEach((g) => {
          if (!s.goals.some((x) => x.title === g.title)) {
            s.goals.push(Object.assign({ id: uid(), created: todayStr(), milestones: [] }, g));
          }
        });
      }
      if (patch.meta && patch.meta.presetApplied) {
        s.meta.presetApplied = patch.meta.presetApplied;
      }
    });
    return true;
  }

  /* ----- editable daily checklist (defaults + custom - hidden) ----- */
  function checklist() {
    const all = DATA.dailyChecklist.concat(state.customChecks || []);
    const hidden = new Set(state.hiddenChecks || []);
    return all.filter((c) => !hidden.has(c.id));
  }

  function checkMeta(id) {
    const item = DATA.dailyChecklist.find((c) => c.id === id)
      || (state.customChecks || []).find((c) => c.id === id)
      || {};
    const ov = (state.checkOverrides || {})[id] || {};
    return {
      priority: ov.priority != null ? ov.priority : (item.priority != null ? item.priority : PRIORITY.MED),
      color: safeCssColor(ov.color || item.color) || "",
      since: item.since || null,
      label: item.label || id,
    };
  }

  function habitStreak(id) {
    let streak = 0;
    let d = new Date(todayStr() + "T12:00:00");
    for (let i = 0; i < 400; i++) {
      const ds = dateStr(d);
      const log = state.dailyLog[ds];
      const done = log && log.checks && log.checks[id];
      if (done) streak++;
      else if (i > 0) break;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  function habitTotalDays(id) {
    let n = 0;
    Object.keys(state.dailyLog || {}).forEach((ds) => {
      const log = state.dailyLog[ds];
      if (log && log.checks && log.checks[id]) n++;
    });
    return n;
  }

  function documentsTotalSize() {
    return (state.documents || []).reduce((a, d) => a + (d.size || 0), 0);
  }

  function mealPlanSlot(date, slot) {
    const day = mealPlanDay(date);
    let v = day[slot];
    if (typeof v === "string") {
      day[slot] = { text: v, protein: 0, kcal: 0, carbs: 0, fat: 0, eaten: false, mealId: null };
      return day[slot];
    }
    if (!v || typeof v !== "object") {
      day[slot] = { text: "", protein: 0, kcal: 0, carbs: 0, fat: 0, eaten: false, mealId: null };
      return day[slot];
    }
    v.text = v.text != null ? v.text : "";
    v.protein = +v.protein || 0;
    v.kcal = +v.kcal || 0;
    v.carbs = +v.carbs || 0;
    v.fat = +v.fat || 0;
    v.eaten = !!v.eaten;
    v.mealId = v.mealId || null;
    return v;
  }

  function mealPlanDay(date) {
    state.mealPlan = state.mealPlan || { weekStart: "", days: {} };
    if (!state.mealPlan.days[date]) {
      state.mealPlan.days[date] = {
        breakfast: { text: "", protein: 0, kcal: 0, carbs: 0, fat: 0, eaten: false, mealId: null },
        lunch: { text: "", protein: 0, kcal: 0, carbs: 0, fat: 0, eaten: false, mealId: null },
        dinner: { text: "", protein: 0, kcal: 0, carbs: 0, fat: 0, eaten: false, mealId: null },
        snacks: { text: "", protein: 0, kcal: 0, carbs: 0, fat: 0, eaten: false, mealId: null },
        grocery: "",
      };
    }
    const day = state.mealPlan.days[date];
    ["breakfast", "lunch", "dinner", "snacks"].forEach((slot) => mealPlanSlot(date, slot));
    if (typeof day.grocery !== "string") day.grocery = "";
    return day;
  }

  /* ----- curriculum helpers (time-based schedule) ----- */
  function topicHours(tp) {
    if (tp.subtopics && tp.subtopics.length) return tp.subtopics.reduce((a, s) => a + (+s.hours || 0), 0);
    return tp.hours || 0;
  }
  function topicDone(tp) {
    if (tp.done) return true;
    if (tp.subtopics && tp.subtopics.length) return tp.subtopics.every((s) => s.done);
    return false;
  }

  /* Returns per-topic rows with hours + a cumulative time-based schedule.
     Topic durations come from summed subtopic hours; the start date advances by
     each topic's hours / track.weeklyHours. */
  function trackStatus(track) {
    const weekly = +track.weeklyHours || 6;
    const startMonth = track.startMonth || monthOf();
    const startDate = new Date(startMonth + "-01T00:00:00");
    let cumHours = 0;
    let currentAssigned = false;
    return track.topics.map((tp, i) => {
      const hours = topicHours(tp);
      const startWeek = weekly > 0 ? cumHours / weekly : 0;
      cumHours += hours;
      const endWeek = weekly > 0 ? cumHours / weekly : 0;
      const sDate = new Date(startDate); sDate.setDate(sDate.getDate() + Math.round(startWeek * 7));
      const eDate = new Date(startDate); eDate.setDate(eDate.getDate() + Math.round(endWeek * 7));
      const done = topicDone(tp);
      let status;
      if (done) status = "done";
      else if (!currentAssigned) { status = "current"; currentAssigned = true; }
      else status = "upcoming";
      return {
        topic: tp, index: i, hours, status,
        startWeek: Math.round(startWeek * 10) / 10, endWeek: Math.round(endWeek * 10) / 10,
        startDate: dateStr(sDate), endDate: dateStr(eDate),
      };
    });
  }

  function trackTotalHours(track) {
    return track.topics.reduce((a, tp) => a + topicHours(tp), 0);
  }

  function currentAssignments() {
    return (state.curriculum.tracks || []).map((t) => {
      const rows = trackStatus(t);
      const cur = rows.find((r) => r.status === "current");
      const doneCount = rows.filter((r) => r.status === "done").length;
      return { track: t, current: cur, doneCount, total: rows.length, totalHours: trackTotalHours(t) };
    });
  }

  /* ----- XP & leveling ----- */
  function xp() {
    let x = 0;
    // daily checks: 5 XP each
    Object.values(state.dailyLog).forEach((l) => { x += Object.values(l.checks || {}).filter(Boolean).length * 5; });
    x += (state.customTasks || []).filter((t) => t.done).length * 10;     // tasks
    x += state.dsaLog.length * 15;                                        // problems
    x += Object.values(state.dailyLog).filter((l) => l.workoutId).length * 20; // workouts
    x += state.fluteLog.length * 8;                                       // flute sessions
    x += (state.focusSessions || []).reduce((a, f) => a + Math.round((f.minutes || 0) / 5), 0); // focus
    x += state.contestLog.length * 30;                                    // contests
    // completed curriculum subtopics
    (state.curriculum.tracks || []).forEach((t) => t.topics.forEach((tp) =>
      (tp.subtopics || []).forEach((s) => { if (s.done) x += 12; })));
    // goal milestones
    (state.goals || []).forEach((g) => x += (g.milestones || []).filter((m) => m.done).length * 25);
    return x;
  }
  /* level curve: level N needs 100*N*(N-1)/2 ... use simple sqrt curve */
  function level() {
    const x = xp();
    return Math.floor(0.1 * Math.sqrt(x)) + 1;
  }
  function levelProgress() {
    const x = xp();
    const lvl = Math.floor(0.1 * Math.sqrt(x)) + 1;
    const curBase = Math.pow((lvl - 1) / 0.1, 2);
    const nextBase = Math.pow(lvl / 0.1, 2);
    return { level: lvl, xp: x, into: Math.round(x - curBase), need: Math.round(nextBase - curBase), pct: clamp(((x - curBase) / (nextBase - curBase)) * 100, 0, 100) };
  }

  /* ----- global search across user data ----- */
  function search(q) {
    q = (q || "").trim().toLowerCase();
    if (!q) return [];
    const res = [];
    const add = (type, text, view) => { if (text && text.toLowerCase().includes(q)) res.push({ type, text, view }); };
    (state.customTasks || []).forEach((t) => add("Task", t.text, "today"));
    state.ideas.forEach((i) => add("Idea", i.text, "ideas"));
    (state.thinkAbout || []).forEach((i) => add("Think", i.text, "ideas"));
    (state.notes || []).forEach((n) => { add("Note", n.title, "vault"); add("Note", n.body, "vault"); });
    (state.goals || []).forEach((g) => add("Goal", g.title, "goals"));
    state.dsaLog.forEach((d) => add("DSA", d.title + " " + (d.errorNote || ""), "cse"));
    (state.curriculum.tracks || []).forEach((t) => t.topics.forEach((tp) => {
      add("Topic", tp.title, "curriculum");
      (tp.subtopics || []).forEach((s) => add("Subtopic", s.title, "curriculum"));
    }));
    (state.reminders || []).forEach((r) => add("Reminder", r.text, "reminders"));
    (state.trackers || []).forEach((t) => add("Tracker", t.name, "trackers"));
    (state.resources || []).forEach((r) => { add("Resource", r.title, "resources"); add("Resource", r.note, "resources"); });
    if (state.finance) {
      state.finance.accounts.forEach((a) => add("Account", a.name, "finance"));
      state.finance.txns.forEach((t) => add("Txn", `${t.category || ""} ${t.note || ""}`.trim(), "finance"));
      state.finance.boms.forEach((b) => add("BOM", b.name, "finance"));
    }
    if (state.academics) {
      (state.academics.subjects || []).forEach((sub) => {
        add("Subject", sub.name, "academics");
        (sub.units || []).forEach((u) => add("Syllabus", u.title, "academics"));
      });
      (state.academics.assignments || []).forEach((a) => add("Assignment", a.title, "academics"));
    }
    Object.entries(state.dailyLog).forEach(([d, l]) => { if (l.journal) add("Journal " + d, l.journal, "journal"); });
    (state.inbox || []).forEach((i) => add("Inbox", i.text, "inbox"));
    (state.followUps || []).forEach((f) => add("Follow-up", f.text + " " + (f.who || ""), "inbox"));
    (state.milestones || []).forEach((m) => add("Milestone", m.title, "horizon"));
    if (state.nutrition) (state.nutrition.meals || []).forEach((m) => add("Meal", m.name, "nutrition"));
    (state.flutePath || []).forEach((n) => { add("Flute", n.title, "flute"); add("Flute", n.personalNotes, "flute"); });
    (state.fluteSongs || []).forEach((s) => add("Song", s.name, "flute"));
    (state.projectLog || []).forEach((p) => add("Project", p.note, "project"));
    (state.dsaPath || []).forEach((n) => { add("DSA topic", n.title, "cse"); add("DSA", n.personalNotes, "cse"); });
    (state.customSections || []).forEach((sec) => {
      add("Section", sec.name, "section:" + sec.id);
      (sec.items || []).forEach((it) => add(sec.name, Object.values(it.values || {}).join(" "), "section:" + sec.id));
    });
    // dedupe by text+type
    const seen = new Set();
    return res.filter((r) => { const k = r.type + "|" + r.text; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
  }

  /* ----- reminders (recurring) ----- */
  function remindersDueOn(date = todayStr()) {
    const d = new Date(date + "T00:00:00");
    const wd = d.getDay(), dom = d.getDate();
    return (state.reminders || []).filter((r) =>
      r.kind === "daily" ||
      (r.kind === "weekly" && +r.weekday === wd) ||
      (r.kind === "monthly" && +r.dom === dom) ||
      (r.kind === "once" && r.date === date)
    ).sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
  }
  function reminderDone(id, date = todayStr()) {
    const l = state.dailyLog[date];
    return !!(l && l.remindersDone && l.remindersDone[id]);
  }

  /* ----- time blocks for a given date (one-off + recurring weekly) ----- */
  function blocksOn(date) {
    const wd = new Date(date + "T00:00:00").getDay();
    const oneOff = (state.timeBlocks || []).filter((b) => b.date === date);
    const recurring = (state.weeklyBlocks || []).filter((b) => +b.weekday === wd)
      .map((b) => ({ ...b, recurring: true, date }));
    return [...oneOff, ...recurring].sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  }

  /* ----- time tracking ----- */
  function timerElapsed() {
    if (!state.activeTimer) return 0;
    return Math.max(0, Math.floor((Date.now() - state.activeTimer.startedAt) / 1000));
  }
  function timeTotals(sinceDays) {
    const cutoff = sinceDays ? dateStr(new Date(Date.now() - sinceDays * 86400000)) : null;
    const by = {};
    (state.timeLogs || []).forEach((l) => {
      if (cutoff && l.date < cutoff) return;
      by[l.category || "uncategorized"] = (by[l.category || "uncategorized"] || 0) + (l.seconds || 0);
    });
    return by;
  }

  /* ----- custom trackers ----- */
  function trackerStreak(t) {
    if (t.type !== "habit") return 0;
    let count = 0; let d = new Date(todayStr());
    for (let i = 0; i < 400; i++) {
      const v = t.entries[dateStr(d)];
      if (v) count++; else if (i === 0) { /* today optional */ } else break;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }

  /* ----- finance ----- */
  function fin() {
    if (!state.finance) state.finance = { currency: "₹", accounts: [], txns: [], budgets: [], boms: [], ious: [], subscriptions: [] };
    const f = state.finance;
    f.accounts = f.accounts || []; f.txns = f.txns || []; f.budgets = f.budgets || []; f.boms = f.boms || []; f.ious = f.ious || []; f.subscriptions = f.subscriptions || [];
    return f;
  }
  function iouTotals() {
    const open = fin().ious.filter((i) => !i.settled);
    const theyOwe = open.filter((i) => i.kind === "lent").reduce((s, i) => s + (+i.amount || 0), 0);
    const iOwe = open.filter((i) => i.kind === "borrowed").reduce((s, i) => s + (+i.amount || 0), 0);
    return { theyOwe, iOwe, count: open.length };
  }
  function accountBalance(id) {
    const f = fin();
    const acc = f.accounts.find((a) => a.id === id);
    let bal = acc ? (+acc.opening || 0) : 0;
    f.txns.forEach((t) => {
      const amt = +t.amount || 0;
      if (t.type === "income" && t.accountId === id) bal += amt;
      else if (t.type === "expense" && t.accountId === id) bal -= amt;
      else if (t.type === "transfer") { if (t.accountId === id) bal -= amt; if (t.toAccountId === id) bal += amt; }
    });
    return bal;
  }
  function netWorth() { return fin().accounts.filter((a) => !a.archived).reduce((s, a) => s + accountBalance(a.id), 0); }
  function txnsInMonth(ym) { return fin().txns.filter((t) => (t.date || "").slice(0, 7) === ym); }
  function monthSpend(ym) { return txnsInMonth(ym).filter((t) => t.type === "expense").reduce((s, t) => s + (+t.amount || 0), 0); }
  function monthIncome(ym) { return txnsInMonth(ym).filter((t) => t.type === "income").reduce((s, t) => s + (+t.amount || 0), 0); }
  function spendByCategory(ym) {
    const by = {};
    txnsInMonth(ym).filter((t) => t.type === "expense").forEach((t) => { const c = t.category || "Other"; by[c] = (by[c] || 0) + (+t.amount || 0); });
    return by;
  }
  function budgetStatus(ym) {
    const m = ym || monthOf();
    const sc = spendByCategory(m);
    return fin().budgets.map((b) => {
      const spent = sc[b.category] || 0;
      return { ...b, spent, pct: b.limit ? clamp(spent / b.limit * 100, 0, 100) : 0, over: !!(b.limit && spent > b.limit) };
    });
  }
  function bomTotal(b) { return (b.items || []).reduce((s, i) => s + (+i.qty || 0) * (+i.unitCost || 0), 0); }
  function bomSpent(b) { return (b.items || []).filter((i) => i.bought).reduce((s, i) => s + (+i.qty || 0) * (+i.unitCost || 0), 0); }
  function financeMonths() {
    const set = new Set(fin().txns.map((t) => (t.date || "").slice(0, 7)).filter(Boolean));
    return [...set].sort();
  }

  function reseedCurriculum() {
    state.curriculum = loadSeedCurriculumTracks();
    save();
  }

  /* ----- academics (college) ----- */
  function acad() {
    if (!state.academics) state.academics = { semester: "", subjects: [], classes: [], assignments: [] };
    const a = state.academics;
    a.subjects = a.subjects || []; a.classes = a.classes || []; a.assignments = a.assignments || [];
    return a;
  }
  function subjectById(id) { return acad().subjects.find((x) => x.id === id) || null; }
  function subjectName(id) { const s = subjectById(id); return s ? s.name : "—"; }
  function syllabusPct(sub) { const u = (sub && sub.units) || []; return u.length ? (u.filter((x) => x.done).length / u.length) * 100 : 0; }
  function attendancePct(sub) { return sub && sub.total ? (sub.attended / sub.total) * 100 : 0; }
  function classesByDay() {
    const by = {};
    (acad().classes || []).forEach((c) => { (by[+c.weekday] = by[+c.weekday] || []).push(c); });
    Object.values(by).forEach((arr) => arr.sort((a, b) => (a.start || "").localeCompare(b.start || "")));
    return by;
  }

  /* ----- coding profiles (Codeforces + LeetCode) ----- */
  function coding() {
    if (!state.coding) state.coding = {
      cfHandle: "", lcUser: "", ccHandle: "", hrHandle: "",
      lcApi: "https://alfa-leetcode-api.onrender.com", friends: [], stats: {}, lastSync: 0,
    };
    const c = state.coding;
    c.friends = c.friends || []; c.stats = c.stats || {};
    return c;
  }
  function platformStat(platform, handle) {
    if (!handle) return null;
    return coding().stats[platform + ":" + handle.toLowerCase()] || null;
  }
  function cfStat(handle) { return platformStat("cf", handle); }
  function lcStat(user) { return platformStat("lc", user); }
  function ccStat(handle) { return platformStat("cc", handle); }
  function hrStat(handle) { return platformStat("hr", handle); }
  function setPlatformStat(platform, handle, patch) {
    if (!handle) return;
    const k = platform + ":" + handle.toLowerCase();
    coding().stats[k] = Object.assign({}, coding().stats[k] || {}, patch, { ts: Date.now() });
    save();
  }
  /* combined leaderboard rows (you + friends), sorted by CF rating desc then total solved */
  function codingRows() {
    const c = coding();
    const rows = [{
      id: "me", name: "You", cf: c.cfHandle, lc: c.lcUser, cc: c.ccHandle, hr: c.hrHandle, me: true,
    }, ...c.friends.map((f) => ({ ...f, cc: f.cc || "", hr: f.hr || "" }))];
    return rows.map((r) => {
      const cf = cfStat(r.cf), lc = lcStat(r.lc), cc = ccStat(r.cc), hr = hrStat(r.hr);
      const cfSolved = cf && cf.solved != null ? cf.solved : 0;
      const lcSolved = lc && lc.solved != null ? lc.solved : 0;
      const ccSolved = cc && cc.solved != null ? cc.solved : 0;
      const hrSolved = hr && hr.solved != null ? hr.solved : 0;
      return {
        ...r, cf, lc, cc, hr,
        rating: cf && cf.rating != null ? cf.rating : null,
        totalSolved: cfSolved + lcSolved + ccSolved + hrSolved,
      };
    }).sort((a, b) => {
      if ((b.rating || -1) !== (a.rating || -1)) return (b.rating || -1) - (a.rating || -1);
      return b.totalSolved - a.totalSolved;
    });
  }

  /* ----- unified practice log ----- */
  function practiceKindMeta(kind) {
    return (typeof DATA !== "undefined" && DATA.practiceKinds || []).find((k) => k.id === kind) || { id: kind, label: kind, icon: "✦" };
  }

  function syncPracticeLogFromLegacy() {
    if ((state.practiceLog || []).length) return;
    const entries = [];
    (state.dsaLog || []).forEach((d) => {
      entries.push({
        id: d.id, date: d.date, kind: "dsa_problem", title: d.title,
        note: d.errorNote || "",
        meta: { platform: d.platform, difficulty: d.difficulty, topic: d.topic, solo: d.solvedAlone, legacy: "dsaLog" },
      });
    });
    (state.contestLog || []).forEach((c) => {
      entries.push({
        id: c.id, date: c.date, kind: "contest", title: c.name,
        note: "", meta: { solved: c.solved, rank: c.rank, legacy: "contestLog" },
      });
    });
    if (entries.length) state.practiceLog = entries;
  }

  function practiceEntries(opts = {}) {
    syncPracticeLogFromLegacy();
    let rows = (state.practiceLog || []).slice();
    if (opts.kind) rows = rows.filter((r) => r.kind === opts.kind);
    if (opts.since) rows = rows.filter((r) => (r.date || "") >= opts.since);
    rows.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return rows;
  }

  function addPracticeEntry(entry) {
    syncPracticeLogFromLegacy();
    const e = Object.assign({ id: uid(), date: todayStr(), title: "", note: "", meta: {} }, entry);
    state.practiceLog = state.practiceLog || [];
    state.practiceLog.push(e);
    if (e.kind === "dsa_problem") mirrorDsaFromPractice(e);
    if (e.kind === "contest") mirrorContestFromPractice(e);
    save();
    return e;
  }

  function mirrorDsaFromPractice(e) {
    const m = e.meta || {};
    const row = {
      id: e.id, date: e.date, title: e.title,
      topic: m.topic || "", difficulty: m.difficulty || "Medium",
      platform: m.platform || "LeetCode", solvedAlone: m.solo !== false,
      errorNote: e.note || "", patternMissed: m.pattern || "", whyMissed: "", trick: m.trick || "",
      reSolveDate: m.reSolveDate || null, reSolvedAt: null,
    };
    const idx = (state.dsaLog || []).findIndex((x) => x.id === e.id);
    if (idx >= 0) state.dsaLog[idx] = row;
    else state.dsaLog.push(row);
  }

  function mirrorContestFromPractice(e) {
    const m = e.meta || {};
    const row = { id: e.id, date: e.date, name: e.title, solved: m.solved, rank: m.rank, note: e.note || "" };
    const idx = (state.contestLog || []).findIndex((x) => x.id === e.id);
    if (idx >= 0) state.contestLog[idx] = row;
    else state.contestLog.push(row);
  }

  function delPracticeEntry(id) {
    state.practiceLog = (state.practiceLog || []).filter((x) => x.id !== id);
    state.dsaLog = (state.dsaLog || []).filter((x) => x.id !== id);
    state.contestLog = (state.contestLog || []).filter((x) => x.id !== id);
    save();
  }

  function neetcodeProgress() {
    state.neetcodeDone = state.neetcodeDone || {};
    const tree = (typeof DATA !== "undefined" && DATA.neetcodeTree) || [];
    let total = 0, done = 0;
    tree.forEach((cat) => {
      (cat.problems || []).forEach((p) => {
        total++;
        if (state.neetcodeDone[p.slug]) done++;
      });
    });
    return { total, done, pct: total ? (done / total) * 100 : 0, doneMap: state.neetcodeDone };
  }

  function toggleNeetcode(slug) {
    state.neetcodeDone = state.neetcodeDone || {};
    if (state.neetcodeDone[slug]) delete state.neetcodeDone[slug];
    else state.neetcodeDone[slug] = true;
    save();
  }

  /* ----- capture / follow-ups ----- */
  function openFollowUps() { return (state.followUps || []).filter((f) => !f.done); }
  function followUpsDue(date = todayStr()) { return openFollowUps().filter((f) => f.due && f.due <= date); }

  /* ----- look-ahead milestones + countdowns ----- */
  function daysUntil(dateOrStr) {
    if (!dateOrStr) return null;
    const d = new Date((dateOrStr.length === 10 ? dateOrStr + "T00:00:00" : dateOrStr));
    const today = new Date(todayStr() + "T00:00:00");
    return Math.round((d - today) / 86400000);
  }
  function milestonesSorted() {
    return (state.milestones || []).slice().sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  }
  function upcomingMilestones(withinDays) {
    return milestonesSorted().filter((m) => {
      const d = daysUntil(m.date);
      return d != null && d >= 0 && (withinDays == null || d <= withinDays);
    });
  }
  /* is a milestone inside its escalating reminder window right now?
     lead (days) starts gentle nudges; ramps weekly, then daily in the final week. */
  function milestoneActive(m) {
    const d = daysUntil(m.date);
    if (d == null || d < 0) return false;
    return d <= (m.lead || 60);
  }
  function milestonePct(m) {
    const cl = m.checklist || [];
    return cl.length ? (cl.filter((x) => x.done).length / cl.length) * 100 : 0;
  }

  /* ----- nutrition ----- */
  function nutri() {
    if (!state.nutrition) state.nutrition = { calorieTarget: 2200, carbsTarget: 0, fatTarget: 0, waterTargetMl: 3000, meals: [], water: {}, notes: {} };
    const n = state.nutrition; n.meals = n.meals || []; n.water = n.water || {}; n.notes = n.notes || {};
    return n;
  }
  function mealsOn(date = todayStr()) { return nutri().meals.filter((m) => m.date === date); }
  function proteinToday(date = todayStr()) { return mealsOn(date).reduce((a, m) => a + (+m.protein || 0), 0); }
  function kcalToday(date = todayStr()) { return mealsOn(date).reduce((a, m) => a + (+m.kcal || 0), 0); }
  function carbsToday(date = todayStr()) { return mealsOn(date).reduce((a, m) => a + (+m.carbs || 0), 0); }
  function fatToday(date = todayStr()) { return mealsOn(date).reduce((a, m) => a + (+m.fat || 0), 0); }
  function waterToday(date = todayStr()) { return +nutri().water[date] || 0; }

  function bodyWeightRecent(n = 12) {
    return (state.bodyWeightLog || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, n);
  }

  function bodyWeightTrend(weeks = 12) {
    const rows = (state.bodyWeightLog || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    if (rows.length < 2) return [];
    const cutoff = dateStr(new Date(Date.now() - weeks * 7 * 86400000));
    return rows.filter((r) => (r.date || "") >= cutoff).map((r) => ({ date: r.date, value: +r.weightKg || 0 }));
  }

  /* ----- custom sections ----- */
  function sectionById(id) { return (state.customSections || []).find((x) => x.id === id) || null; }

  /* ----- identity / vision / wheel of life ----- */
  function self_() {
    if (!state.self) state.self = { vision: "", antiVision: "", identities: [], wheel: {} };
    const sf = state.self; sf.identities = sf.identities || []; sf.wheel = sf.wheel || {};
    return sf;
  }
  function wheelData() {
    const w = self_().wheel;
    return (DATA.lifeDomains || []).map((d) => ({ key: d.key, label: d.label, value: +w[d.key] || 0 }));
  }
  function wheelAverage() {
    const data = wheelData().filter((d) => d.value > 0);
    return data.length ? data.reduce((a, d) => a + d.value, 0) / data.length : 0;
  }

  /* ----- nested reviews: auto-rolling metrics for a period ----- */
  const REVIEW_DAYS = { daily: 1, weekly: 7, monthly: 30, quarterly: 90, yearly: 365 };
  function reviewMetrics(level) {
    const days = REVIEW_DAYS[level] || 7;
    const cutoff = dateStr(new Date(Date.now() - (days - 1) * 86400000));
    const logs = Object.entries(state.dailyLog).filter(([d]) => d >= cutoff);
    const clLen = checklist().length || 1;
    let checksTotal = 0, workouts = 0, moodSum = 0, moodN = 0;
    logs.forEach(([, l]) => {
      checksTotal += Object.values(l.checks || {}).filter(Boolean).length;
      if (l.workoutId) workouts++;
      if (l.mood) { moodSum += l.mood; moodN++; }
    });
    const avgChecks = logs.length ? checksTotal / logs.length : 0;
    const execScore = clamp((avgChecks / clLen) * 100, 0, 100);
    const focusMin = (state.focusSessions || []).filter((f) => f.date >= cutoff).reduce((a, f) => a + (f.minutes || 0), 0);
    const dsa = (state.dsaLog || []).filter((d) => d.date >= cutoff).length;
    const tasksDone = (state.customTasks || []).filter((t) => t.done && (t.created || "") >= cutoff).length;
    return { level, days, daysLogged: logs.length, execScore: Math.round(execScore), avgChecks: Math.round(avgChecks * 10) / 10, workouts, focusMin, dsa, tasksDone, mood: moodN ? Math.round((moodSum / moodN) * 10) / 10 : 0 };
  }
  function reviewsByLevel(level) { return (state.reviews || []).filter((r) => (r.level || "weekly") === level).slice().reverse(); }

  /* ----- idea canvas ----- */
  function canvasObj() {
    if (!state.ideaCanvas) state.ideaCanvas = { nodes: [], edges: [], view: { x: 40, y: 40, scale: 1 } };
    const c = state.ideaCanvas; c.nodes = c.nodes || []; c.edges = c.edges || [];
    if (!c.view) c.view = { x: 40, y: 40, scale: 1 };
    return c;
  }

  function pages() {
    state.pages = state.pages || [];
    return state.pages;
  }
  function pageById(id) {
    return pages().find((p) => p.id === id) || null;
  }

  const DEFAULT_TODAY_BLOCKS = [
    { id: "tb_greeting", key: "greeting", label: "Greeting & focus", visible: true, order: 0 },
    { id: "tb_health", key: "health", label: "Protein & supplements", visible: true, order: 0.5 },
    { id: "tb_runner", key: "dayRunner", label: "Right now", visible: true, order: 1 },
    { id: "tb_stats", key: "stats", label: "Daily stats", visible: true, order: 1.2 },
    { id: "tb_nudges", key: "nudges", label: "Action center", visible: true, order: 1.5 },
    { id: "tb_coolspot", key: "coolSpot", label: "Coolest thing today", visible: true, order: 1.65 },
    { id: "tb_checklist", key: "checklist", label: "Must-do today", visible: true, order: 2 },
    { id: "tb_monthfocus", key: "monthFocus", label: "Month focus", visible: true, order: 2.5 },
    { id: "tb_curriculum", key: "curriculum", label: "Ideas & think about", visible: false, order: 3 },
    { id: "tb_goals", key: "goals", label: "Goals & reminders", visible: true, order: 4 },
    { id: "tb_horizon", key: "horizon", label: "Horizon & inbox", visible: true, order: 5 },
    { id: "tb_metrics", key: "metrics", label: "Scoreboard & journal", visible: true, order: 6 },
    { id: "tb_schedule", key: "schedule", label: "Schedule", visible: true, order: 7 },
  ];

  function ensureTodayLayout() {
    if (!state.todayLayout || !state.todayLayout.blocks || !state.todayLayout.blocks.length) {
      state.todayLayout = { editor: false, blocks: JSON.parse(JSON.stringify(DEFAULT_TODAY_BLOCKS)) };
    } else {
      const keys = new Set(state.todayLayout.blocks.map((b) => b.key));
      DEFAULT_TODAY_BLOCKS.forEach((def) => {
        if (!keys.has(def.key)) state.todayLayout.blocks.push(JSON.parse(JSON.stringify(def)));
      });
    }
    return state.todayLayout;
  }

  function todayBlocks() {
    return ensureTodayLayout().blocks.filter((b) => b.visible).sort((a, b) => a.order - b.order);
  }

  function fitRoutines() {
    state.fitnessRoutines = state.fitnessRoutines || [];
    state.fitnessSessions = state.fitnessSessions || [];
    ensureFitnessData();
    if (ensureFitnessSeed()) save();
    return state.fitnessRoutines;
  }

  function parseSetsCount(s) {
    const m = String(s || "").match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : 3;
  }

  function parseRepsSpec(reps) {
    const s = String(reps || "").trim();
    const sec = s.match(/(\d+)\s*s(ec)?/i);
    if (sec) return { kind: "time", value: parseInt(sec[1], 10) };
    const m = s.match(/^(\d+)/);
    return { kind: "reps", value: m ? parseInt(m[1], 10) : 10 };
  }

  function inferExerciseKind(ex) {
    if (!ex) return "reps";
    if (ex.kind === "weighted" || ex.kind === "time" || ex.kind === "reps") return ex.kind;
    const name = (ex.name || "").toLowerCase();
    const reps = String(ex.reps || "");
    if (/plank|hold|sec|minute|min/i.test(reps) || /plank|hold|wall sit/i.test(name)) return "time";
    if (/squat|press|deadlift|row|curl|extension|fly|lunge|bench|pull-down|pulldown|leg press|rdl|hip thrust|cable/i.test(name)) return "weighted";
    return "reps";
  }

  function lastExerciseSetsFromSessions(exerciseId, routineId) {
    const sessions = (state.fitnessSessions || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.startedAt || 0) - (a.startedAt || 0));
    for (let i = 0; i < sessions.length; i++) {
      if (routineId && sessions[i].routineId !== routineId) continue;
      const ex = normalizeSessionExercise((sessions[i].exercises || []).find((x) => x.id === exerciseId), routineId);
      if (ex && ex.sets && ex.sets.length) return ex.sets;
    }
    return null;
  }

  function buildSessionSets(routineEx, priorSets) {
    const kind = inferExerciseKind(routineEx);
    const spec = parseRepsSpec(routineEx.reps);
    const targetSets = parseSetsCount(routineEx.sets);
    const sets = [];
    for (let i = 0; i < targetSets; i++) {
      const prev = priorSets && priorSets[i];
      sets.push({
        reps: kind === "time" ? 0 : (prev ? (+prev.reps || spec.value) : spec.value),
        weightKg: kind === "weighted" ? (prev ? (+prev.weightKg || 0) : (+routineEx.defaultWeightKg || 0)) : 0,
        durationSec: kind === "time" ? (prev ? (+prev.durationSec || spec.value) : spec.value) : 0,
        done: false,
      });
    }
    return sets;
  }

  function initSessionExercise(routineEx, routineId) {
    const prior = lastExerciseSetsFromSessions(routineEx.id, routineId);
    const kind = inferExerciseKind(routineEx);
    const spec = parseRepsSpec(routineEx.reps);
    return {
      id: routineEx.id,
      name: routineEx.name,
      kind,
      targetSets: parseSetsCount(routineEx.sets),
      targetReps: spec.kind === "reps" ? spec.value : 0,
      sets: buildSessionSets(routineEx, prior),
      done: false,
      skipped: false,
    };
  }

  function normalizeSessionExercise(ex, routineId) {
    if (!ex) return null;
    const routine = routineId ? routineById(routineId) : null;
    const routineEx = routine && (routine.exercises || []).find((x) => x.id === ex.id);
    if (ex.sets && ex.sets.length) {
      return {
        ...ex,
        name: ex.name || (routineEx && routineEx.name) || "Exercise",
        kind: ex.kind || inferExerciseKind(routineEx || ex),
        done: !!ex.done,
        skipped: !!ex.skipped,
        sets: ex.sets.map((s) => ({
          reps: +s.reps || 0,
          weightKg: +s.weightKg || 0,
          durationSec: +s.durationSec || 0,
          done: !!s.done,
        })),
      };
    }
    const targetSets = ex.setsTarget || parseSetsCount(routineEx && routineEx.sets);
    const setsDone = ex.setsDone || 0;
    const sets = buildSessionSets(routineEx || { sets: targetSets, reps: ex.targetReps || 10 }, null);
    for (let i = 0; i < Math.min(setsDone, sets.length); i++) sets[i].done = true;
    if (ex.done && setsDone === 0) sets.forEach((s) => { s.done = true; });
    return {
      id: ex.id,
      name: ex.name || (routineEx && routineEx.name) || "Exercise",
      kind: inferExerciseKind(routineEx || ex),
      targetSets,
      targetReps: ex.targetReps || parseRepsSpec(routineEx && routineEx.reps).value,
      sets,
      done: !!ex.done,
      skipped: !!ex.skipped,
    };
  }

  function normalizeFitnessSession(sess) {
    if (!sess) return sess;
    const routineId = sess.routineId;
    sess.exercises = (sess.exercises || []).map((ex) => normalizeSessionExercise(ex, routineId));
    sess.exercises.forEach((ex) => {
      if (!ex.done && ex.sets.length && ex.sets.every((s) => s.done)) ex.done = true;
    });
    return sess;
  }

  function ensureFitnessData() {
    state.fitnessRoutines = state.fitnessRoutines || [];
    state.fitnessSessions = state.fitnessSessions || [];
    if (typeof DATA !== "undefined") ensureFitnessSeed();
    if (typeof DATA !== "undefined" && DATA.calisthenics) ensureCalisthenicsRoutine();
    state.fitnessSessions = state.fitnessSessions.map(normalizeFitnessSession);
    if (state.activeFitnessSession) normalizeFitnessSession(state.activeFitnessSession);
    state.bodyWeightLog = state.bodyWeightLog || [];
    return state;
  }

  function sessionSetProgress(sess) {
    if (!sess || !sess.exercises) return { done: 0, total: 0, pct: 0, exercisesDone: 0, exercisesTotal: 0 };
    let done = 0, total = 0;
    sess.exercises.forEach((ex) => {
      const sets = ex.sets || [];
      if (sets.length) {
        sets.forEach((s) => { total++; if (s.done) done++; });
      } else if (ex.done) {
        done++; total++;
      }
    });
    const exercisesTotal = sess.exercises.length;
    const exercisesDone = sess.exercises.filter((ex) => ex.done || ((ex.sets || []).length && (ex.sets || []).every((s) => s.done))).length;
    return {
      done, total: total || exercisesTotal,
      pct: total ? (done / total) * 100 : (exercisesTotal ? (exercisesDone / exercisesTotal) * 100 : 0),
      exercisesDone, exercisesTotal,
    };
  }

  function exerciseProgressHistory(exerciseId, opts = {}) {
    const routineId = opts.routineId || null;
    const entries = [];
    (state.fitnessSessions || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")).forEach((sess) => {
      if (routineId && sess.routineId !== routineId) return;
      const ex = normalizeSessionExercise((sess.exercises || []).find((x) => x.id === exerciseId), sess.routineId);
      if (!ex || ex.skipped) return;
      const doneSets = (ex.sets || []).filter((s) => s.done);
      if (!doneSets.length && !ex.done) return;
      const sets = doneSets.length ? doneSets : (ex.sets || []);
      let maxWeight = 0, maxReps = 0, maxSec = 0, volume = 0;
      sets.forEach((s) => {
        maxWeight = Math.max(maxWeight, +s.weightKg || 0);
        maxReps = Math.max(maxReps, +s.reps || 0);
        maxSec = Math.max(maxSec, +s.durationSec || 0);
        volume += (+s.reps || 0) * (+s.weightKg || 0);
      });
      entries.push({
        date: sess.date,
        sessionId: sess.id,
        maxWeight, maxReps, maxSec, volume,
        setsDone: sets.length,
        kind: ex.kind,
      });
    });
    return entries;
  }

  function fitnessWeeklySessionCounts(weeks = 8) {
    const out = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const start = new Date(); start.setDate(start.getDate() - w * 7);
      const ws = dateStr(weekStart(start));
      const we = dateStr(new Date(new Date(ws + "T12:00:00").getTime() + 6 * 86400000));
      const count = (state.fitnessSessions || []).filter((s) => (s.date || "") >= ws && (s.date || "") <= we).length;
      out.push({ label: "W" + (weeks - w), value: count, weekStart: ws });
    }
    return out;
  }

  function trackedExerciseOptions() {
    const map = new Map();
    fitRoutines().forEach((r) => {
      (r.exercises || []).forEach((ex) => {
        if (!map.has(ex.id)) map.set(ex.id, { id: ex.id, name: ex.name, routineId: r.id, routineName: r.name });
      });
    });
    return [...map.values()];
  }

  function sessionExerciseSummary(ex) {
    const sets = (ex.sets || []).filter((s) => s.done);
    if (!sets.length) return ex.skipped ? "skipped" : "—";
    if (ex.kind === "time") {
      const best = Math.max(...sets.map((s) => +s.durationSec || 0));
      return `${sets.length}× ${best}s`;
    }
    if (ex.kind === "weighted") {
      const parts = sets.map((s) => `${s.reps || 0}@${s.weightKg || 0}kg`);
      return `${sets.length} sets · ${parts.join(", ")}`;
    }
    const reps = sets.map((s) => s.reps || 0).join("/");
    return `${sets.length}× ${reps} reps`;
  }

  function ensureFitnessSeed() {
    if (state.fitnessRoutines.length || typeof DATA === "undefined" || !DATA.workouts) return false;
    const dayMap = { upper: [1], lower: [2], pull: [4], conditioning: [6] };
    DATA.workouts.forEach((w) => {
      state.fitnessRoutines.push({
        id: uid(),
        name: w.name,
        color: (DATA.tileColors && DATA.tileColors[state.fitnessRoutines.length % DATA.tileColors.length]) || "#6ee7b7",
        days: dayMap[w.id] || [],
        exercises: (w.exercises || []).map((e) => {
          const parts = String(e.sets || "3 x 10").split(/\s*x\s*/i);
          return {
            id: uid(),
            name: e.name,
            sets: parts[0] ? parts[0].trim() : "3",
            reps: parts[1] ? parts[1].trim() : "10",
            note: "",
          };
        }),
      });
    });
    return true;
  }

  function routineById(id) {
    if (!id) return null;
    return (state.fitnessRoutines || []).find((r) => r.id === id) || null;
  }

  function fitnessStats() {
    const sessions = state.fitnessSessions || [];
    const now = Date.now();
    const weekMs = 7 * 86400000;
    const weekSessions = sessions.filter((s) => {
      const t = new Date((s.date || "") + "T12:00:00").getTime();
      return now - t <= weekMs;
    }).length;
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = dateStr(new Date(Date.now() - i * 86400000));
      const hit = sessions.some((s) => s.date === d) || (state.dailyLog[d] && state.dailyLog[d].workoutId);
      if (hit) streak++;
      else if (i > 0) break;
    }
    return { totalSessions: sessions.length, weekSessions, streak };
  }

  function sessionProgress(sess) {
    const p = sessionSetProgress(sess);
    return { done: p.exercisesDone, total: p.exercisesTotal, pct: p.pct, setsDone: p.done, setsTotal: p.total };
  }

  function routineForToday(d = new Date().getDay()) {
    return fitRoutines().find((r) => (r.days || []).includes(d)) || null;
  }

  function fridayOfWeek(d = new Date()) {
    const x = new Date(d);
    x.setHours(12, 0, 0, 0);
    x.setDate(x.getDate() + (5 - x.getDay()));
    return dateStr(x);
  }

  function progressPhotoStatus() {
    const weekFriday = fridayOfWeek(new Date());
    const photos = state.progressPhotos || [];
    const thisWeekDone = photos.some((p) => p.weekFriday === weekFriday);
    const isFriday = new Date().getDay() === 5;
    const today = todayStr();
    const overdue = !thisWeekDone && today > weekFriday;
    return {
      weekFriday,
      thisWeekDone,
      isFriday,
      daysUntil: daysUntil(weekFriday),
      overdue,
      due: !thisWeekDone && (isFriday || overdue),
    };
  }

  function coolSpotByDate(date = todayStr()) {
    return (state.coolSpots || []).find((s) => s.date === date) || null;
  }

  function coolSpotToday() {
    return coolSpotByDate(todayStr());
  }

  function coolSpotsSorted() {
    return (state.coolSpots || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  }

  function progressPhotosRecent(n) {
    return (state.progressPhotos || [])
      .slice()
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, n || 12);
  }

  function dsaTopicToday(date = todayStr()) {
    const plans = (state.planEntries || []).filter((p) => p.date === date && (p.track === "dsa" || p.track === "cse" || !p.track));
    if (plans.length) {
      const p = plans[0];
      return { day: weekdayForDate(date), topic: p.label || p.topic || "Planned block", fromPlan: true, planId: p.id };
    }
    const day = date === todayStr() ? todayWeekday() : weekdayForDate(date);
    const weekPlan = ensureDsaWeekPlan().find((d) => d.day === day);
    if (weekPlan) return { day: weekPlan.day, topic: weekPlan.topic };
    const hit = (typeof DATA !== "undefined" && DATA.dsaSchedule || []).find((d) => d.day === day);
    return hit || { day, topic: "Open practice" };
  }

  function ensureCodingLanguages() {
    if (!state.codingLanguages || !state.codingLanguages.length) {
      state.codingLanguages = (typeof DATA !== "undefined" ? DATA.languages : []).map((l) => ({
        id: l.id || uid(), name: l.name, note: l.note || "",
      }));
    }
    return state.codingLanguages;
  }

  function ensureDsaWeekPlan() {
    if (!state.dsaWeekPlan || !state.dsaWeekPlan.length) {
      state.dsaWeekPlan = (typeof DATA !== "undefined" ? DATA.dsaSchedule : []).map((d) => ({
        id: uid(), day: d.day, topic: d.topic,
      }));
    }
    return state.dsaWeekPlan;
  }

  function isDueSoon(dateOrStr, withinDays = 3) {
    const d = daysUntil(dateOrStr);
    if (d == null) return false;
    if (d < 0) return true;
    return d <= withinDays;
  }

  function reminderDotHtml(dateOrStr, withinDays = 3) {
    if (!dateOrStr || !isDueSoon(dateOrStr, withinDays)) return "";
    return '<span class="reminder-dot" title="Due soon"></span>';
  }

  function syncEntityReminder(s, entity, labelPrefix) {
    if (!entity) return;
    s.reminders = s.reminders || [];
    const dueDate = entity.dueDate || entity.remindDate;
    if (!dueDate) {
      if (entity.reminderId) {
        s.reminders = s.reminders.filter((r) => r.id !== entity.reminderId);
        entity.reminderId = null;
      }
      return;
    }
    const text = `${labelPrefix}: ${entity.text || entity.title || entity.label || "Reminder"}`;
    const time = entity.remindTime || entity.start || "09:00";
    if (entity.reminderId) {
      const r = s.reminders.find((x) => x.id === entity.reminderId);
      if (r) { r.date = dueDate; r.time = time; r.text = text; return; }
    }
    const r = { id: uid(), text, kind: "once", date: dueDate, time, note: labelPrefix, created: todayStr() };
    s.reminders.push(r);
    entity.reminderId = r.id;
  }

  function syncProjectMilestoneReminder(s, project, milestone) {
    if (!project || !milestone) return;
    milestone.text = milestone.text || "";
    syncEntityReminder(s, Object.assign(milestone, { title: milestone.text }), project.name);
  }

  function ensureCustomProjects() {
    state.customProjects = state.customProjects || [];
    const seenTaskIds = new Set();
    const seenMsIds = new Set();
    state.customProjects = state.customProjects.map((p) => {
      const milestones = JSON.parse(JSON.stringify(p.milestones || [])).map((m) => {
        let id = m.id || uid();
        while (seenMsIds.has(id)) id = uid();
        seenMsIds.add(id);
        return { ...m, id, text: m.text || "", done: !!m.done, dueDate: m.dueDate || "", remindTime: m.remindTime || "09:00" };
      });
      const tasks = JSON.parse(JSON.stringify(p.tasks || [])).map((t) => {
        let id = t.id || uid();
        while (seenTaskIds.has(id)) id = uid();
        seenTaskIds.add(id);
        return { ...t, id, text: t.text || "", done: !!t.done, link: t.link || "", kind: t.kind || "task" };
      });
      return {
        ...p,
        milestones,
        tasks,
        status: p.status || "active",
        obsidianPath: p.obsidianPath || "",
        repoUrl: p.repoUrl || "",
        details: p.details || "",
        note: p.note || "",
      };
    });
    return state.customProjects;
  }

  function projectTaskById(projectId, taskId) {
    const p = ensureCustomProjects().find((x) => x.id === projectId);
    if (!p) return { project: null, task: null };
    return { project: p, task: (p.tasks || []).find((x) => x.id === taskId) || null };
  }

  function projectSessionsFor(projectId, opts = {}) {
    let rows = (state.projectSessions || []).slice();
    if (projectId) rows = rows.filter((s) => s.projectId === projectId);
    if (opts.since) rows = rows.filter((s) => (s.date || "") >= opts.since);
    rows.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return rows;
  }

  function projectsOverview() {
    const active = activeProjectId();
    const weekStart = dateStr(new Date(Date.now() - 6 * 86400000));
    return ensureCustomProjects().map((p) => {
      const ms = p.milestones || [];
      const tasks = p.tasks || [];
      const openTasks = tasks.filter((t) => !t.done);
      const weekMin = skillMinutes("project", p.id);
      const weekSessions = projectSessionsFor(p.id, { since: weekStart });
      return {
        project: p,
        id: p.id,
        name: p.name,
        note: p.note || "",
        status: p.status || "active",
        isActive: active === p.id,
        msDone: ms.filter((m) => m.done).length,
        msTotal: ms.length,
        tasksDone: tasks.filter((t) => t.done).length,
        tasksTotal: tasks.length,
        openTasks,
        weekMin,
        weekSessions: weekSessions.length,
        recentSessions: projectSessionsFor(p.id, { limit: 3 }),
        obsidianPath: p.obsidianPath || "",
        repoUrl: p.repoUrl || "",
      };
    });
  }

  function allProjectSessions(opts = {}) {
    const projects = ensureCustomProjects();
    const nameMap = Object.fromEntries(projects.map((p) => [p.id, p.name]));
    return projectSessionsFor(null, opts).map((s) => ({
      ...s,
      projectName: nameMap[s.projectId] || "Unassigned",
    }));
  }

  function languageById(id) {
    return ensureCodingLanguages().find((l) => l.id === id) || null;
  }

  function projectById(id) {
    const custom = ensureCustomProjects().find((p) => p.id === id);
    if (custom) return custom;
    const seed = (typeof DATA !== "undefined" ? DATA.projectIdeas : []).find((p) => p.id === id);
    return seed ? { id: seed.id, name: seed.name, note: seed.note, seed: true } : null;
  }

  function activeProjectId() {
    return (state.meta && state.meta.project) || null;
  }

  function planEntriesForDate(date = todayStr()) {
    return (state.planEntries || []).filter((p) => p.date === date).sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  }

  function planEntriesUpcoming(days = 14) {
    const today = todayStr();
    const end = dateStr(new Date(Date.now() + days * 86400000));
    return (state.planEntries || []).filter((p) => p.date >= today && p.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""));
  }

  function appendSkillSession(s, entry) {
    s.skillSessions = s.skillSessions || [];
    s.skillSessions.push(entry);
    if (s.skillSessions.length > 500) s.skillSessions.splice(0, s.skillSessions.length - 500);
  }

  function skillMinutes(track, refId, days = 7) {
    const cutoff = dateStr(new Date(Date.now() - days * 86400000));
    return (state.skillSessions || []).filter((x) => {
      if (x.date < cutoff) return false;
      if (track && x.track !== track) return false;
      if (refId && x.refId !== refId && x.languageId !== refId && x.projectId !== refId) return false;
      return true;
    }).reduce((a, b) => a + (b.minutes || 0), 0);
  }

  function careerHubStatus() {
    const topic = dsaTopicToday();
    const todayPlans = planEntriesForDate();
    const proj = activeProjectId() ? projectById(activeProjectId()) : null;
    return {
      topic,
      todayPlans,
      planCount: (state.planEntries || []).length,
      languages: ensureCodingLanguages().length,
      projects: ensureCustomProjects().length,
      activeProject: proj,
      dsaMinWeek: skillMinutes("dsa"),
      projectMinWeek: skillMinutes("project"),
      studyMinWeek: skillMinutes("study"),
      totalMinWeek: skillMinutes(),
    };
  }

  function dsaReSolveDue() {
    const t = todayStr();
    return (state.dsaLog || []).filter((d) => d.reSolveDate && d.reSolveDate <= t && !d.reSolvedAt);
  }

  function opportunityAppliedThisWeek() {
    const wk = dateStr(weekStart());
    const meta = state.meta || {};
    if (meta.weeklyOpportunityApply === wk) return { ok: true, weekStart: wk };
    const applied = (state.opportunities || []).some((o) => o.appliedAt && o.appliedAt >= wk);
    return { ok: applied, weekStart: wk };
  }

  function bodyMetricsStatus() {
    const recent = bodyWeightRecent(1)[0] || null;
    const trend = bodyWeightTrend(8);
    const profile = state.meta && state.meta.profile ? state.meta.profile.bodyWeightKg : 0;
    return {
      lastWeight: recent,
      profileWeight: profile,
      trend,
      count: (state.bodyWeightLog || []).length,
    };
  }

  const STRENGTH_PR_FIELDS = [
    { key: "pushups", label: "Max pushups", unit: "reps" },
    { key: "pullups", label: "Max pull-ups", unit: "reps" },
    { key: "plankSec", label: "Max plank", unit: "sec" },
    { key: "pullWeightKg", label: "Max pull weight", unit: "kg" },
  ];

  function strengthPRFields() { return STRENGTH_PR_FIELDS; }

  function strengthPRBest() {
    const log = (state.strengthPRLog || []).slice();
    const best = {};
    STRENGTH_PR_FIELDS.forEach((f) => {
      let top = null, val = 0;
      log.forEach((e) => {
        const v = +(e[f.key] || 0);
        if (v > val) { val = v; top = { value: v, date: e.date, id: e.id }; }
      });
      best[f.key] = top;
    });
    return best;
  }

  function strengthPRRecent(n = 8) {
    return (state.strengthPRLog || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, n);
  }

  function calisthenicsStatus(date = todayStr()) {
    const log = dayLog(date);
    const slots = log.calisthenics || [false, false, false];
    while (slots.length < 3) slots.push(false);
    const done = slots.filter(Boolean).length;
    return { slots, done, target: 3, labels: ["Morning", "Afternoon", "Evening"] };
  }

  function calisthenicsProgram() {
    const prog = state.calisthenicsProgress || {};
    const data = (typeof DATA !== "undefined" && DATA.calisthenics) ? DATA.calisthenics : { warmup: [], sections: [] };
    const sections = (data.sections || []).map((sec) => ({
      ...sec,
      exercises: (sec.exercises || []).map((ex) => {
        const max = Math.max(0, (ex.progressions || []).length - 1);
        const level = clamp(+(prog[ex.id] || 0), 0, max);
        const steps = (ex.progressions || []).map((p, i) => ({
          ...p,
          index: i,
          current: i === level,
          done: i < level,
        }));
        return {
          ...ex,
          level,
          max,
          currentStep: steps[level] || null,
          progressions: steps,
        };
      }),
    }));
    return { warmup: data.warmup || [], sections };
  }

  function calisthenicsLevel(exerciseId) {
    const ex = calisthenicsProgram().sections.flatMap((s) => s.exercises).find((e) => e.id === exerciseId);
    return ex ? ex.level : 0;
  }

  function setCalisthenicsLevel(exerciseId, level) {
    const ex = calisthenicsProgram().sections.flatMap((s) => s.exercises).find((e) => e.id === exerciseId);
    if (!ex) return;
    state.calisthenicsProgress = state.calisthenicsProgress || {};
    state.calisthenicsProgress[exerciseId] = clamp(level, 0, ex.max);
    ensureCalisthenicsRoutine();
    save();
  }

  function calisthenicsWarmupStatus(date = todayStr()) {
    const log = dayLog(date);
    const items = (typeof DATA !== "undefined" && DATA.calisthenics && DATA.calisthenics.warmup) ? DATA.calisthenics.warmup : [];
    log.calisthenicsWarmup = log.calisthenicsWarmup || {};
    const done = items.filter((w) => log.calisthenicsWarmup[w.id]).length;
    return { items, done, total: items.length, checks: log.calisthenicsWarmup };
  }

  function ensureCalisthenicsRoutine() {
    if (typeof DATA === "undefined" || !DATA.calisthenics) return null;
    state.fitnessRoutines = state.fitnessRoutines || [];
    let routine = state.fitnessRoutines.find((r) => r.id === "routine_calisthenics" || r.name === "Calisthenics");
    const program = calisthenicsProgram();
    const exercises = [];
    program.sections.forEach((sec) => {
      (sec.exercises || []).forEach((ex) => {
        const step = ex.currentStep;
        exercises.push({
          id: ex.id,
          name: `${sec.label}: ${step ? step.label : ex.label}`,
          sets: "3",
          reps: "AMRAP",
          note: step && step.cue ? step.cue : "",
        });
      });
    });
    if (!routine) {
      routine = {
        id: "routine_calisthenics",
        name: "Calisthenics",
        color: "#fcd34d",
        days: [0, 1, 2, 3, 4, 5, 6],
        exercises,
      };
      state.fitnessRoutines.push(routine);
      return routine;
    }
    routine.exercises = exercises;
    return routine;
  }

  function ensureMonthFocus() {
    const m = monthOf();
    if (!state.monthFocus || !Array.isArray(state.monthFocus.items)) {
      state.monthFocus = { month: m, items: [] };
    }
    if (!state.monthFocus.month) state.monthFocus.month = m;
    return state.monthFocus;
  }

  function ensureDailySchedule() {
    if (!state.dailySchedule || !state.dailySchedule.length) {
      state.dailySchedule = (typeof DATA !== "undefined" ? DATA.dailySchedule : []).map((b) => ({
        id: uid(), block: b.block, items: (b.items || []).map((text) => ({ id: uid(), text })),
      }));
    }
    return state.dailySchedule;
  }

  function ensureWeeklySchedule() {
    if (!state.weeklySchedule || !state.weeklySchedule.length) {
      state.weeklySchedule = (typeof DATA !== "undefined" ? DATA.weeklySchedule : []).map((b) => ({
        id: uid(), day: b.day, items: (b.items || []).map((text) => ({ id: uid(), text })),
      }));
    }
    return state.weeklySchedule;
  }

  function ensureCountRules() {
    if (!state.countRules || !state.countRules.length) {
      state.countRules = [
        { id: "rule_cal", label: "Calisthenics rounds", count: 3, period: "daily", view: "fitness", builtin: "calisthenics" },
        { id: "rule_pr", label: "Log strength PR test", count: 1, period: "weekly", weekday: 0, view: "fitness", builtin: "pr_weekly" },
      ];
    }
    return state.countRules;
  }

  function countRuleAppliesToday(rule, date = todayStr()) {
    const dow = new Date(date + "T12:00:00").getDay();
    if (rule.period === "weekly") return dow === +(rule.weekday ?? 0);
    return rule.period !== "once" || !rule.date || rule.date === date;
  }

  function countRuleProgress(rule, date = todayStr()) {
    const target = Math.max(1, +(rule.count || 1));
    let current = 0;
    if (rule.builtin === "calisthenics") current = calisthenicsStatus(date).done;
    else if (rule.builtin === "pr_weekly") {
      const wk = dateStr(weekStart(new Date(date + "T12:00:00")));
      current = (state.strengthPRLog || []).some((e) => (e.date || "") >= wk) ? 1 : 0;
    } else if (rule.builtin === "protein") {
      current = proteinLogged(date) >= proteinTarget() ? 1 : 0;
    } else {
      const log = dayLog(date);
      log.ruleCounts = log.ruleCounts || {};
      current = +(log.ruleCounts[rule.id] || 0);
    }
    return { current, target, met: current >= target };
  }

  function countRulesStatus(date = todayStr()) {
    const rules = ensureCountRules().filter((r) => countRuleAppliesToday(r, date));
    return rules.map((r) => ({ rule: r, ...countRuleProgress(r, date) }));
  }

  function bumpCountRule(ruleId, date = todayStr()) {
    const log = dayLog(date);
    log.ruleCounts = log.ruleCounts || {};
    log.ruleCounts[ruleId] = (+(log.ruleCounts[ruleId] || 0)) + 1;
    save();
  }

  function subscriptionsDueSoon(days) {
    const n = days == null ? 14 : days;
    const today = todayStr();
    const end = dateStr(new Date(Date.now() + n * 86400000));
    return (fin().subscriptions || []).filter((s) => s.nextDue && s.nextDue >= today && s.nextDue <= end)
      .sort((a, b) => (a.nextDue || "").localeCompare(b.nextDue || ""));
  }

  function groomingProgress() {
    const log = dayLog();
    const checks = log.groomingChecks || {};
    const items = (typeof DATA !== "undefined" && DATA.groomingChecklist) || [];
    const done = items.filter((i) => checks[i.id]).length;
    return { done, total: items.length, checks };
  }

  function experienceOn(key, section) {
    const ex = (state.settings && state.settings.experience) || {};
    if (ex.reducedMotion) return false;
    if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return key === "motion" ? false : ex[key] !== false;
    }
    const sec = section && ex.sectionOverrides && ex.sectionOverrides[section];
    if (sec && sec[key] === false) return false;
    if (sec && sec[key] === true) return true;
    return ex[key] !== false;
  }

  function saturdayOfWeek(d = new Date()) {
    const x = new Date(d);
    x.setHours(12, 0, 0, 0);
    x.setDate(x.getDate() + (6 - x.getDay()));
    return dateStr(x);
  }

  function seedPathNodes(seedArr, key) {
    return (seedArr || []).map((n, i) => ({
      id: uid(),
      title: n.title,
      icon: n.icon || "●",
      phase: n.phase || "",
      order: n.order != null ? n.order : i,
      x: n.x, y: n.y,
      status: i === 0 ? "current" : "locked",
      schedule: Object.assign({ daysOfWeek: [1, 3, 5], minutes: 20 }, n.schedule || {}),
      resources: [],
      personalNotes: "",
    }));
  }

  function ensureFlutePath() {
    if ((state.flutePath || []).length) return state.flutePath;
    state.flutePath = seedPathNodes(typeof DATA !== "undefined" ? DATA.flutePathSeed : [], "flute");
    return state.flutePath;
  }

  function ensureDsaPath() {
    if ((state.dsaPath || []).length) return state.dsaPath;
    const seed = ensureDsaWeekPlan().map((d, i) => ({
      title: d.topic,
      icon: ["📊", "🔍", "🌲", "📐", "🔗", "🧮", "🎯"][i % 7],
      phase: d.day,
      order: i,
      x: 24 + i * 100,
      y: 80 + (i % 2) * 60,
      schedule: { daysOfWeek: [{ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[d.day] ?? 1], minutes: 90 },
    }));
    state.dsaPath = seedPathNodes(seed, "dsa");
    const today = new Date().getDay();
    state.dsaPath.forEach((n) => {
      const sched = n.schedule && n.schedule.daysOfWeek;
      if (sched && sched.includes(today)) n.status = n.status === "locked" ? "available" : n.status;
    });
    return state.dsaPath;
  }

  function pathNodeById(arr, id) {
    return (arr || []).find((n) => n.id === id) || null;
  }

  function fluteNodeById(id) { return pathNodeById(state.flutePath, id); }
  function dsaNodeById(id) { return pathNodeById(state.dsaPath, id); }

  function pathNodesForDow(arr, dow) {
    return (arr || []).filter((n) => {
      const days = (n.schedule && n.schedule.daysOfWeek) || [];
      return days.includes(dow) && n.status !== "locked";
    });
  }

  function fluteScheduleForDow(dow = new Date().getDay()) {
    ensureFlutePath();
    return pathNodesForDow(state.flutePath, dow);
  }

  function flutePathCurrent() {
    ensureFlutePath();
    return state.flutePath.find((n) => n.status === "current")
      || state.flutePath.find((n) => n.status === "available")
      || state.flutePath[0] || null;
  }

  function fluteStats() {
    ensureFlutePath();
    const sessions = state.fluteSessions || [];
    const weekMs = 7 * 86400000;
    const now = Date.now();
    const weekSessions = sessions.filter((s) => {
      const t = new Date((s.date || "") + "T12:00:00").getTime();
      return now - t <= weekMs;
    }).length;
    const logMin = (state.fluteLog || []).reduce((a, b) => a + (b.minutes || 0), 0);
    const sessMin = sessions.reduce((a, b) => a + (b.minutes || 0), 0);
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = dateStr(new Date(Date.now() - i * 86400000));
      const hit = sessions.some((s) => s.date === d)
        || (state.fluteLog || []).some((l) => l.date === d)
        || ((state.dailyLog[d] || {}).fluteMin >= 20);
      if (hit) streak++;
      else if (i > 0) break;
    }
    const mastered = (state.flutePath || []).filter((n) => n.status === "mastered").length;
    return {
      weekSessions, streak, totalMinutes: logMin + sessMin,
      mastered, pathTotal: (state.flutePath || []).length,
      recorded: (state.fluteSongs || []).filter((s) => s.status === "recorded").length,
    };
  }

  function fluteRecordingStatus() {
    const weekSat = saturdayOfWeek(new Date());
    const recs = state.fluteRecordings || [];
    const thisWeekDone = recs.some((r) => r.weekSaturday === weekSat);
    const isSaturday = new Date().getDay() === 6;
    const today = todayStr();
    const overdue = !thisWeekDone && today > weekSat;
    return {
      weekSaturday: weekSat,
      thisWeekDone,
      isSaturday,
      daysUntil: daysUntil(weekSat),
      overdue,
      due: !thisWeekDone && (isSaturday || overdue),
    };
  }

  function dsaStats() {
    ensureDsaPath();
    const total = (state.dsaLog || []).length;
    const week = (state.dsaLog || []).filter((d) => within7(d.date)).length;
    const aloneRate = total ? Math.round(state.dsaLog.filter((d) => d.solvedAlone).length / total * 100) : 0;
    return { total, week, aloneRate, mastered: (state.dsaPath || []).filter((n) => n.status === "mastered").length };
  }

  function dsaSessionProgress(sess) {
    if (!sess || !sess.problemIds) return { done: 0, total: 0, pct: 0 };
    const total = sess.problemIds.length;
    const done = (sess.done || []).length;
    return { done, total, pct: total ? (done / total) * 100 : 0 };
  }

  function projectStats() {
    const pid = activeProjectId();
    const proj = pid ? projectById(pid) : null;
    const weekMin = (state.projectSessions || []).filter((s) => within7(s.date)).reduce((a, b) => a + (b.minutes || 0), 0);
    const weekLogs = (state.projectSessions || []).filter((s) => within7(s.date)).length;
    if (proj && proj.milestones && !proj.seed) {
      const ms = proj.milestones;
      const tasks = proj.tasks || [];
      const done = ms.filter((m) => m.done).length;
      const total = ms.length;
      const next = ms.find((m) => !m.done) || null;
      const nextTask = tasks.find((t) => !t.done) || null;
      return {
        done, total, pct: total ? (done / total) * 100 : 0,
        tasksDone: tasks.filter((t) => t.done).length,
        tasksTotal: tasks.length,
        weekLogs, weekMin, nextIdx: next ? ms.indexOf(next) : total,
        next: next ? { goal: next.text, week: next.dueDate ? prettyDate(next.dueDate) : "Next", dueDate: next.dueDate } : (nextTask ? { goal: nextTask.text, week: "Task" } : null),
        ship: state.projectShip || {},
        custom: true,
        projectCount: ensureCustomProjects().length,
      };
    }
    const total = (typeof DATA !== "undefined" && DATA.projectMilestones) ? DATA.projectMilestones.length : 0;
    const done = Object.values(state.projectProgress || {}).filter(Boolean).length;
    let nextIdx = 0;
    for (let i = 0; i < total; i++) { if (!state.projectProgress[i]) { nextIdx = i; break; } nextIdx = i + 1; }
    const next = (typeof DATA !== "undefined" && DATA.projectMilestones && DATA.projectMilestones[nextIdx]) || null;
    return {
      done, total, pct: total ? (done / total) * 100 : 0,
      tasksDone: 0, tasksTotal: 0,
      weekLogs, weekMin, nextIdx, next,
      ship: state.projectShip || {},
      custom: false,
      projectCount: ensureCustomProjects().length,
    };
  }

  function nutritionStatus() {
    const pT = proteinTarget(), pNow = proteinLogged();
    const n = nutri(), kT = n.calorieTarget || 2200, kNow = kcalToday();
    const cNow = carbsToday(), fNow = fatToday();
    const cT = n.carbsTarget || 0, fT = n.fatTarget || 0;
    const wT = n.waterTargetMl || 3000, wNow = waterToday();
    return {
      proteinNow: pNow, proteinTarget: pT, proteinPct: pT ? (pNow / pT) * 100 : 0,
      kcalNow: kNow, kcalTarget: kT, kcalPct: kT ? (kNow / kT) * 100 : 0,
      carbsNow: cNow, carbsTarget: cT, carbsPct: cT ? (cNow / cT) * 100 : 0,
      fatNow: fNow, fatTarget: fT, fatPct: fT ? (fNow / fT) * 100 : 0,
      waterNow: wNow, waterTarget: wT, waterPct: wT ? (wNow / wT) * 100 : 0,
      proteinMet: pNow >= pT, waterLow: wNow < wT * 0.5,
    };
  }

  function academicsStatus() {
    const a = acad();
    const open = (a.assignments || []).filter((x) => !x.done && x.due).sort((x, y) => (x.due || "").localeCompare(y.due || ""));
    const nextAsg = open[0] || null;
    const exams = (state.exams || []).filter((e) => e.date && e.date >= todayStr()).sort((x, y) => (x.date || "").localeCompare(y.date || ""));
    const nextExam = exams[0] || null;
    const examDays = nextExam && nextExam.date ? daysUntil(nextExam.date) : null;
    const asgDays = nextAsg && nextAsg.due ? daysUntil(nextAsg.due) : null;
    const subs = a.subjects || [];
    const unitsTotal = subs.reduce((n, s) => n + (s.units || []).length, 0);
    const unitsDone = subs.reduce((n, s) => n + (s.units || []).filter((u) => u.done).length, 0);
    return {
      nextAsg, nextExam, examDays, asgDays,
      dueSoon: open.filter((x) => x.due && x.due <= dateStr(new Date(Date.now() + 3 * 86400000))).length,
      syllabusPct: unitsTotal ? Math.round((unitsDone / unitsTotal) * 100) : 0,
      subjects: subs.length,
    };
  }

  function studyStatus() {
    const acadSt = academicsStatus();
    const topic = dsaTopicToday();
    const curr = curriculumFocus();
    const sess = state.activeStudySession;
    const openAsg = (acad().assignments || []).filter((x) => !x.done);
    return {
      session: sess,
      nextExam: acadSt.nextExam,
      examDays: acadSt.examDays,
      nextAsg: acadSt.nextAsg,
      asgDays: acadSt.asgDays,
      openAsg: openAsg.length,
      syllabusPct: acadSt.syllabusPct,
      dsaTopic: topic.topic,
      dsaDay: topic.day,
      currTopic: curr.current && curr.current.topic ? curr.current.topic.title : null,
      currTrack: curr.current && curr.current.track ? curr.current.track.name : null,
    };
  }

  function journalStats() {
    const dates = Object.keys(state.dailyLog || {}).filter((d) => state.dailyLog[d].journal).sort();
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = dateStr(new Date(Date.now() - i * 86400000));
      if (state.dailyLog[d] && state.dailyLog[d].journal) streak++;
      else if (i > 0) break;
    }
    const moods = Object.keys(state.dailyLog).sort().slice(-14).map((d) => state.dailyLog[d].mood || 0).filter((m) => m > 0);
    const avgMood = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : 0;
    return { streak, entries: dates.length, avgMood: Math.round(avgMood * 10) / 10 };
  }

  function opportunitiesStatus() {
    const opps = state.opportunities || [];
    const dueSoon = opps.filter((o) => o.deadline && o.deadline >= todayStr() && o.deadline <= dateStr(new Date(Date.now() + 7 * 86400000)) && o.status !== "Done" && o.status !== "Dropped");
    const byStatus = {};
    opps.forEach((o) => { byStatus[o.status] = (byStatus[o.status] || 0) + 1; });
    return { total: opps.length, dueSoon: dueSoon.length, dueNext: dueSoon.sort((a, b) => (a.deadline || "").localeCompare(b.deadline || ""))[0] || null, byStatus, applyWeek: opportunityAppliedThisWeek() };
  }

  function dsaWeekByTopic() {
    const week = {};
    (state.dsaLog || []).filter((d) => within7(d.date)).forEach((d) => {
      const t = d.topic || "Other";
      week[t] = (week[t] || 0) + 1;
    });
    return week;
  }

  function goalsStatus() {
    const goals = state.goals || [];
    const sorted = goals.slice().sort((a, b) => (b.priority || 5) - (a.priority || 5));
    const top = sorted[0] || null;
    let overdue = 0;
    goals.forEach((g) => { if (g.deadline && g.deadline < todayStr()) overdue++; });
    const msTotal = goals.reduce((a, g) => a + (g.milestones || []).length, 0);
    const msDone = goals.reduce((a, g) => a + (g.milestones || []).filter((m) => m.done).length, 0);
    return { top, count: goals.length, overdue, msDone, msTotal, pct: msTotal ? (msDone / msTotal) * 100 : 0 };
  }

  function inboxStatus() {
    const inbox = (state.inbox || []).slice();
    return {
      untriaged: inbox.length,
      oldest: inbox.length ? inbox[inbox.length - 1] : null,
      followDue: followUpsDue().length,
    };
  }

  function curriculumFocus() {
    const assigns = currentAssignments();
    const current = assigns.find((a) => a.current && a.current.topic) || null;
    const done = assigns.reduce((a, x) => a + x.doneCount, 0);
    const total = assigns.reduce((a, x) => a + x.total, 0);
    return { assigns, current, tracks: assigns.length, done, total, pct: total ? (done / total) * 100 : 0 };
  }

  function financeStatus() {
    const ym = monthOf();
    const spend = monthSpend(ym);
    const income = monthIncome(ym);
    const budgets = budgetStatus(ym);
    return {
      netWorth: netWorth(), spend, income, net: income - spend,
      budgetsOver: budgets.filter((b) => b.over).length,
      subsDue: subscriptionsDueSoon(14).length,
    };
  }

  function dsaTopicStreak() {
    const topic = dsaTopicToday().topic;
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const d = dateStr(new Date(Date.now() - i * 86400000));
      const hit = (state.dsaLog || []).some((x) => x.date === d && x.topic === topic);
      if (hit) streak++;
      else if (i > 0) break;
    }
    const weekCount = (state.dsaLog || []).filter((x) => within7(x.date) && x.topic === topic).length;
    return { topic, streak, weekCount };
  }

  function ideasStatus() {
    return { ideas: (state.ideas || []).length, think: (state.thinkAbout || []).length, hobbies: (state.activeHobbies || []).length };
  }

  function blockMin(s) {
    if (!s) return null;
    const p = String(s).split(":");
    return (+p[0]) * 60 + (+(p[1] || 0));
  }

  function calendarStatus() {
    const date = todayStr();
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const blocks = blocksOn(date);
    let current = null, next = null;
    blocks.forEach((b) => {
      const a = blockMin(b.start);
      const e = blockMin(b.end) || (a != null ? a + 60 : null);
      if (a == null) return;
      if (nowMin >= a && (e == null || nowMin < e)) current = b;
      else if (a > nowMin && (!next || a < blockMin(next.start))) next = b;
    });
    return { date, blockCount: blocks.length, current, next, nowMin };
  }

  function cseStatus() {
    const c = coding();
    const cf = cfStat(c.cfHandle);
    const lc = lcStat(c.lcUser);
    const cc = ccStat(c.ccHandle);
    const hr = hrStat(c.hrHandle);
    const rows = codingRows();
    const me = rows.find((r) => r.me);
    return {
      cfRating: cf && cf.rating != null ? cf.rating : null,
      cfRank: cf && cf.rank ? cf.rank : null,
      cfSolved: cf && cf.solved != null ? cf.solved : null,
      lcSolved: lc && lc.solved != null ? lc.solved : null,
      ccSolved: cc && cc.solved != null ? cc.solved : null,
      hrSolved: hr && hr.solved != null ? hr.solved : null,
      totalSolved: (cf && cf.solved || 0) + (lc && lc.solved || 0) + (cc && cc.solved || 0) + (hr && hr.solved || 0),
      contestsWeek: (state.contestLog || []).filter((x) => within7(x.date)).length,
      leaderboardRank: me ? rows.indexOf(me) + 1 : null,
      leaderboardSize: rows.length,
      stale: !!(c.lastSync && Date.now() - c.lastSync > 5 * 86400000),
      needsSync: !!(c.cfHandle || c.lcUser) && !c.lastSync,
      hasHandle: !!(c.cfHandle || c.lcUser || c.ccHandle || c.hrHandle),
    };
  }
  const arenaStatus = cseStatus;

  function focusStatus() {
    const cfg = state.focusConfig || { workMin: 25, breakMin: 5, dailyTarget: 100 };
    const today = (state.focusSessions || []).filter((f) => f.date === todayStr());
    const todayMin = today.reduce((a, f) => a + (f.minutes || 0), 0);
    const target = cfg.dailyTarget || 100;
    return {
      todayMin, target, pct: target ? clamp(todayMin / target * 100, 0, 100) : 0,
      sessionsToday: today.length,
      distractions: today.reduce((a, f) => a + (f.distractions || 0), 0),
      timerActive: !!state.activeTimer,
    };
  }

  function reviewStatus() {
    const dueLevels = reviewDueLevels();
    const level = "weekly";
    const m = reviewMetrics(level);
    const ws = dateStr(weekStart());
    const we = dateStr(new Date(weekStart().getTime() + 6 * 86400000));
    const doneThisWeek = (state.reviews || []).some((r) => (r.level || "weekly") === "weekly" && r.date >= ws && r.date <= we);
    const doneToday = (state.reviews || []).some((r) => r.level === "daily" && r.date === todayStr());
    const dow = new Date().getDay();
    const isWeekend = dow === 0 || dow === 6;
    return {
      level, doneThisWeek, doneToday, dueLevels,
      due: dueLevels.includes("weekly") || dueLevels.includes("daily") || dueLevels.includes("yearly"),
      weeklyDue: dueLevels.includes("weekly"),
      dailyDue: dueLevels.includes("daily"),
      yearlyDue: dueLevels.includes("yearly"),
      isWeekend, ...m,
    };
  }

  function reviewDueLevels() {
    const due = [];
    const today = todayStr();
    const d = new Date();
    const dow = d.getDay();
    const ws = dateStr(weekStart());
    const we = dateStr(new Date(weekStart().getTime() + 6 * 86400000));
    const reviews = state.reviews || [];

    const hasDaily = reviews.some((r) => r.level === "daily" && r.date === today);
    if (!hasDaily) due.push("daily");

    const hasWeekly = reviews.some((r) => (r.level || "weekly") === "weekly" && r.date >= ws && r.date <= we);
    if ((dow === 6 || dow === 0) && !hasWeekly) due.push("weekly");

    if (d.getMonth() === 0 && d.getDate() === 1) {
      const y = String(d.getFullYear());
      const hasYearly = reviews.some((r) => r.level === "yearly" && (r.date || "").startsWith(y));
      if (!hasYearly) due.push("yearly");
    }
    return due;
  }

  function matrixStatus() {
    const tasks = (state.customTasks || []).filter((t) => !t.done);
    const untagged = tasks.filter((t) => !t.urgent && !t.important && !t.energy && !t.money).length;
    return {
      total: tasks.length,
      untagged,
      doNow: tasks.filter((t) => t.urgent && t.important).length,
      schedule: tasks.filter((t) => !t.urgent && t.important).length,
      genius: tasks.filter((t) => t.energy === "charging" && t.money === "high").length,
    };
  }

  function horizonStatus() {
    const ms = milestonesSorted();
    const upcoming = upcomingMilestones(30);
    const next = upcoming[0] || null;
    return {
      count: ms.length,
      next,
      daysUntil: next ? daysUntil(next.date) : null,
      hot: ms.filter((m) => milestoneActive(m)).length,
      upcoming: upcoming.length,
    };
  }

  function identityStatus() {
    const sf = self_();
    const ids = sf.identities || [];
    return {
      avg: wheelAverage(),
      count: ids.length,
      integrated: ids.filter((i) => i.status === "integrated").length,
      hasVision: !!(sf.vision && String(sf.vision).trim()),
    };
  }

  function remindersStatus() {
    const due = remindersDueOn(todayStr());
    const undone = due.filter((r) => !reminderDone(r.id));
    return { dueToday: due.length, undone: undone.length, total: (state.reminders || []).length };
  }

  function trackersStatus() {
    const today = todayStr();
    let habitsDue = 0;
    (state.trackers || []).forEach((t) => {
      if (t.type === "habit" && !t.entries[today]) habitsDue++;
    });
    return { count: (state.trackers || []).length, habitsDue };
  }

  function historyStatus() {
    const logged = Object.keys(state.dailyLog || {}).length;
    const clLen = checklist().length || 1;
    let sum = 0, n = 0;
    const d0 = new Date(todayStr());
    for (let i = 13; i >= 0; i--) {
      const ds = dateStr(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - i));
      const log = state.dailyLog[ds];
      if (log) { sum += Object.values(log.checks || {}).filter(Boolean).length; n++; }
    }
    const avg = n ? sum / n : 0;
    return { logged, streak: streak(), consistency14: Math.round(clLen ? (avg / clLen) * 100 : 0) };
  }

  function journalStatus() {
    const js = journalStats();
    const today = todayStr();
    const log = state.dailyLog[today] || {};
    const todayDone = !!(log.journal && String(log.journal).trim());
    return { ...js, todayDone, todayMood: log.mood || 0, dueToday: !todayDone };
  }

  function vaultStatus() {
    const notes = state.notes || [];
    const recent = notes.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0] || null;
    return {
      count: notes.length,
      recent,
      linked: notes.filter((n) => (n.body || "").includes("[[")).length,
    };
  }

  function analyticsStatus() {
    const checkTotal = checklist().length || 1;
    const last14 = [];
    const d0 = new Date(todayStr());
    for (let i = 13; i >= 0; i--) { const dd = new Date(d0); dd.setDate(d0.getDate() - i); last14.push(dateStr(dd)); }
    const days = last14.filter((d) => state.dailyLog[d]);
    const adherence = days.length
      ? Math.round(days.reduce((a, d) => a + Object.values(state.dailyLog[d].checks).filter(Boolean).length, 0) / (days.length * checkTotal) * 100)
      : 0;
    const lvl = levelProgress();
    const rm = reviewMetrics("weekly");
    const focusTotal = Math.round((state.focusSessions || []).reduce((a, f) => a + (f.minutes || 0), 0) / 60);
    return { adherence, level: lvl.level, xp: lvl.xp, streak: streak(), execScore: rm.execScore, focusH: focusTotal };
  }

  function documentsStatus() {
    const docs = state.documents || [];
    const expiring = docs.filter((d) => d.expiry && daysUntil(d.expiry) >= 0 && daysUntil(d.expiry) <= 30);
    const expired = docs.filter((d) => d.expiry && daysUntil(d.expiry) < 0);
    const next = expiring.slice().sort((a, b) => (a.expiry || "").localeCompare(b.expiry || ""))[0] || null;
    return {
      count: docs.length,
      totalMb: Math.round(documentsTotalSize() / (1024 * 1024) * 100) / 100,
      expiring: expiring.length,
      expired: expired.length,
      next,
    };
  }

  function kanbanStatus() {
    const all = state.customTasks || [];
    const doing = all.filter((t) => !t.done && t.kanban === "doing");
    const todo = all.filter((t) => !t.done && (!t.kanban || t.kanban === "todo"));
    const doingCol = (DATA.kanbanCols || []).find((c) => c.id === "doing");
    const wip = doingCol && doingCol.wip != null ? doingCol.wip : 3;
    return { doing: doing.length, todo: todo.length, done: all.filter((t) => t.done || t.kanban === "done").length, wip, overWip: doing.length > wip };
  }

  function peopleStatus() {
    const list = state.people || [];
    const stale = list.filter((p) => {
      if (!p.lastContact) return true;
      return Math.floor((Date.now() - new Date(p.lastContact + "T00:00:00")) / 86400000) > 30;
    });
    return { count: list.length, stale: stale.length, next: stale[0] || null };
  }

  function pipelineStatus() {
    const jobs = state.jobPipeline || [];
    const active = jobs.filter((j) => j.stage !== "Rejected" && j.stage !== "Offer");
    return {
      total: jobs.length,
      active: active.length,
      interviews: jobs.filter((j) => j.stage === "Interview").length,
      offers: jobs.filter((j) => j.stage === "Offer").length,
    };
  }

  function acadUnitById(id) {
    for (const sub of acad().subjects || []) {
      const u = (sub.units || []).find((x) => x.id === id);
      if (u) return Object.assign({}, u, { subjectId: sub.id, title: u.title });
    }
    return null;
  }

  function academicsPathNodes(subjectId) {
    const subs = subjectId ? [subjectById(subjectId)].filter(Boolean) : (acad().subjects || []);
    const nodes = [];
    let i = 0;
    subs.forEach((sub) => {
      (sub.units || []).forEach((u) => {
        nodes.push({
          id: u.id,
          title: u.title,
          icon: u.done ? "✓" : String((i % 9) + 1),
          order: i,
          x: 40 + (i % 8) * 92,
          y: 90 + Math.floor(i / 8) * 68,
          status: u.done ? "mastered" : "available",
          personalNotes: u.personalNotes || "",
          resources: u.resources || [],
          subjectId: sub.id,
        });
        i++;
      });
    });
    return nodes.slice(0, 32);
  }

  function goalsPathNodes() {
    const g = goalsStatus().top;
    if (!g || !(g.milestones || []).length) return [];
    let currentSet = false;
    return g.milestones.map((m, i) => {
      let status = "locked";
      if (m.done) status = "mastered";
      else if (!currentSet) { status = "current"; currentSet = true; }
      return {
        id: m.id,
        title: m.text,
        icon: m.done ? "✓" : String(i + 1),
        order: i,
        x: 40 + i * 92,
        y: 90 + (i % 2) * 64,
        status,
      };
    });
  }

  function curriculumPathNodes() {
    const foc = curriculumFocus();
    const track = (foc.current && foc.current.track) || (state.curriculum?.tracks || [])[0];
    if (!track) return [];
    return trackStatus(track).slice(0, 16).map((r, i) => ({
      id: r.topic.id,
      title: r.topic.title,
      icon: r.status === "done" ? "✓" : String(i + 1),
      order: i,
      x: 40 + i * 92,
      y: 90 + (i % 2) * 64,
      status: r.status === "done" ? "mastered" : r.status === "current" ? "current" : "locked",
    }));
  }

  function resourcesStatus() {
    const list = state.resources || [];
    const loose = list.filter((r) => !r.linkType || !r.linkId);
    const byType = {};
    list.forEach((r) => { byType[r.type] = (byType[r.type] || 0) + 1; });
    return { count: list.length, loose: loose.length, attached: list.length - loose.length, byType };
  }

  function sectionsStatus() {
    const list = state.customSections || [];
    let entries = 0;
    list.forEach((s) => { entries += (s.items || []).length; });
    return { count: list.length, entries, recent: list[list.length - 1] || null };
  }

  function canvasStatus() {
    const c = canvasObj();
    const nodes = c.nodes || [];
    const edges = c.edges || [];
    return { nodes: nodes.length, edges: edges.length, hasContent: nodes.length > 0 };
  }

  function advancePathNode(arr, nodeId) {
    const nodes = arr || [];
    const n = nodes.find((x) => x.id === nodeId);
    if (!n) return;
    n.status = "mastered";
    nodes.forEach((x) => { if (x.status === "current" && x.id !== n.id) x.status = "available"; });
    const next = nodes.filter((x) => x.order > n.order).sort((a, b) => a.order - b.order)[0];
    if (next) {
      nodes.forEach((x) => { if (x.status === "current") x.status = "available"; });
      next.status = "current";
    }
  }

  /* ----- today focus picker (user chooses; curriculum/DSA stay optional) ----- */
  function todayFocusCatalog(date = todayStr()) {
    const log = dayLog(date);
    const opts = [];
    (log.top3 || []).forEach((t, i) => {
      if (t && t.trim()) opts.push({ key: `top3:${i}`, kind: "top3", label: t.trim(), meta: `Top 3 · #${i + 1}`, view: null });
    });
    (state.customTasks || []).filter((t) => !t.done).forEach((t) => {
      opts.push({ key: `task:${t.id}`, kind: "task", label: t.text, meta: t.cat || "Task", view: null });
    });
    (state.goals || []).slice().sort((a, b) => (b.priority || 5) - (a.priority || 5)).forEach((g) => {
      opts.push({ key: `goal:${g.id}`, kind: "goal", label: g.title, meta: `Goal · P${g.priority || 5}`, view: "goals" });
    });
    ensureCustomProjects().forEach((p) => {
      opts.push({ key: `project:${p.id}`, kind: "project", label: p.name, meta: "Project", view: "project" });
    });
    (state.planEntries || []).filter((p) => p.date === date).forEach((p) => {
      opts.push({ key: `plan:${p.id}`, kind: "plan", label: p.label || p.topic || "Planned block", meta: p.track || "Plan", view: "plan" });
    });
    ensureMonthFocus().items.filter((it) => it.text && it.text.trim() && !it.done).forEach((it) => {
      opts.push({ key: `monthFocus:${it.id}`, kind: "monthFocus", label: it.text.trim(), meta: `Month focus · ${prettyMonth(ensureMonthFocus().month)}`, view: null });
    });
    const dsa = dsaTopicToday(date);
    opts.push({ key: "dsa", kind: "dsa", label: dsa.topic, meta: `DSA · ${dsa.day}`, view: "cse" });
    currentAssignments().filter((a) => a.current).forEach((a) => {
      opts.push({
        key: `curriculum:${a.track.id}`,
        kind: "curriculum",
        label: a.current.topic.title,
        meta: `${a.track.icon || ""} ${a.track.name}`.trim(),
        view: "curriculum",
      });
    });
    return opts;
  }

  function resolveTodayFocus(date = todayStr()) {
    const log = dayLog(date);
    const catalog = todayFocusCatalog(date);
    const pick = log.focusKey ? catalog.find((o) => o.key === log.focusKey) : null;
    if (pick) return { ...pick, picked: true };
    const mf = ensureMonthFocus().items.find((it) => it.text && it.text.trim() && !it.done);
    if (mf) return { key: `monthFocus:${mf.id}`, kind: "monthFocus", label: mf.text.trim(), meta: `Month focus · ${prettyMonth(ensureMonthFocus().month)}`, view: null, picked: false };
    const top3 = (log.top3 || []).find((x) => x && x.trim());
    if (top3) return { key: null, kind: "top3", label: top3.trim(), meta: "Top 3 · auto", view: null, picked: false };
    const topGoal = (state.goals || []).slice().sort((a, b) => (b.priority || 5) - (a.priority || 5))[0];
    if (topGoal) return { key: null, kind: "goal", label: topGoal.title, meta: `Goal · P${topGoal.priority || 5}`, view: "goals", picked: false };
    return { key: null, kind: "none", label: "Choose what to focus on today", meta: "Pick from your goals, tasks, DSA, or curriculum below", view: null, picked: false };
  }

  function setTodayFocus(key, date = todayStr()) {
    const log = dayLog(date);
    log.focusKey = key || null;
    save();
  }

  /* ----- supplements — alternate days from anchor date ----- */
  function tabletsDueToday(date = todayStr()) {
    const prof = state.meta.profile || {};
    const name = (prof.tabletName || "").trim();
    if (!name) return { due: false, name: "", taken: false, offDay: true };
    const anchor = prof.tabletAnchor || state.meta.startDate || date;
    const days = Math.floor((new Date(date + "T12:00:00").getTime() - new Date(anchor + "T12:00:00").getTime()) / 86400000);
    const due = days >= 0 && days % 2 === 0;
    const taken = !!(state.dailyLog[date] && state.dailyLog[date].tabletTaken);
    return { due, name, taken, offDay: !due };
  }

  function toggleTabletTaken(date = todayStr()) {
    const log = dayLog(date);
    log.tabletTaken = !log.tabletTaken;
    save();
    return log.tabletTaken;
  }

  return {
    get, update, save, reset, replace, replaceValidated, ready, snapshotCount, loadSnapshotsAsync, saveSnapshotsAsync,
    dayLog, currentWeek, streak, metricCount, proteinTarget, proteinLogged, applyPreset, defaultState,
    checklist, checkMeta, habitStreak, habitTotalDays, documentsTotalSize, mealPlanDay,
    trackStatus, currentAssignments, reseedCurriculum,
    topicHours, topicDone, trackTotalHours, xp, level, levelProgress, search,
    remindersDueOn, reminderDone, blocksOn, timerElapsed, timeTotals, trackerStreak,
    fin, iouTotals, accountBalance, netWorth, txnsInMonth, monthSpend, monthIncome,
    spendByCategory, budgetStatus, bomTotal, bomSpent, financeMonths,
    acad, subjectById, subjectName, syllabusPct, attendancePct, classesByDay,
    coding, cfStat, lcStat, ccStat, hrStat, platformStat, setPlatformStat, codingRows,
    practiceKindMeta, practiceEntries, addPracticeEntry, delPracticeEntry, syncPracticeLogFromLegacy,
    neetcodeProgress, toggleNeetcode,
    openFollowUps, followUpsDue, daysUntil, milestonesSorted, upcomingMilestones,
    milestoneActive, milestonePct, nutri, mealsOn, proteinToday, kcalToday, carbsToday, fatToday, waterToday,
    mealPlanSlot, bodyWeightRecent, bodyWeightTrend,
    sectionById, self_, wheelData, wheelAverage, reviewMetrics, reviewsByLevel,
    canvasObj, pages, pageById, ensureTodayLayout, todayBlocks, fitRoutines, routineById, routineForToday,
    fitnessStats, sessionProgress, sessionSetProgress, parseSetsCount, parseRepsSpec, inferExerciseKind,
    initSessionExercise, normalizeSessionExercise, normalizeFitnessSession, ensureFitnessData,
    exerciseProgressHistory, fitnessWeeklySessionCounts, trackedExerciseOptions, sessionExerciseSummary,
    fridayOfWeek, progressPhotoStatus, progressPhotosRecent,
    coolSpotByDate, coolSpotToday, coolSpotsSorted,
    dsaTopicToday, dsaReSolveDue, opportunityAppliedThisWeek, bodyMetricsStatus,
    strengthPRFields, strengthPRBest, strengthPRRecent, calisthenicsStatus,
    calisthenicsProgram, calisthenicsLevel, setCalisthenicsLevel, calisthenicsWarmupStatus, ensureCalisthenicsRoutine,
    ensureCountRules, countRulesStatus, countRuleAppliesToday, countRuleProgress, bumpCountRule,
    ensureMonthFocus, ensureDailySchedule, ensureWeeklySchedule,
    ensureCodingLanguages, ensureDsaWeekPlan, ensureCustomProjects, projectTaskById, languageById, projectById,
    projectSessionsFor, projectsOverview, allProjectSessions,
    activeProjectId, planEntriesForDate, planEntriesUpcoming, appendSkillSession, skillMinutes, careerHubStatus,
    subscriptionsDueSoon, groomingProgress, experienceOn,
    ensureFlutePath, ensureDsaPath, fluteNodeById, dsaNodeById,
    fluteScheduleForDow, flutePathCurrent, fluteStats, fluteRecordingStatus,
    saturdayOfWeek, dsaStats, dsaSessionProgress, advancePathNode,
    projectStats, nutritionStatus, academicsStatus, studyStatus, journalStats, opportunitiesStatus, dsaWeekByTopic,
    isDueSoon, reminderDotHtml, syncEntityReminder, syncProjectMilestoneReminder, reviewDueLevels,
    goalsStatus, inboxStatus, curriculumFocus, financeStatus, dsaTopicStreak, ideasStatus,
    todayFocusCatalog, resolveTodayFocus, setTodayFocus, tabletsDueToday, toggleTabletTaken,
    calendarStatus, cseStatus, arenaStatus, focusStatus, reviewStatus,
    matrixStatus, horizonStatus, identityStatus, remindersStatus, trackersStatus, historyStatus,
    journalStatus, vaultStatus, analyticsStatus, documentsStatus, kanbanStatus, peopleStatus, pipelineStatus,
    resourcesStatus, sectionsStatus, canvasStatus, goalsPathNodes, curriculumPathNodes,
    acadUnitById, academicsPathNodes, exportPayload, storageStats, refreshFromLocalFiles,
  };
})();
