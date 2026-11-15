# Nov 9 audit: job-side fixer brief

Goal: apply the JOB-SIDE fixes your group's audit report lists (/mnt/project-files/clickup-rebuilds/audit-nov9/<letter>.md), on the REAL jobs, then re-issue each job, so every rebuilt set matches or beats its ClickUp original.

## Hard rules
- ClickUp is READ-ONLY. Do not call any ClickUp tool (originals are already in NN-name/originals/).
- No repo edits, no pushes, no PRs. Code bugs are not yours: list them, the hub routes them.
- Before the first change to a job, back up its .plt to /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/fixbak/<Job>/ (mkdir -p). If a change goes wrong, put the backup back.
- /mnt/project-files is a network mount: trailing slashes, never search the whole folder, no pkill. Re-read a shared file ~10 s after writing.
- Only the jobs in your group. Another fixer owns every other job.
- Every fix must be backed by the originals (calculator, quote, Visio, SOW, plan). Never invent a part, quantity or model. If the sources disagree, or the fix is a design choice (bigger amps, a new closet, which duress line is real, a city name), do NOT change it: list it under "For Isaiah".

## Tools
- CLI: `cd /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/wfix && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs ...` (this build = PR #33 head plus the hub's pending fixes: AC12s whose Location names a closet stay closet gear; Land all lands a door AC12's own CAT6; typed Models reach the BOM for speakers, amps, attenuators, readers and Devices with no Typical). Do not edit files in wfix.
- `node bin/plot.mjs` lists every command. `schedule export` writes into the CURRENT directory when given a bare name: give an absolute --out path under your own scratch dir.
- Re-issue with the job's usual PDF name (the main .pdf already in the job folder, not check/camera/audit files): `job issue "<Job>" --out "<that name>.pdf"`. Then read the warnings: each left over must be explained (real design finding, waits on a code fix, or For Isaiah).
- Look at 2-3 rendered pages you changed (`page render <job> <sheet> --png <abs path> --dpi 60`).

## Output
- Append a "## Nov 9 audit fixes" section to each job's gap log (gaps/NN-name.md): what you changed (commands), the new page count and warnings, what is left and why.
- Reply with a short summary per job: fixed, left (code / For Isaiah), pages, warnings.
