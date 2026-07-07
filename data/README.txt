L live data folder
====================

After you choose this folder in Settings → Local data folder:

  l-os-live.json              — updated on every save (~1.5s debounce)
  backups/l-os-backup-YYYY-MM.json   — one archive per calendar month

When you run `npx serve` from the L project root, the app also reads
data/l-os-live.json on startup if it exists (no folder permission needed).

Copy this entire L folder into your Obsidian vault and point the data
folder at vault/L/data for synced, visible JSON backups.
