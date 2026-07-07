# L — Cloud sync (PocketBase)

Phase 2. Local data stays the source of truth; PocketBase is an optional backup across devices.

## Self-host PocketBase

1. Download from [pocketbase.io](https://pocketbase.io/docs/) (~15 MB binary).
2. Run: `./pocketbase serve` (or `pocketbase.exe serve` on Windows).
3. Open the admin UI (default `http://127.0.0.1:8090/_/`).
4. Create a user account (Settings → sync login in L uses this email/password).

## Collection schema

Create collection **`l_state`** (type: Base):

| Field       | Type | Notes                                      |
|-------------|------|--------------------------------------------|
| `userId`    | Text | PocketBase user id                         |
| `data`      | Text | Full L state — **plaintext JSON or LENC1 ciphertext** |
| `updatedAt` | Text | ISO timestamp for last-write-wins            |

**API rules** (Collections → l_state → API Rules):

- List/View/Create/Update: `@request.auth.id != ""` and `userId = @request.auth.id`
- Delete: optional (off by default)

No extra PocketBase fields are required for encryption. When E2E is on, the `data` field holds a JSON string with format `LENC1` (see below). The server only sees ciphertext.

## Connect L

1. Settings → **Cloud sync**
2. Enter your PocketBase URL (e.g. `https://pb.example.com`)
3. Log in with your PocketBase user
4. Under **Sync encryption**, enter your **encryption passphrase** (separate from PocketBase login) and save
5. **Push** uploads this device; **Pull** replaces local with cloud (confirm dialog)

After login, auth is stored locally and refreshed on app start. Saves auto-push after ~4 seconds when sync is enabled.

## End-to-end encryption (E2E)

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

Legacy installs may still have plaintext JSON in `data`. Pull still works; an audit entry notes `sync.legacy_pull`.

## Conflict model

Last-write-wins per user, with a safety check:

- `meta.stateUpdatedAt` on the device is compared to cloud `updatedAt` on pull.
- If local is newer, L shows a confirm dialog before overwriting.
- Force pull is available after confirmation.

One `l_state` record per user. For single-owner multi-device use this is sufficient.

## Offline queue

Failed pushes are queued in `lifeOS.syncQueue`. On reconnect or when you return to the tab, L retries automatically.

## Audit trail

Sensitive actions are logged locally in `meta.auditLog` (max 200 entries): sync login/logout/push/pull/errors, import/export, reset, lock changes. View in Settings → **Audit log**. This log is **not** uploaded separately — it travels inside your normal state backup/sync.

## Security notes

- Use **HTTPS** in production for PocketBase.
- PocketBase auth token is stored in `localStorage` (`lifeOS.syncAuth`) — same trust model as the rest of L.
- E2E encryption protects payload **at rest on the server**; it does not hide that you are syncing or metadata like `updatedAt`.
- For stronger local locks (Argon2, vault blobs), see **MASTER_PLAN.md** § Security production bar.
