# Control sweep 3 (2026-10-07)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

`scripts/control-sweep.mjs --round 3`, on the built test site at 1440 x 900. Sweep 3 closes sweep 2's three gaps and adds checks for what landed since:

- **Questions get both answers.** When a press opens a question (a `.dialog-backdrop`: Replace's "Keep 3/64"?", Delete's confirm, Duplicate, a paste's review, Issue), the sweep notes it, then starts over once per answer (up to three), presses that answer, and judges what it did (`scripts/lib/control-sweep-answer.mjs`).
- **The view card is drawn over Devices.** The view goes around SW-1-01, ACP-1-01 and IC-1-01 on B01, and the layer boxes tried are those three Devices' Layers.
- **Grid cells get values their column takes.** Every editable cell on the first row, not the first eight. A Tag gets a free tag (C-1-91), a port a number, IP, Subnet and MAC their forms, Unlock on FA flips Yes and No, a Cable a Cable Type the job has, a Date field 10/07/26, and a pick cell (Type, Typical) opens its list and takes another item. Read-only cells are skipped. A refusal in the status line is now its own verdict (**refused**, with the words), and a typed cell that shows something else is **nottaken**.
- **What landed since sweep 2**, checked end to end (`scripts/lib/control-sweep-checks.mjs`, `scripts/lib/control-sweep-turned.mjs`): a marquee, a Device drag, a corner resize and a library drop inside a view turned 30°; Compare on a locked Drawing List after adding a Sheet; a note's Insert page chip, then Issue; the changed cable tags in Issue after a Renumber delete; Unlock on FA: Yes on a fail-secure door; Detach on the cover, Legend and Drawing List; Print this draft. Then the right panels on A01 to A03, G01 to G06, B01, a draft Sheet, a hand wall layout with gear (its closet tie), a locked A01, A02 and an out-of-date A03, and the schedule cards with real values.

Run it: `node scripts/control-sweep.mjs --round 3`. It takes about 2 hours 50 minutes, longer than a background task may run here (2 hours), so run it in two halves:

- `node scripts/control-sweep.mjs --round 3 --only "page tab,device context,issue dialog,locked c01,locked g02,view card,working inside,schedule card"` (about 1 hour 50 minutes)
- `node scripts/control-sweep.mjs --round 3 --only "right panel on a,right panel on g,right panel on b1,what landed"` (about 1 hour)

This run went in three parts (the first stopped at the 2-hour cap after B01's setup). Every try: `sweep-3-run.md`.

## Coverage

970 tries over 32 surfaces; 481 of them issued the set and compared the PDF. 784 did what they say; 72 were off (greyed out) or read-only.

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Compare | A locked Drawing List after you add a Sheet | Red on the new row only | 96 marks went red: every row under the new one, because they had moved. The clouds and strikes were right | Yes. A mark that only moved stays black; 11 marks now, the new row (`page-state-view.ts`, test `compare-mark-new.test.ts`) |
| Lengths (how each cable length rounds) | Cable Schedule page card | The printed lengths follow the pick | The table followed it, but the printed page and the desk kept the old layout: their caches never looked at the pick | Yes. Both caches key on the job's rounding (test `control-sweep-3.test.ts`). The Sample School's runs are whole feet, so its paper reads the same under all three picks |
| Type list | Camera and Door schedule grids | A click on the Type the Device already has keeps it | It cleared the cell and said "CR-1-01 has a Type Plot doesn't know:" | Yes. That click keeps the Type (`schedule-grid.ts`) |
| Ungroup | Right-click menu on a Device in no Group | Greyed out, as on the selection bar | Pressable; it said "That pick is not a Group" | Yes. Off unless the pick is in a Group (`context-menu.ts`) |

## Checked and works

- **Questions, both ways.** Replace… on B01: "Fit and calibrate" changes B01 and the words on G04 and G06 (the plan's scale moves every length); "Keep 3/64" = 1'-0"" changes only B01. Delete… on a page tab: Cancel keeps the Sheet, Delete Sheet removes it. Duplicate…: Cancel and Duplicate. Issue from every right panel: Cancel and Issue PDF.
- **A view turned 30°.** The marquee picks SW-1-01; a drag lands 0 px from the cursor; a corner pull grows the Device (0.250 to 0.426 in); a library block lands 0 px from the click.
- **The view card over Devices.** Hiding the ACP, Intercoms or Switches Layer changes the view on B01's paper. (Hiding Intercoms also changes the drawing commands on other pages, but they render pixel for pixel the same at 40 dpi.)
- **Changed cable tags.** After an issue, deleting C-1-01 with Renumber lists "C-01-02 is now C-01-01 (C-1-01)" and the rest in Issue. A typed Tag keeps the Device's number, so its tags stay (the 2026-10-07 ruling).
- **Fail safe and fail secure.** L01's wording flag shows on every Issue with a Show me; Unlock on FA: Yes on Main Entry's fail-secure A2 door warns in Issue.
- **A note's page chip** prints "See A01" for {sheet:cover}, never the code.
- **Detach** on A01, A02 and A03 prints the same words as before Detach.
- **Print this draft** makes one PDF of the Sheet, marked DRAFT.
- **Drawing List attachments**: a typed name adds an Attached row and a PDF attached to it adds its page to the issued set (23 pages became 24). **The hand layout's closet tie** moves its rack and plywood into that closet on the riser (C01).
- **Grid cells** with real values: every editable cell on the camera, door, patching, access, cable, termination and cable types grids took its value and reached the paper, or refused with a sentence that says why (a Cable Type the job does not have, a Typical not in the job, a Cable Type already in the job).

## Checked and not a bug

- **Offpaper on a locked page or a draft** (Unlock, Lock, typed names, Legend rows on a locked A02, a new attachment on a locked A03, every control on a draft): a locked page prints as you locked it until Update, and a draft never prints. Right.
- **Sort on a one-row table** (the AV Schedule has one intercom) and **sort by a column already in order**: nothing to change.
- **Import with the sweep's own Excel file** is refused with "Plot can't find the … column. Keep the header row the export wrote." Right: the file is not an export.
- **Apply the job's Patching Excel** on the test site says it keeps no job Excel file. The desktop app has one.
- **Copy** on a schedule card failed only because the headless browser had no clipboard. The sweep now grants it.
- **Own Sheet** when the Drawing List is already on its own Sheet, and **Open the … table** links: nothing on paper to change.
- **Detach on G04** (the long Cable Schedule) takes 1.4 s and leaves 2,184 Shapes; the sweep's 30 s wait timed out reading that many controls, not the app.

## Owned by other helpers, not changed here

Bug hunt 13 owns where a door lands (multi-floor). UI audit 14 and 15 own the look. Nothing here touched their files.

## What is left

- **A Termination Enclosure typed that is no panel** (access grid, "ACP-1-01 2"): the cell snaps back to ACP-1-01 with no message, but the job keeps the typed name, so H02 and G01 print a new "ACP 2, No ACP on the plan yet" and the door drops off its board. It should say no panel has that name, or show the typed one. It overlaps bug hunt 13's door landing, so it is left for that work.
- **The fire alarm clash warning** (Unlock on FA: Yes on a fail-secure lock) has no Show me, unlike the warnings beside it.
- **The view card lists all 23 Layers**, even ones with nothing in the view.
- **Paper checks read words and drawing commands**, so a change that only reorders drawing (the Intercoms case above) still counts as a change.
