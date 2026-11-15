# Nov 9: second look pass, job-side fixer brief

Goal: fix the JOB-SIDE gaps the second look pass lists for your jobs (look2/A.md, B.md, C.md and the "Job side" list at the foot of look2.md, all under /mnt/project-files/clickup-rebuilds/audit-nov9/), on the real jobs, then re-issue each job you changed. Bar: Schneider's SE-011 package (/mnt/project-files/handoff/schneider-compare-nov9/se-011-pages.png). Code-side gaps are not yours: leave them.

## Hard rules
- ClickUp is READ-ONLY and its daily cap is spent: call no ClickUp tool. Originals are in /mnt/project-files/clickup-rebuilds/NN-name/originals/.
- No repo edits, no pushes, no PRs, no subagents. Only your jobs.
- Before the first change to a job, copy its .plt to /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/fixbak/look2/<Job>/ (mkdir -p). If a change goes wrong, put the backup back.
- /mnt/project-files is a network mount: trailing slashes, never search the whole folder, no pkill, no rm with shell variables in the path.
- Never invent a part, count or model. Never ask Isaiah anything: look it up in the originals, or decide the way a designer would, and log the choice.
- Do not darken or repaint a plan file by hand to change its tone: use `sheet display <job> <sheet|all> --contrast auto` (opacity 100). Aerials and colored zone maps may stay in Color.
- Do not move the Englewood Rink IDF tag (16.2,12.9). Do not touch Hazlet's underlays (plain plans arrive Nov 10).
- Customer sheets never name "Plot".

## Tools
- CLI: `cd /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/w33 && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs ...` (PR #33 head f718e8d). Do not edit files there. `node bin/plot.mjs` lists commands; a command with no arguments prints its usage.
- Useful: `device move <job> <tag> --sheet B01 --to x,y`; tag pins via `plot act`; `sheet notes <job> <sheet> --list | --edit N --text ".."`; `sheet display`; `sheet layer <job> <sheet> "<Layer>" --show|--hide`; `front show`, `front revision`; `sheet title <job> <sheet> --field .. --value ..`; `page render <job> <sheet> --png <abs path> --dpi 60` (36 to 300).
- A backdrop fault (smear, ghost label, watermark, old picture) is fixed by cropping the plan (`sheet plan <job> <sheet> --crop x0,y0,x1,y1`) or by covering nothing: if it cannot be fixed without repainting the picture, leave it and say so.
- Re-issue with the job's main PDF name (the newest .pdf in the folder that is not audit/first/camera): `job issue "<Job>" --out "<that name>.pdf"`. Warnings about {sheet:schedule:zones} or {sheet:schedule:amps} are a known code bug (PR #193): ignore them. Explain any other warning.
- Look at every page you changed after the re-issue.

## Output
Append "## Nov 9 look pass 2 fixes" to each job's gap log (/mnt/project-files/clickup-rebuilds/gaps/NN-name.md): commands, pages, warnings, what is left and why. Reply with one or two lines per job: fixed, left (and why), pages, warnings.
