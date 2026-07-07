# L — Sync & backup

How to keep the same data across browsers, devices, and installs.

---

## Quick pick

| You want… | Use this |
|-----------|----------|
| Chrome + Edge on **same PC**, same calendar/habits | **Shared folder** (§1) — no cloud |
| One native Windows app, no browser tab | **Tauri desktop** — **[DESKTOP.md](DESKTOP.md)** |
| Laptop + phone, automatic everywhere | **PocketBase** (§3) or synced folder in Drive/Dropbox |
| One-time copy | **Export / Import JSON** (§2) |
| Spreadsheet habit log + Drive mirror | **Google Sheets** (§4, optional) |

---

## 1. Shared folder — sync two browsers (recommended)

**No Google account. No cloud server.** Both browsers read/write `l-os-live.json` in a folder you pick. Syncs calendar blocks, habits, tasks, settings — everything.

### Requirements

- **Chrome or Edge** on the same computer
- L opened at **`http://localhost`** — **not** `file://` (folder API needs a secure context)
- The **same folder** chosen in both browsers

### Setup (2 minutes)

1. From the `L` folder:
   ```bash
   npx serve .
   ```
2. Open **`http://localhost:3000`** in browser A and browser B.
3. Create a folder, e.g. `Documents\L-sync` (or use a **Google Drive / OneDrive** synced folder for other PCs later).
4. In **each browser**: **Settings → Sync between browsers → Choose shared folder** → pick that folder.
   - Set up the browser **with your data first**, then the empty one — the second browser **loads the existing file** instead of overwriting it.
5. Done. Edit in one browser; the other picks it up on **Calendar** (~15s, grid-only update) or when you tap **Sync** on **Today**.

### Sync controls

| Control | What it does |
|---------|--------------|
| **Today → Sync** | Force-pull from shared file (use this when in doubt) |
| **Settings → Sync now** | Same force-pull |
| Background (~15s) | Pulls if file is newer; **Calendar week view** updates the grid only (no full page reload) |
| Tab focus | Pulls when you switch back to the tab |
| App load | Pulls if folder is connected |

### Troubleshooting

| Problem | Fix |
|---------|-----|
| "Choose a shared folder first" | Settings → Choose shared folder in **this** browser |
| Empty calendar after setup | Browser with data: make a change (saves file) → other browser: **Sync** |
| Sync does nothing on `file://` | Use `npx serve .` and `http://localhost:3000` |
| Second browser wiped data | Re-pick folder — latest code loads existing file first; restore from Export JSON if needed |

### Implementation notes

- IndexedDB stays a fast local cache; the folder is source of truth when newer.
- Code: `js/local-files.js`, `js/store.js` (`refreshFromLocalFiles`), `js/app.js` (`startBrowserSync`).
- Desktop app uses the same live file via Tauri — see **DESKTOP.md**.

---

## 2. Manual export / import

Works today, fully private, any device.

1. **Settings → Export JSON** → save `l-os-backup-YYYY-MM-DD.json`
2. Other browser/device: sidebar **Import** → pick file

Do this weekly into Obsidian / Dropbox / Drive for file history without a server.

Also: **Settings → Restore latest** rolls back to one of the last 7 on-device snapshots (same browser only).

---

## 3. PocketBase cloud sync

Self-hosted optional backup across devices. See collection schema and E2E encryption below.

### Self-host PocketBase

1. Download from [pocketbase.io](https://pocketbase.io/docs/) (~15 MB binary).
2. Run: `./pocketbase serve` (or `pocketbase.exe serve` on Windows).
3. Open the admin UI (default `http://127.0.0.1:8090/_/`).
4. Create a user account (Settings → sync login in L uses this email/password).

### Collection schema

Create collection **`l_state`** (type: Base):

| Field       | Type | Notes                                      |
|-------------|------|--------------------------------------------|
| `userId`    | Text | PocketBase user id                         |
| `data`      | Text | Full L state — **plaintext JSON or LENC1 ciphertext** |
| `updatedAt` | Text | ISO timestamp for last-write-wins            |

**API rules** (Collections → l_state → API Rules):

- List/View/Create/Update: `@request.auth.id != ""` and `userId = @request.auth.id`
- Delete: optional (off by default)

### Connect L

1. Settings → **Cloud sync (PocketBase)**
2. Enter your PocketBase URL (e.g. `https://pb.example.com`)
3. Log in with your PocketBase user
4. Under **Sync encryption**, enter your **encryption passphrase** (separate from PocketBase login) and save
5. **Push** uploads this device; **Pull** replaces local with cloud (confirm dialog)

After login, auth is stored locally and refreshed on app start. Saves auto-push after ~4 seconds when sync is enabled.

### End-to-end encryption (E2E)

When **Encrypt payload before upload** is enabled (default):

- L encrypts the full state JSON with **AES-256-GCM** before upload.
- Key is derived with **PBKDF2** (120k iterations, SHA-256) from your **encryption passphrase** + a per-device salt stored in `settings.sync.encryptionSalt`.
- Wire format stored in `data`:

```json
{
  "format": "LENC1",
  "v": 1,
  "salt": "<base64>",
  "iv": "<base64>",
  "ct": "<base64 ciphertext>"
}
```

- The encryption passphrase is **session-only** (memory). It is never written to localStorage or PocketBase.
- Use the **same passphrase on every device** that pushes or pulls.
- If you lose the passphrase, the cloud blob is **unrecoverable** — keep a local JSON export as backup.

### Conflict model

Last-write-wins per user, with a safety check:

- `meta.stateUpdatedAt` on the device is compared to cloud `updatedAt` on pull.
- If local is newer, L shows a confirm dialog before overwriting.

### Offline queue

Failed pushes are queued in `lifeOS.syncQueue`. On reconnect or when you return to the tab, L retries automatically.

Code: `js/sync.js`, `js/sync-crypto.js`

---

## 4. Google Sheets sync (optional)

Habit matrix in a spreadsheet + full app mirror as `l-os-sync.json` on Google Drive. Two-way when enabled.

**Setup:**

1. Open your Google Sheet → **Extensions → Apps Script** → paste `tools/google-sheets/Code.gs` → Save
2. Run **`setupSheets`** once → authorize
3. **Deploy → Web app** — Execute as: Me, Access: **Anyone** → copy `/exec` URL
4. L **Settings → Google Sheets sync (optional)** — enable, paste URLs, **Save** → **Sync both ways**

Redeploy the web app after any `Code.gs` update (Manage deployments → Edit → New version).

Code: `js/sheets-sync.js`, `tools/google-sheets/Code.gs`

---

## Audit trail

Sensitive actions are logged locally in `meta.auditLog` (max 200 entries): sync login/logout/push/pull/errors, import/export, reset, lock changes. View in Settings → **Audit log**. This log is **not** uploaded separately — it travels inside your normal state backup/sync.
