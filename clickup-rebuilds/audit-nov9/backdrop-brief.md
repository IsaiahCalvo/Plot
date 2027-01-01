# Nov 10: clean the plan backdrops on the short jobs (build 97f7f1a4, v300)

Aim: each job below is WORSE than the benchmark (Schneider SE-011) only because its plan backdrop is a dirty source picture. Make the backdrop read as a clean drawing, honestly, from the picture we have. Faults per job: look9.md and look9/A.md, B.md, C.md in this folder; each job's gap log is in /mnt/project-files/clickup-rebuilds/gaps/.

Rules
- Ask nobody anything: decide, log under "Nov 10 backdrop clean" in the job's gap log, move on. ClickUp is off limits. Work only in the cloud.
- Never draw text, room names, walls or anything the source does not show. You may remove (marker scribbles, stamps, colour discs, watermarks, grid lines, paper tone, skew), sharpen, raise contrast, and bridge a wall only where both ends line up across one removed mark.
- /mnt/project-files is a network mount: trailing slashes on folders, never search the whole folder, no pkill, no rm with shell variables in a path.
- CLI: `S=/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad; cd $S/w33 && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs ...` (`--help` on any command). Do not run git in w33. Back up each .plt first to $S/fixbak/bg-nov10/<Job>/.
- Find the current plan picture: `sheet list`, `sheet plan --help`, and the job's source folder under /mnt/project-files/clickup-rebuilds/<NN-job>/. Build the cleaned file beside it with a new name (never overwrite a source). Keep the same page size and pixel size so `sheet plan <job> <sheet> --file <pdf>` keeps the plan box, crop and scale. That command resets the display: set it again with `sheet display <job> <sheets> --tone color|... --contrast N --opacity N` (read the old values first with sheet list or the .plt). Never use `--tone auto` on Avon, Englewood or South Amboy.
- Devices must not move: compare Device spots before and after.
- After each change render the Sheet (`page render`, or re-issue and pdftoppm) and look at it at full size. If the cleaned picture is not clearly better, put the backup back and say so. A job where nothing honest helps is a fine answer: say why in one line.
- Re-issue each changed job: `bash $S/sweep/run.sh "<Job>"`, then `node bin/plot.mjs job check "<Job>"` must still pass where it passed.
- The South Amboy scripts are a worked example: /mnt/project-files/clickup-rebuilds/20-south-amboy/work/build_bg4.py.

Hand back (under 300 words): per job what changed, the new file, before/after picture paths, what is still wrong, the re-issue line. Write gap log lines as you go.
