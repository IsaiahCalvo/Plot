# Nov 10: job-side fixes after look pass 5 (build c36fea8d)

Read look2-fix-brief.md in this folder first: same fixer rules (back up each .plt before you touch it, CLI only, never edit a .plt by hand, ClickUp is off limits, never ask the person anything: decide, log the choice in the job's gap log under /mnt/project-files/clickup-rebuilds/gaps/, move on). Backups go to /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/fixbak/look5/<Job>/. CLI: `cd /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/w33 && export PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs && node bin/plot.mjs ...` (run `--help` for a command before you use it). Re-issue a changed job with `bash /tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/sweep/run.sh "<Job>"`. /mnt/project-files is a network mount: trailing slashes, never search the whole folder, no pkill, no rm with shell variables.

Never run `sheet display --tone auto` on South Amboy, Avon or Englewood (their tone is set by hand). Do not change backdrops: plain plans come later.

Fix these (the "Job data, the hub's" line of look5.md; detail and pictures in look5/A.md, B.md, C.md). After each fix, render the page (`page render`) and look at it before you call it done. Skip a fix the CLI cannot do and say why.

1. Saddle River B01: spread the bubbles at the MDF (AMP-1-01 on AMP-1-02 and on the AMP symbols, AMP-1-03 on SPK-1-36, PA-1-01 on "SEE NOTE 5"); move the loose SEE NOTE texts clear.
2. South Amboy: legend names SVR "Equipment" and PIM "Alarm Hub": give them their real names (server; panel interface module).
3. St Leos: ACP-1-01 bubble off CR-1-01.
4. Specialty Steel: VAR-1-02 off HRN-1-06; HRN-1-05 bubble off its symbol.
5. CPC B02: tag or remove the untagged symbol in the MDF room; B01 label boxes twice the size of their words.
6. Calvary B01: cones on the existing cameras too, or none (pick the one that matches the other plan sheets).
7. Avon: Cable Types lists only L6 with no manufacturer and omits A1; floor-3 tags sit in the 2nd Floor band on C01.
8. Cape May Public Works: the outdoor pole camera is named "Fixed camera, interior".
9. Camden B01: a scale printed on a sheet with no plan: clear it (`sheet scale --scale none` if that is what sets it).
10. Hazlet: G01 to G02 draw existing head ends as new plywood boards (mark the walls existing if the scope says the head ends stay); loose "SEE NOTE" texts; PA-1-04 riser box with no line; street address on the cover (from the job's gap log or source files in the job folder, not ClickUp).
11. Englewood: riser boxes with no line ("SW (by others)" on C01, "NS-5AC Radio" on C02).
12. Fort Lee and Kent Place: tags that sit on room names: move them clear (setDeviceTag).
13. YMCA: bubbles that sit on their symbols.

Hand back: per job what you changed, what you skipped and why, and the re-issue line. Write gap log lines as you go, not at the end.
