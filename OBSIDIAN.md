# Using L with Obsidian

There's no live two-way sync (a static local web page can't write to your vault directly), but the app bridges to Obsidian cleanly:

1. **History → "Download .md for Obsidian"** exports your curriculum, tasks, ideas, think-about board, and recent daily logs as a single Markdown file. Drop it into your vault.
2. Use this **Daily Note template** in Obsidian (Settings → Daily notes / Templates) to mirror the dashboard:

```markdown
---
date: {{date:YYYY-MM-DD}}
tags: [daily, lifeos]
---

## Top 3
- [ ]
- [ ]
- [ ]

## Habits
- [ ] Meditate
- [ ] Train / move
- [ ] Protein goal
- [ ] DSA (1 problem)
- [ ] Flute (20 min)
- [ ] No doomscroll
- [ ] Sleep by cutoff

## Idea of the day
>

## Notes
```

3. With the **Dataview** plugin, this query rolls up every open task across daily notes:

````markdown
```dataview
TASK FROM #daily WHERE !completed SORT file.day DESC
```
````

For a true automatic bridge later, a small backend (below) could write Markdown files straight into your vault folder.
