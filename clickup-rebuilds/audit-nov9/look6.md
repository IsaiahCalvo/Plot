# Look pass 6 beside Schneider SE-011, with the "better" test (Nov 10, build 87d5701e, v272)

Three checkers, looks only. Detail and pictures: look6/A.md, B.md, C.md, look6/img/. PDFs stamped 01:00 to 01:02 UTC Nov 10. The nine checks are in /mnt/project-files/handoff/beat-schneider.md; SE-011 fails six of them.

**Count: 3 BETTER, 11 EQUAL, 14 WORSE** (pass 5: 0 / 14 / 14). No looks verdict changed since pass 5. Checks 1 (links) and 2 (bookmarks) pass on all 28: about 5,900 links read from the files, none opens the wrong Sheet.

| Job | Looks | Checks that fail | Final |
|---|---|---|---|
| Noor-Ul-Iman | EQUAL | none | BETTER |
| Noor-Ul-Iman Add-on | EQUAL | none | BETTER |
| YMCA Camp Mason | EQUAL | none | BETTER |
| Cape May PD | EQUAL | 6, 8 | EQUAL |
| Saint James | EQUAL | 6 | EQUAL |
| Mountainside Schools | EQUAL | 8 | EQUAL |
| Davion | EQUAL | 6, 8, 9 | EQUAL |
| CPC High Point | EQUAL | 7, 8, 9 | EQUAL |
| Hillsdale GGW | EQUAL | 4, 5, 8 | EQUAL |
| Kent Place | EQUAL | 6, 8 | EQUAL |
| Manchester HS | EQUAL | 3, 4 | EQUAL |
| Maria Varisco | EQUAL | 3, 7 | EQUAL |
| Somerset County ES | EQUAL | 5, 7, 8, 9 | EQUAL |
| Watchung Hills | EQUAL | 7, 8 | EQUAL |
| Englewood Parks | WORSE (close) | none | WORSE |
| River Edge | WORSE (close) | 8 | WORSE |
| Saddle River | WORSE (close) | none | WORSE |
| Specialty Steel | WORSE (close) | 8 | WORSE |
| Avon | WORSE | 4 | WORSE |
| Fort Lee BOE | WORSE | none | WORSE |
| Hazlet Schools | WORSE | 3, 5, 7, 8 | WORSE |
| Calvary Old Bridge | WORSE | 3, 5, 6, 7, 8, 9 | WORSE |
| South Amboy | WORSE | 3, 4, 5, 8 | WORSE |
| St Leos | WORSE | 3, 4, 8, 9 | WORSE |
| Camden Academy | WORSE, missing plan only | 3, 6 | WORSE |
| Cape May Community Center | WORSE, missing plan only | 4, 5, 6, 7 | WORSE |
| Cape May Welcome Center | WORSE, missing plan only | 4, 5, 6, 7 | WORSE |
| Cape May Public Works | WORSE, missing plan only | 4, 5, 6 | WORSE |

## Hub rulings used in this table
- Check 8 is the drawing field only (lead thread's ruling) and is judged at 11x17 as written, so an Arch D set is scaled to 11x17.
- Check 9: a Sheet added at a later revision that prints only its own revision rows passes (per-Sheet history is normal practice). A Sheet with its own site name and address passes. A blank job number passes (lead thread: it prints only when typed).
- Check 7: a blank port cell where the switch is by others passes; a backbone whose length is on the Bill of Materials and whose ends are on the riser passes (YMCA).
- Check 4: passes when the Cable Schedule row names the plan Sheet and the detail; fails only where plan tags are in no schedule.

## What stands between each EQUAL job and BETTER
- **Cones only hidden (job, done after this pass):** Cape May PD, Davion (Layer turned on and re-issued 01:15 UTC). Still to do: Saint James (5 cameras), Kent Place (102).
- **Text under 4.5 pt (code):** "E" and "F" status marks 2.6 to 2.75 pt (Watchung 447 marks, Hillsdale, River Edge, Calvary, Hazlet); riser floor-name superscripts 3.05 to 4.2 pt (PD, CPC, Kent, Watchung, St Leos, Hazlet); detail text 3.71 to 4.44 pt (Davion L01, CPC X03, Kent L01, Somerset L01, Mountainside S07, Specialty Steel V01); the tag range label 4.33 pt (PD, Hillsdale); bar scale and key plan labels and the Patching note 3.46 to 4.33 pt on Arch D sets; key plan Sheet numbers 3.67 pt; South Amboy bubble text 4.24 pt; Kent B02 tags 4.1 pt; "SEE NOTE" markers 4.33 pt.
- **Tags in no schedule (code):** wireless locks (Avon 26, Hillsdale 91 + 2, Manchester 17, South Amboy 91 listed by door number only), St Leos DS-1-01 to 04.
- **Counts (code and job):** Device Count leaves out Devices not in the contract while the Legend counts them (Hazlet 26 against 30, Hillsdale 123 against 143); a Legend row with no Qty (Public Works); a Device with no bubble (Somerset ACP, South Amboy B05 ACP, Calvary EXP).
- **Title block (job and code):** Davion two job names (fixed after this pass); Somerset C01 and C02 print the customer name as the job name; St Leos two job names and two Systems Descriptions; CPC G03 and Calvary G05 print "LENS, no Typical yet".
- **Check 3 (job):** partial plans with no key plan (Calvary B02, Manchester B01, Varisco B02 and B04, South Amboy B05, St Leos B02 to B06); NTS plans with no bar scale (Hazlet B01 to B04, Varisco B04).
- **Check 7 (job data):** cable rows with no length or no end (CPC LDS-01-01, Calvary BB-01-01, Somerset 2 rows, Watchung 4 ZN-06-07 rows, Varisco B04 4 rows, Hazlet no Length column, satellites).

## Looks faults still open
As in look5.md, less what is marked fixed in look6/A.md, B.md, C.md. New this pass: Hillsdale two future-lock bubbles outside the building on B02 (job); Kent B04 backdrop paler than B01 to B03 (job); Davion IDF label under the C-1-12 bubble (code). The 14 WORSE split as before: 4 missing plan only; backdrop only for Avon, Fort Lee, South Amboy, St Leos, Specialty Steel, River Edge, Englewood and now Saddle River; backdrop plus job fixes for Calvary and Hazlet. Englewood, Saddle River and Fort Lee pass all nine checks, so a clean backdrop alone would make them BETTER.

## Code faults on every job, listed once
- Camera, AV/Paging, Intercom, Intrusion and Point schedules have no plan Sheet column; Patching names neither Sheet nor detail.
- Reference cells that are not links: Board, Enclosure and panel schedule cells (fixed in 6f707add, to confirm next pass); key plan Sheet numbers.
