# L

My life in one page: tasks, goals, studies, workouts, money, calendar, notes. It runs offline and everything stays on your device.

![The Finance page with sample numbers: net worth, spending, income and a chart by category](docs/finance.png)

It started as a small dashboard and got out of hand. There are 39 sections now. You're not meant to use all of them.

## Run it

Download the repo and open `index.html`. That's the install.

Data is saved in that one browser, so export a backup now and then (**Settings → Export JSON**).

| Want | Do this |
|---|---|
| The same data in two browsers | `npx serve .`, then pick a shared folder in Settings. [How](SYNC.md) |
| A Windows app | `npm install`, then `npm run build`. [How](DESKTOP.md) |
| It on your phone | Host it anywhere static and add it to the home screen. [How](HOSTING.md) |

## The parts I'd show someone

- **Today:** the one screen that matters. Checklist, top three, whatever's due.
- **Curriculum:** give each topic some hours and it works out real dates from how much you study in a week. No AI, just arithmetic.
- **Finance:** accounts, budgets, who owes whom, and parts lists for projects.
- **Trackers:** make your own, as a number, a habit or a note.
- **History:** every day is kept, with a 12-week heatmap.

[All the sections](FEATURES.md)

## What isn't done

- The Android project is only set up. It hasn't been tested on a phone.
- Reminders only fire while the app is open.
- There's no first-run guide, so the first minute is a bit much.

## Code

Plain HTML, CSS and JavaScript, no framework and no build step for the web version. Storage is IndexedDB, and the Windows app is Tauri around the same files. `node tools/test.js` runs the tests.

More: [setup](SETUP.md) · [architecture](ARCHITECTURE.md) · [Obsidian](OBSIDIAN.md) · [status](STATUS.md) · [roadmap](ROADMAP.md) · [changelog](CHANGELOG.md)
