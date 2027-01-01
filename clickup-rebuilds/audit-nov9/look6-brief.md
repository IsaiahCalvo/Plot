# Sixth look pass (build 87d5701e, test site v272, issued 00:58 to 01:02 UTC Nov 10)

Read look-brief.md, look3-brief.md, look4-brief.md and look5-brief.md first: same rules, same form, same owners. Take your look5/<letter>.md, mark each fault FIXED or STILL, look for new ones. Scratch and pictures as before but under look6/.

## New: the "better" test
Until now a job could score EQUAL at best. After the looks verdict, run the nine checks in /mnt/project-files/handoff/beat-schneider.md under 'The "better" test for the look brief' on each job's PDF (links, bookmarks, north arrow and bar scale and key plan, tag search, counts, cones, cable lengths, no text under 4.5 pt at 11x17, title block data the same on every Sheet). SE-011 fails 1, 2, 3, 6, 7 and 9.

A job is BETTER when it is EQUAL on looks and passes all nine. Otherwise give the looks verdict and list which checks fail, with the page. Script what you can (pdfinfo, pdftotext -bbox for font size, mutool or pypdf for bookmarks and link targets) and say which checks you did by eye. Check 1 (links) only counts once PR #206 is in the build the jobs were issued on; if it is not, mark check 1 "not in build".

Known, do not report: one-closet risers that fill a third to 60% of the sheet (they stop at twice size so text stays near Schneider's; agreed). Line weight differences seen only in a low-resolution render: check at 200 dpi before you report one.

PR #229 is in this build (links in the PDF, Typical codes that open their detail Sheet, a bar scale on every scaled plan), so check 1 counts. New since pass five: riser fixes (South Amboy C01 and C02, Mountainside address), tag fixes ("A1+2" with a Legend line for long lists, usual ring on Hillsdale and Davion, Kent tags larger), a System Diagram page for no-riser cloud jobs, and the job-side fixes listed under "Nov 10 look pass 5" in the gap logs (/mnt/project-files/clickup-rebuilds/gaps/). Also known, do not report: YMCA bubbles sit on their symbols on purpose (they hide labels baked into the aerial); South Amboy B01 to B03 are grey because the source picture is. Before you start, check that each job's newest PDF is stamped 00:58 UTC Nov 10 or later. Looks only: change no job. Pictures: look6/img/<letter>-<job-slug>-<n>.png. Report: look6/<letter>.md, with a table: job, looks verdict, the nine checks pass/fail, final verdict (BETTER / EQUAL / WORSE).

## Rulings on the nine checks (all checkers score alike)
- Check 8 covers the drawing field only (plans, schedules, risers, details, notes, legends). The title block's company address lines and property notice do not count. One final verdict per job.
- Check 4: PASS when the tag is found on the plan and in its schedules and the Cable Schedule row names the plan Sheet and the detail. FAIL only where plan tags are in no schedule at all or no row names a Sheet. Report "Camera, AV/Paging, Intrusion, Point schedules have no plan Sheet column; Patching names neither" once as a code fault.
- Check 1: PASS when Drawing List rows, "See ..." notes and schedule detail references open the right Sheet (read link targets from the file). List reference cells that are not links (Board Schedule "A1 (L01)", Enclosure Schedule panel layout cells) once as a code fault.
- See look6/A.md for the form helper A used; match it. Write your report file early and add to it as you go, so a restart loses little.
