/* Life OS — Settings (Journal/Vault/Analytics moved to split views) */

/* Goals — moved to views.goals.js */

/* Focus — moved to views.focus.js */

/* Journal — moved to views.journal.js */

/* Vault — moved to views.vault.js */

/* Analytics — moved to views.analytics.js */

/* Calendar — moved to views.calendar.js */

/* ============================ SETTINGS ============================ */
Views.settings = function () {
  const s = Store.get();
  const st = s.settings || {};
  const locks = st.locks || {};
  const storageBackend = (typeof Storage !== "undefined" && Storage.isUsingIndexedDB && Storage.isUsingIndexedDB())
    ? "IndexedDB"
    : (localStorage.getItem("lifeOS.storageMigrated") === "idb" ? "IndexedDB" : "localStorage");
  const lockOpts = (DATA.lockableAreas || []).map((a) =>
    `<option value="${esc(a.id)}">${esc(a.label)}</option>`).join("");
  const secOpts = (s.customSections || []).map((sec) =>
    `<option value="section:${esc(sec.id)}">Section: ${esc(sec.name)}</option>`).join("");
  const activeLocks = Object.keys(locks).filter((k) => locks[k] && locks[k].hash).map((k) => {
    const lbl = (typeof Lock !== "undefined") ? Lock.label(k) : k;
    return `<div class="list-item"><div class="main"><div class="t" style="font-weight:500">${esc(lbl)}</div><div class="d">${esc(k)}</div></div>
      <button class="btn ghost sm" data-action="removeLock" data-lock="${esc(k)}">Remove</button></div>`;
  }).join("");

  return `
  ${C.viewHead("Settings", "Theme, notifications, privacy locks, data export, and backups.")}

  <div class="grid grid-2">
    <div class="card">
      <h2>Appearance</h2>
      <div class="pill-row">
        ${["dark", "matte", "midnight", "oni", "light"].map((t) =>
          `<button class="pill ${st.theme === t || (!st.theme && t === "matte") ? "active" : ""}" data-action="setTheme" data-theme="${t}">${t === "oni" ? "Oni" : t.charAt(0).toUpperCase() + t.slice(1)}</button>`).join("")}
      </div>
      <p class="note" style="margin-top:10px;margin-bottom:0">Oni &mdash; ink black, blood red horns, gold accents. Yokai demon aesthetic.</p>
      <div class="oni-theme-preview" aria-hidden="true">
        <div class="oni-preview-mask"></div>
        <div class="oni-preview-tags"><span class="oni-tag">Ink</span><span class="oni-tag">Crimson</span><span class="oni-tag">Gold</span></div>
      </div>
      <div class="divider"></div>
      <h2>Priority badge colors</h2>
      <div class="row">
        <label class="field" style="margin:0"><span>High</span><input type="color" class="color-swatch" id="colorHigh" value="${esc((st.colors && st.colors.high) || "#fca5a5")}" /></label>
        <label class="field" style="margin:0"><span>Med</span><input type="color" class="color-swatch" id="colorMed" value="${esc((st.colors && st.colors.med) || "#fcd34d")}" /></label>
        <label class="field" style="margin:0"><span>Low</span><input type="color" class="color-swatch" id="colorLow" value="${esc((st.colors && st.colors.low) || "#93c5fd")}" /></label>
        <button class="btn ghost sm shrink" data-action="savePriorityColors">Save</button>
      </div>
      <div class="divider"></div>
      <h2>Currency</h2>
      <div class="row">
        <label class="field" style="margin:0"><span>Symbol used in Finance</span>
          <input type="text" id="currencyInput" data-action="setCurrency" value="${esc((s.finance && s.finance.currency) || "\u20B9")}" maxlength="3" style="width:90px" /></label>
      </div>
      <div class="divider"></div>
      <h2>Experience</h2>
      <p class="note" style="margin-top:0">Motion, sounds, and optional GPU effects. Turn off anytime.</p>
      ${(() => {
        const ex = st.experience || {};
        const row = (key, label) => `<label class="inline-check" style="display:block;margin-top:8px">
          <input type="checkbox" data-action="toggleExperience" data-key="${key}" ${ex[key] !== false ? "checked" : ""} /> ${label}</label>`;
        return row("motion", "Animations & transitions")
          + row("sound", "UI sounds")
          + row("webgl", "GPU backdrop effects (all sections)")
          + row("haptics", "Vibration on mobile")
          + `<label class="inline-check" style="display:block;margin-top:8px">
          <input type="checkbox" data-action="toggleExperienceReduced" ${ex.reducedMotion ? "checked" : ""} /> Reduce motion (force minimal)</label>`;
      })()}
      <div class="divider"></div>
      <h2>Storage</h2>
      <div class="storage-meter" id="storageMeter"><div class="storage-stat"><span class="storage-label">Storage</span><b class="storage-val">...</b></div></div>
      <p class="note">Hot JSON, daily logs, canvas graph, cold log archive, and blob vault are stored separately — keeps saves fast and exports small.</p>
      <div class="divider"></div>
      <h2>Streak recovery</h2>
      <p class="note" style="margin-top:0">Freezes skip one missed day without resetting streak.</p>
      <div class="kpi-mini" style="margin-top:8px"><span>Freezes available:</span> <b>${s.streakFreezes || 0}</b>
        <button class="btn ghost sm" data-action="addFreeze" style="margin-left:8px">+1 freeze</button></div>
    </div>
    <div class="card">
      <h2>Notifications & reminders</h2>
      <p class="note" style="margin-top:0">Browser reminders for your daily check-in (stays on your device).</p>
      <button class="btn ${st.notifications ? "ghost" : ""}" data-action="toggleNotifications" style="margin-top:8px">${st.notifications ? "Disable reminders" : "Enable reminders"}</button>
      <button class="btn ghost sm" data-action="testNotification" style="margin-top:8px">Send test</button>
      <label class="inline-check" style="display:block;margin-top:12px">
        <input type="checkbox" data-action="toggleReviewNudges" ${st.reviewNudges !== false ? "checked" : ""} /> Review nudges (daily, weekend weekly, Jan 1 yearly — repeat until logged)
      </label>
      <div class="divider"></div>
      <h2>Obsidian workflows</h2>
      <p class="note" style="margin-top:0">Link your vault note for each area. Shows an <strong>Obsidian</strong> button in that section.</p>
      <label class="field"><span>Vault name (optional)</span>
        <input type="text" id="obsVault" value="${esc((st.obsidian && st.obsidian.vault) || "")}" placeholder="My Vault" /></label>
      ${["today", "reviews", "finance", "fitness", "cse", "flute", "project", "academics", "journal", "goals"].map((k) =>
        `<label class="field"><span>${k.charAt(0).toUpperCase() + k.slice(1)} workflow</span>
          <input type="text" id="obsWf_${k}" value="${esc((st.obsidian && st.obsidian.workflows && st.obsidian.workflows[k]) || "")}" placeholder="Life/${k}.md" /></label>`).join("")}
      <button class="btn sm" data-action="saveObsidianSettings">Save Obsidian links</button>
      <div class="divider"></div>
      <h2>Data & backup</h2>
      <div class="pill-row">
        <button class="btn ghost sm" data-action="exportData">Export JSON</button>
        <button class="btn ghost sm" data-action="triggerImportBackup">Import JSON</button>
        <button class="btn ghost sm" data-action="exportObsidian">Obsidian .md</button>
        <button class="btn ghost sm" data-action="exportCanvas">Obsidian .canvas</button>
        <button class="btn ghost sm" data-action="copyBackup">Copy JSON</button>
      </div>
      <div class="kpi-mini" style="margin-top:10px"><span>Auto-snapshots:</span> <b>${Store.snapshotCount()}</b> kept on this device
        <button class="btn ghost sm" data-action="restoreSnapshot" style="margin-left:8px">Restore latest</button></div>
      <p class="note">A snapshot is saved automatically once a day (last 7 kept). Import replaces all local data — export first if unsure.</p>
      <div class="kpi-mini" style="margin-top:10px"><span>Storage engine:</span> <b>${esc(storageBackend)}</b></div>
      ${typeof Desktop !== "undefined" && Desktop.isDesktop() ? `
      <div class="divider"></div>
      <h2>Desktop (Tauri)</h2>
      <p class="note" style="margin-top:0">Background reminders run while the app process is alive (minimized or tray). Syncs from your reminders + Today rituals every save.</p>
      <div class="kpi-mini" style="margin-top:8px"><span>Launch at login:</span>
        <label class="inline-check"><input type="checkbox" id="desktopAutostart" ${st.desktopAutostart ? "checked" : ""} /> Start with Windows</label>
      </div>
      <div class="pill-row" style="margin-top:10px">
        <button class="btn ghost sm" data-action="pickBackupFolder">Set backup folder</button>
        <button class="btn ghost sm" data-action="checkForUpdates">Check for updates</button>
      </div>` : ""}
      <div class="divider"></div>
      <h2>P reset pack</h2>
      <p class="note" style="margin-top:0">One-click merge: goals, phone windows, workout blocks, reminders &mdash; keeps your logs.</p>
      <button class="btn ghost sm" data-action="importPreset" data-preset="p-12week-cse">Apply 12-week CSE preset</button>
    </div>
  </div>

  <div class="card" style="margin-top:18px">
    <h2>Sync between browsers</h2>
    <p class="note" style="margin-top:0">No Google account needed. Both browsers read/write <code>l-os-live.json</code> in a folder you pick — calendar, habits, tasks, everything. Click <strong>Sync</strong> on Today (or here) when you want to pull changes.</p>
    <ol class="note" style="margin:8px 0 0 18px;line-height:1.7">
      <li>Create a folder, e.g. <code>Documents\\L-sync</code> (or use a Google Drive / OneDrive folder).</li>
      <li>In <strong>each browser</strong>: click <strong>Choose shared folder</strong> → pick that same folder.</li>
      <li>After editing in one browser, the other updates quietly every ~15s on Calendar (or tap <strong>Sync</strong> anytime).</li>
    </ol>
    ${(() => {
      const lf = typeof LocalFiles !== "undefined" ? LocalFiles.status() : { connected: false, folderLabel: "", supported: false };
      const label = typeof LocalFiles !== "undefined" && LocalFiles.syncStatusLabel ? LocalFiles.syncStatusLabel() : "—";
      return `<div class="kpi-mini" style="margin-top:12px"><span>Status:</span> <b>${esc(label)}</b></div>
      <div class="kpi-mini"><span>Folder:</span> <b>${esc(lf.folderLabel || "Not set")}</b></div>
      <div class="pill-row" style="margin-top:10px">
        <button class="btn sm" data-action="pickDataFolder">Choose shared folder</button>
        <button class="btn sm" data-action="syncFromFolder">Sync now</button>
        <button class="btn ghost sm" data-action="runMonthlyBackupNow">Monthly backup</button>
      </div>`;
    })()}
    <p class="note" style="margin-top:10px">Use Chrome or Edge on the same PC. Open L via <code>http://localhost</code> (run <code>npx serve .</code> in the L folder) — not <code>file://</code>.</p>
  </div>

  <details class="card" style="margin-top:18px">
    <summary style="cursor:pointer;font-weight:600">Google Sheets sync (optional)</summary>
    <div style="margin-top:12px">
    <p class="note" style="margin-top:0"><strong>IndexedDB</strong> keeps things fast on this device. <strong>Google Drive</strong> mirrors your <em>entire app</em> (<code>l-os-sync.json</code> next to your sheet) — calendar blocks, habits, tasks, settings — so any browser with sync enabled shows the same data after a change.</p>
    <p class="note">Flow: <em>pull cloud copy → merge habit sheet edits → push</em>. After editing in browser A, open browser B (or click Sync) — calendar and everything else should match.</p>
    <ol class="note" style="margin:8px 0 0 18px;line-height:1.7">
      <li>Open your Google Sheet → <strong>Extensions → Apps Script</strong> → paste <code>tools/google-sheets/Code.gs</code> → Save.</li>
      <li>Run <code>setupSheets</code> once. <strong>Redeploy</strong> the web app after any script update (Manage deployments → Edit → New version).</li>
      <li>First sync creates <code>l-os-sync.json</code> in your Google Drive folder (full app backup).</li>
      <li><strong>Deploy → Web app</strong> — Execute as: Me, Access: <strong>Anyone</strong> → copy the <code>/exec</code> URL.</li>
      <li>In the sheet <em>Daily Log</em>, use <strong>TRUE</strong> / <strong>FALSE</strong> for habits. Empty cells are ignored on pull.</li>
      <li>Optional: Script property <code>HABIT_SECRET</code> (same value below).</li>
    </ol>
    <label class="inline-check" style="display:block;margin-top:14px">
      <input type="checkbox" id="habitSheetsEnabled" ${(st.habitSheets && st.habitSheets.enabled) ? "checked" : ""} /> Enable Google Sheets sync
    </label>
    <label class="inline-check" style="display:block;margin-top:8px">
      <input type="checkbox" id="habitSheetsTwoWay" ${!st.habitSheets || st.habitSheets.twoWay !== false ? "checked" : ""} /> Two-way sync (pull sheet edits into L, then push)
    </label>
    <label class="inline-check" style="display:block;margin-top:8px">
      <input type="checkbox" id="habitSheetsAuto" ${!st.habitSheets || st.habitSheets.autoSync !== false ? "checked" : ""} /> Auto-sync after each change (~2s)
    </label>
    <label class="inline-check" style="display:block;margin-top:8px">
      <input type="checkbox" id="habitSheetsPullStart" ${!st.habitSheets || st.habitSheets.pullOnStart !== false ? "checked" : ""} /> Pull from sheet when app opens
    </label>
    <label class="field" style="margin-top:12px"><span>Web app URL (ends in /exec)</span>
      <input type="url" id="habitSheetsWebhook" placeholder="https://script.google.com/macros/s/…/exec" value="${esc((st.habitSheets && st.habitSheets.webhookUrl) || "")}" /></label>
    <label class="field"><span>Sheet link (open in browser)</span>
      <input type="url" id="habitSheetsUrl" placeholder="https://docs.google.com/spreadsheets/d/…" value="${esc((st.habitSheets && st.habitSheets.sheetUrl) || "")}" /></label>
    <label class="field"><span>Sync secret (optional — match HABIT_SECRET in Apps Script)</span>
      <input type="password" id="habitSheetsSecret" placeholder="shared secret" value="${esc((st.habitSheets && st.habitSheets.secret) || "")}" autocomplete="new-password" /></label>
    <div class="kpi-mini" style="margin-top:10px"><span>Status:</span> <b>${esc(typeof SheetsSync !== "undefined" ? SheetsSync.statusLabel() : "—")}</b></div>
    <div class="pill-row" style="margin-top:10px">
      <button class="btn sm" data-action="saveHabitSheetsSettings">Save sheet settings</button>
      <button class="btn sm" data-action="syncHabitsSheet">Sync both ways</button>
      <button class="btn ghost sm" data-action="pullHabitsSheet">Pull from sheet</button>
      <button class="btn ghost sm" data-action="pushHabitsSheet">Push to sheet</button>
      <button class="btn ghost sm" data-action="exportHabitsCSV">Download CSV</button>
      <button class="btn ghost sm" data-action="openHabitSheet">Open sheet</button>
    </div>
    </div>
  </details>

  <div class="card" style="margin-top:18px">
    <h2>Cloud sync (PocketBase)</h2>
    <p class="note">Self-host PocketBase. Collection <code>l_state</code>: <code>userId</code> (text), <code>data</code> (text), <code>updatedAt</code> (text). When encryption is on, <code>data</code> is ciphertext &mdash; not readable on the server.</p>
    <div class="row">
      <input type="url" id="syncUrl" placeholder="https://your-pocketbase.example.com" style="flex:1" value="${esc((st.sync && st.sync.url) || "")}" />
      <button class="btn shrink" data-action="saveSyncUrl">Save URL</button>
    </div>
    <div class="row" style="margin-top:8px">
      <input type="email" id="syncEmail" placeholder="Email" style="flex:1" value="${esc((st.sync && st.sync.email) || "")}" />
      <input type="password" id="syncPassword" placeholder="PocketBase password" style="flex:1" />
      <button class="btn shrink" data-action="syncLogin">Log in</button>
    </div>
    <div class="card block-card sync-enc-panel" style="margin-top:14px;padding:14px">
      <h3 style="margin-bottom:10px">Sync encryption (E2E)</h3>
      <label class="setting-check"><input type="checkbox" id="syncEncEnabled" ${(st.sync && st.sync.encryptionEnabled !== false) ? "checked" : ""} /><span>Encrypt payload before upload</span></label>
      <label class="setting-check"><input type="checkbox" id="syncPullOnStart" ${(st.sync && st.sync.pullOnStart) ? "checked" : ""} /><span>Pull from cloud on app start (when logged in)</span></label>
      <label class="field" style="margin-top:10px"><span>Encryption passphrase</span>
        <input type="password" id="syncEncPassphrase" placeholder="Separate from PocketBase login &mdash; required to push/pull" autocomplete="current-password" />
      </label>
      <p class="note" style="margin-top:8px">Passphrase stays in memory only. Same passphrase on every device. Loss = cloud blob is unrecoverable.</p>
      <button class="btn ghost sm" data-action="saveSyncEncryption" style="margin-top:8px">Save encryption settings</button>
    </div>
    <div class="sync-status-row">
      <span class="sync-status-main">Status: <b>${esc((st.sync && st.sync.status) || "offline")}</b></span>
      ${typeof Sync !== "undefined" && Sync.loggedIn ? `<span class="sync-status-chip">logged in</span>` : ""}
      ${st.sync && st.sync.lastSync ? `<span class="sync-status-chip">last sync ${timeAgo(st.sync.lastSync)}</span>` : ""}
      ${st.sync && st.sync.encryptionEnabled !== false ? `<span class="sync-status-chip accent">E2E on</span>` : ""}
    </div>
    <div class="pill-row" style="margin-top:10px">
      <button class="btn ghost sm" data-action="syncPush">Push to cloud</button>
      <button class="btn ghost sm" data-action="syncPull">Pull from cloud</button>
      <button class="btn ghost sm" data-action="syncLogout">Log out</button>
    </div>
    <div class="pill-row" style="margin-top:10px">
      <button class="btn ghost sm" data-action="exportICS">Export .ics calendar</button>
    </div>
    <input type="file" id="icsImportFile" accept=".ics,text/calendar" style="display:none" />
  </div>

  <div class="card" style="margin-top:18px">
    <h2>Audit log</h2>
    <p class="note">Last 200 events on this device &mdash; sync, import, export, locks. Not uploaded separately.</p>
    <div class="list" style="max-height:220px;overflow:auto">${(() => {
      const rows = (typeof Audit !== "undefined") ? Audit.recent(15) : ((s.meta && s.meta.auditLog) || []).slice(0, 15);
      return rows.length ? rows.map((e) => `<div class="list-item"><div class="main"><div class="t">${esc(e.action)}</div><div class="d">${esc(e.detail || "")} <span class="meta-sep">&middot;</span> ${esc(e.at)}</div></div></div>`).join("") : C.empty("No events yet.");
    })()}</div>
  </div>

  <div class="card" style="margin-top:18px">
    <h2>Privacy & password locks</h2>
    <p class="note" style="margin-top:0">Password-protect any section &mdash; Finance, Journal, IOUs, a custom section, or anything else. Passwords are salted SHA-256 hashes stored locally; unlocking lasts until you close the tab or tap <b>Lock all now</b>. This is privacy on a shared device, not bank-grade security.</p>
    <div class="row">
      <label class="field" style="margin:0;flex:1"><span>Section to lock</span>
        <select id="lockTarget"><option value="">&mdash; pick a section &mdash;</option>${lockOpts}${secOpts ? `<optgroup label="Your custom sections">${secOpts}</optgroup>` : ""}</select></label>
      <label class="field" style="margin:0"><span>New password</span><input type="password" id="lockPassword" autocomplete="new-password" /></label>
      <label class="field" style="margin:0"><span>Confirm</span><input type="password" id="lockPassword2" autocomplete="new-password" /></label>
      <button class="btn shrink" data-action="setLockPassword" style="align-self:flex-end">Set password</button>
    </div>
    <div class="pill-row" style="margin-top:12px">
      <button class="btn ghost sm" data-action="lockAllNow">Lock all now</button>
    </div>
    <div class="divider"></div>
    <h3>Active locks</h3>
    <div class="list">${activeLocks || C.empty("No sections locked yet.")}</div>
  </div>

  <div class="card danger-zone" style="margin-top:18px">
    <h2>Danger zone</h2>
    <p class="note" style="margin-top:0">Permanently deletes <strong>all</strong> local data — tasks, logs, photos metadata, everything. Export a backup first.</p>
    <button class="btn ghost sm" data-action="exportData" style="margin-bottom:12px">Export backup first</button>
    <details class="danger-reset-details">
      <summary class="danger-reset-summary">Delete all data…</summary>
      <div style="margin-top:14px">
        <label class="field"><span>Type <strong>DELETE</strong> to enable reset</span>
          <input type="text" id="resetConfirmText" placeholder="DELETE" autocomplete="off" /></label>
        <button class="btn danger sm" id="resetConfirmBtn" data-action="confirmResetAll" disabled style="margin-top:10px">Erase everything</button>
      </div>
    </details>
  </div>
  `;
};

/* Reminders — moved to views.reminders.js */

/* Trackers — moved to views.trackers.js */

/* Arena merged into views.cse.js (Coding) */
