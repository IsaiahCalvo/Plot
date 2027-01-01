# Nov 9: look pass brief (Plot's issued set beside the original, page by page)

Goal: for each job in your list, put Plot's issued PDF beside the ClickUp original and list where Plot's page looks WORSE or LESS CLEAR than the original. Looks only: layout, legibility, clutter, overlaps, clipping, empty space, symbol and tag quality, line weights, titles, how a schedule or riser reads. Counts and parts were audited already; do not redo them.

## Hard rules
- Read-only: do not change any job, do not call any ClickUp tool, no repo edits. Write only your own files under /mnt/project-files/clickup-rebuilds/audit-nov9/look/.
- /mnt/project-files is a network mount: trailing slashes, never search the whole folder, no pkill.
- Other helpers are editing some jobs now. First copy each job's main PDF (the newest .pdf in /mnt/project-files/clickup-rebuilds/jobs/<Job>/ that is not a camera/audit/first file) to your scratch dir under /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/look/<your letter>/ and work from the copy.

## Method
- Originals: /mnt/project-files/clickup-rebuilds/NN-name/originals/ (PDF sets, Visio .vsdx, layouts, photos). Render PDF pages with `pdftoppm -r 50 -png` (zoom a region with -x -y -W -H at higher -r when needed). For a .vsdx with no PDF beside it, look for an exported PDF/PNG in ../work/ or the originals folder; if none, compare against what the Visio's page list and text show and say so.
- Compare like with like: cover, legend/notes, each floor plan, riser, schedules, wall/rack/panel layouts, typicals/details. Where the original has no such page, Plot cannot be worse: skip it. Budget: at most 8 Plot pages and 6 original pages per job; pick the ones that matter (always one plan and the cover).
- Be concrete: page number, where on the page, what is wrong, what the original does better. No general praise. If Plot's page is better or equal, say nothing about it.
- For each gap, say whether it is JOB-SIDE (data or placement someone can fix with the CLI: a note box over the plan, a tag on top of another, a title, a missing picture) or CODE-SIDE (how Plot draws: bubble design, riser layout, table style, clipping the layout engine causes), and a severity: high (a set you would not send), medium, low.
- Save 1-3 small proof pictures per job (cropped PNG or JPEG, under 300 KB each, max 1400 px wide) to /mnt/project-files/clickup-rebuilds/audit-nov9/look/img/<job-slug>-<n>.png.

## Output
Write /mnt/project-files/clickup-rebuilds/audit-nov9/look/<your letter>.md: per job a heading, then a table: Page | Where | What looks worse than the original | Side (job/code) | Severity | Picture. End with a "Seen on several jobs" list of the code-side gaps that repeat, most common first. Re-read your file about 10 s after writing it. Reply with a short summary: per job the count of gaps by side and the top three repeating code-side gaps.
