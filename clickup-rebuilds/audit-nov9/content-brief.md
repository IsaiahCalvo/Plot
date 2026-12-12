# Nov 10: content check of the rebuilt jobs against their originals (build a0a755f8, v310)

Aim: looks are judged elsewhere. Here, check that what each issued set SAYS matches the job's originals already on hand. No ClickUp (its daily cap is spent; never write there in any case). Work only in the cloud. Ask nobody anything: decide, log, move on.

Where things are
- Issued set: newest PDF in /mnt/project-files/clickup-rebuilds/jobs/<Job>/. Job file: the .plt beside it.
- Originals: the job's source folder under /mnt/project-files/clickup-rebuilds/ (NN-name; README.md there lists every job, its folder and ClickUp task). Scope of work, calculator or BOM Excels, Visio or design PDFs, floor plans, survey exports.
- Gap log: /mnt/project-files/clickup-rebuilds/gaps/NN-job.md. Read it first: it records choices already made on purpose (ASSUMED lines, hub decisions, Nov 9 audit fixes in audit-nov9/A.md to E.md). A logged choice is not a mismatch unless the original plainly says otherwise.
- /mnt/project-files is a network mount: trailing slashes on folders, never search the whole folder, no pkill, no rm with shell variables in a path.

Check, per job, issued set against originals
1. Device counts by type (cameras, readers or doors, intercoms, speakers, strobes, sensors, panels, switches, licenses).
2. Models and part numbers (Device Count, Bill of Materials, schedules, Legend).
3. Door, camera and room names and locations; old tags where the original numbers them.
4. Closets: names, rooms, what is in each (panels, switches, patch panels, power, UPS).
5. Cable types per Device kind; backbones.
6. Panel contents: boards per panel, readers per board, power supplies, batteries.
7. Scope statements on the cover and notes against the scope of work (what is by others, existing, future).
The rebuild may hold MORE than the original (typicals, schedules, risers); more is fine. Wrong or missing is the fault.

When the rebuild is wrong and the original is clear, fix the job data yourself
- CLI only: `S=/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad; cd $S/w33 && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs <command> --help`. Do not run git there. The `plot` skill describes the commands.
- Back up the .plt first to $S/fixbak/content/<Job>/. Only use values the originals give: never make up a length, model, name or count. If the original is unclear, list it as OPEN and do not change the job.
- Never move a Device on a plan unless the original shows it elsewhere. Never touch backdrops or display settings.
- After fixes re-issue: `bash $S/sweep/run.sh "<Job>"`, then `node bin/plot.mjs job check "<Job>"` must still pass. Explain any new warning.
- Log each fix under "Nov 10 content check" in the job's gap log, with the source file and place that proves it.
- Touch only your own jobs; other helpers work on other jobs in the same folder.

Report: /mnt/project-files/clickup-rebuilds/audit-nov9/content-check/<letter>.md, written early and added to. Per job: MATCH or the list of mismatches, each with: what the set says, what the original says (file and place), and FIXED / OPEN (why) / CODE (a Plot fault the job data cannot fix). Hand back in under 400 words: per job one line, then code faults, then open items.
