# Nov 9: design-fix brief (clear real findings the way a designer would)

Goal: each job in your list issues with ZERO warnings, by fixing the design the way an EDC designer would, so the Plot set is better than the ClickUp original. Isaiah's rule: do not ask questions; look it up (originals, gap log, vendor docs on the web), pick the best-supported answer, log it with its source, move on.

## Hard rules
- ClickUp is READ-ONLY: call no ClickUp tool. Originals are in /mnt/project-files/clickup-rebuilds/NN-name/originals/.
- No repo edits, pushes or PRs. A warning only code can clear: leave it and report it.
- Back up each job's .plt first to /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/fixbak/design/<Job>/ (mkdir -p). If a change goes wrong, put the backup back.
- /mnt/project-files is a network mount: trailing slashes on paths, never search the whole folder, no pkill, no rm with shell variables in the path.
- Only the jobs in your list.
- Never invent a part number. Parts come from the job's originals, Plot's library, or the maker's published data (cite the URL in the gap log).

## Tools
- CLI: `cd /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/w33 && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs ...` (PR #33 head with every Nov 9 fix). Do not edit files there. `node bin/plot.mjs` lists commands.
- `schedule export <job> bom --out <ABSOLUTE path under your scratch dir>` (a bare name writes into the cwd).
- Re-issue with the job's main PDF name (the newest .pdf in the job folder that is not a camera/audit/first file): `job issue "<Job>" --out "<name>.pdf"` (bare file name only).
- If Issue then says tags or ports changed since a revision, record one: `front revision "<Job>" --description "Design corrections (Nov 9 audit)" --date 11/09/26 --by IC`, and re-issue. If it says a Sheet is on no recorded revision, run the `--edit N --put-in` command it prints.
- Look at each page you changed: `page render <job> <sheet> --png <abs path> --dpi 60` and read the PNG. New closets, devices and notes must sit on clear paper, not on other content.

## How a designer clears each kind of finding
- Data run over 295 ft (CAT6/5e) or reader run over 250 ft: first check whether an existing nearer closet in the originals can take it (`device set --closet`). If none: add an IDF where the building has a plausible room (storage, mechanical, custodial) near the far devices, with a fiber backbone to the MDF and its own switch (network by others if the original's network is by others), and a door controller there for far doors. If only one or two devices are far and no room exists, use a PoE extender (a real part from maker data) on that run or draw the real route if the estimate is plainly too long (`plot` route commands). Pick what the building and original scope support; say why.
- 70 V zone too long for Bogen's wire chart: split the zone into two or more home-run loops of the same zone area (for example "Building A" / "Building B", or by wing) each on its own amplifier channel; add an amplifier or use spare channels, sized from Bogen's published ratings; use 16/2 (cable U1H) where that alone is enough. Keep total speakers and taps as the original.
- Unplaced device: place it where the originals say; if they say "where requested", put it at the main office / reception desk the plan shows and say so in a plan note.
- "lists X, draws Y" Typical warnings: make the drawing and the row agree with what the original buys (`typical swap-part`, or fix the row). If the library has no such part, keep the original's part number on the row and use the closest library drawing only if the warning clears; else report as code.
- No Drawing Scale on a real, proportional plan: set it from a known dimension (`sheet scale --from --to --length`). A sketch that is not to proportion stays NTS: report it.
- "no port is chosen" on a by-others network: choose the next free port on that switch and add a plan note "port by school IT, confirm at install".
- No closet / no home run for a cable: place the closet tag where the originals or the building's obvious telecom room put it and say so.

## Output
- Append "## Nov 9 design fixes" to each job's gap log (/mnt/project-files/clickup-rebuilds/gaps/NN-name.md): each call, its source, the commands, final pages and warnings.
- Reply with a short per-job summary: fixed (and how), left (code, with the exact warning), pages, warnings.
