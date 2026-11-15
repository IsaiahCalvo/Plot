# Nov 9: look-fix brief (fix the JOB-SIDE look gaps on the real jobs)

Goal: for each job in your list, fix every gap marked job-side (or mixed, the job part) in the look report (/mnt/project-files/clickup-rebuilds/audit-nov9/look/A.md or B.md, pictures in look/img/), so the Plot page reads at least as clearly as the original. Leave code-side gaps alone.

## Hard rules
- ClickUp is READ-ONLY: call no ClickUp tool. Originals: /mnt/project-files/clickup-rebuilds/NN-name/originals/ and ../work/.
- No repo edits, pushes or PRs.
- Back up each job's .plt first to /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/fixbak/look/<Job>/ (mkdir -p). If a change goes wrong, put the backup back.
- /mnt/project-files is a network mount: trailing slashes, never search the whole folder, no pkill, no rm with shell variables in the path.
- Only your jobs. Do not change device counts, parts, Typicals or cables: this pass moves and cleans, it does not redesign.
- Do not ask questions: decide, log it, move on.

## Tools
- CLI: `cd /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/w33 && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs ...`. Do not edit files there. `node bin/plot.mjs` lists commands (sheet plan / crop / display, notes, closet spot, device move, tag and frame moves, front, sheet title).
- Render before and after: `page render <job> <sheet> --png <abs path under your scratch> --dpi 60` and READ the PNG. A fix counts only when the picture shows it.
- Re-issue with the job's main PDF name (newest .pdf in the job folder that is not a camera/audit/first file; bare file name): `job issue "<Job>" --out "<name>.pdf"`. Warnings must not go up. If Issue says tags changed since a revision, record one (`front revision "<Job>" --description "Drawing clean-up (Nov 9 look pass)" --date 11/09/26 --by IC`); if it says a Sheet is on no recorded revision, run the `--put-in` command it prints.

## The usual job-side fixes
- Note box on top of the plan: move the Notes frame to clear paper (a margin or blank corner), or shrink / re-crop the plan to make room.
- MDF/IDF label or "TO MDF" over devices or room names: move the closet spot or its tag to clear paper nearby.
- Plan fills half the sheet or runs into the border: re-place or re-crop it at the largest standard scale that fits with a clear margin (`sheet plan --crop`, `--scale`, `--fit`). Devices must stay on their spots (check a few after).
- Plan too pale or grey-washed: `sheet display <job> <sheet|all> --tone ... --opacity ...` until room names read but devices still stand out.
- Plan damaged by clean-up (smears, erased room numbers, leftover icons): rebuild the backdrop from the original file with a cleaner method (work in your scratch dir with Python/PIL; cover old icons with the local background color, keep room names), then place it again at the SAME size and spot so devices do not move. If you cannot do better than what is there, leave it and say so.
- Missing view cones: turn them on / aim cameras the way the original's cones point, where the original shows them.
- Plan turned so room names read sideways: rotate the plan (`sheet rotate`), which carries the devices.
- Empty cover date/revision, legend Symbols column, revision table: fill from the job's data.

## Output
- Append "## Nov 9 look fixes" to each job's gap log (/mnt/project-files/clickup-rebuilds/gaps/NN-name.md): what changed, commands, what was left and why.
- Reply with a short per-job summary: fixed, left (and why), pages, warnings before and after.
