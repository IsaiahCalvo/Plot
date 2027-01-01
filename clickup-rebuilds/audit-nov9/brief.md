# ClickUp audit checker brief (Nov 9)

Goal: Isaiah asked whether Plot can build every ClickUp job "the same, if not better". You check a few rebuilt jobs against their ORIGINAL ClickUp files and say, item by item, where the Plot set is BETTER, MATCHES, or FALLS SHORT. Be concrete and evidence-backed (file + page/row). Never guess.

## Hard rules
- ClickUp is READ-ONLY. Do NOT call any ClickUp tool at all: the originals are already downloaded.
- Do NOT write to /mnt/project-files/clickup-rebuilds/jobs/ (the real jobs). Work only on the audit copies below.
- Do NOT edit the repo, push, or open PRs. You are a read-only checker. Write only your report file.
- /mnt/project-files is a network mount: use trailing slashes on its paths, never search the whole folder, no `pkill`.
- Never print credentials. Never put real job files in any repo.

## Where things are
- Plot CLI (current build, PR #33 branch head aa7e707a): run from /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/w33 as `node bin/plot.mjs <command> ...` with
  `export PLOT_JOBS_ROOT=/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/audit/jobs` (audit copies; editing these is fine for experiments, but report job-side fixes rather than relying on them).
  `node bin/plot.mjs` with no args lists commands. Useful: `sheet list`, `device list`, `typical list/show`, `page render <job> <sheet> --png f.png --dpi 60`, `schedule export <job> bom|cable|camera|... --out x.tsv` (writes into the job folder; .tsv or .xlsx only), `check`, `front show`.
- Fresh issued set of each job (just issued on the current build): `<audit jobs>/<Job>/audit.pdf`; issue warnings in `.../scratchpad/audit/results/<Job>.issue.json`, check output in `<Job>.check.json`.
- Originals: /mnt/project-files/clickup-rebuilds/NN-name/originals/ (Visio .vsdx, PDFs, calculators .xlsx/.xlsm, SOWs, quotes). Read PDFs with pdftotext/pdftoppm, xlsx with python openpyxl (run python with -I), vsdx by unzipping to a new empty dir under your scratch and reading the page XML text.
- Gap log for each job: /mnt/project-files/clickup-rebuilds/gaps/NN-name.md (what was found earlier and what is FIXED/OPEN/NOTE). Shared list: gaps/shared.md. Do not re-report a FIXED item unless you see it is broken again on the current build.
- UX/house rules: /mnt/project-files/plot-ux/interaction-rules.md (only if needed).

## What to compare per job (skip what the original doesn't have)
1. Scope coverage: every device/door/camera/speaker the originals show is in Plot (counts per type, per floor/building). Note any missing or extra.
2. Parts and BOM: Plot's BOM vs the calculator/quote (part numbers, quantities, licenses and term, mounts, power, cable).
3. Sheets: what the original set has (cover, legend, riser, typicals/details, schedules, wall/panel layouts, floor plans, notes) vs Plot's set. Anything the original prints that Plot cannot print is a FALLS SHORT.
4. Drawing quality: look at 2-4 rendered pages per job (PNG at ~60 dpi, then zoom where needed) for clipping, overlaps, blank pages, wrong titles, unreadable tags, notes over plan content.
5. Issue warnings in the results JSON: for each, say whether it is a real job-data gap (job-side fix: give the exact CLI command) or a Plot bug.
6. Open items in the gap log: still open on this build? (re-test where cheap).

## Output
Write ONE markdown report at /mnt/project-files/clickup-rebuilds/audit-nov9/<your-group-letter>.md (create the folder if missing, mkdir -p is fine), then reply with a short summary. Per job:
- Score line: `Job: BETTER n / MATCH n / SHORT n` plus one sentence verdict.
- SHORT items, each: what, evidence, whether job-side (exact command) or Plot code (which area: floor plan, risers, schedules/BOM, typicals/details, wall/panel layouts, cover/front, library/parts), severity (high = a set you could not send; medium; low).
- BETTER items in one short list.
Keep it tight. Re-read your file ~10 s after writing it (network mount).
