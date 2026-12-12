# Noor-Ul-Iman School, Remote Campus Building, Verkada cameras (ClickUp 86aj24x7j): gaps found rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Noor-Ul-Iman (issued PDF beside the PLT). Work files: ../06-noor-ul-iman/work/.
Originals (2 PDFs, no Visio/Excel/SOW on the task): a one-page survey drawing (8 cameras FCAM-001..008: 1 CD43-E, 1 CD63-E, 6 CM42, legend, plan as a picture) and the architect's vector floor plan (no text layer).
ClickUp calls used: 3 (get_task + 2 downloads).

## What the rebuild has that the original did not
10 pages: Cover (rev 0, basis "Site Survey 6/15/26"), Legend, Drawing List, B01 plan at 3/32" on 11x17 with view cones, home runs on J-hooks to the MDF and 7 notes, D01 Patching, G01 wall layout + 12U rack, G02 Cable Schedule (lengths 15-91 ft), G03 BOM, N01 Camera Schedule (heading, lens, reach, old FCAM tags kept as Old tag), O01 three camera Typicals. Desk opens it clean (no console errors); Issue has no warnings.

## Gaps (status key OPEN / WORKAROUND)
1. FIXED (PR #143) No exterior wall Typical for the Verkada CD63-E (library has only N15, ceiling). WORKAROUND: Duplicate of N16 (CD43-E on ACC-MNT-LBRAC-1) retyped to CD63-E as N3. The L-bracket fit for the CD63-E is my assumption from Verkada's dome mount family; check the Verkada mount guide before ordering.
2. OPEN (bug) `typical wiring` (setTypicalWiring) puts the Typical's hand-typed parts rows back to the old part: after Duplicate + typing row 1 as CD63-E, replacing the wiring brought "CD43-E" back on the parts list. Had to type the rows again after the wiring.
3. FIXED (PR #143) (bug) `pathway edit <job> B01/6 --to none` prints "TO NONE" on the plan instead of taking the closet label off.
4. FIXED (PR #143) Home runs that end at one closet but come in from different directions each print their own "TO MDF", stacked on each other and on the room's name. WORKAROUND: made all eight runs share the last segment into the closet, so one label prints. Plot should print one label per closet end.
5. FIXED (PR #143) A home run drawn to meet another home run (a branch onto a trunk) does not continue to the closet: its length counts only its own line (C-1-08 came out 15 ft, true run 64 ft). WORKAROUND: each run drawn all the way to the closet. Either chain a branch onto the run it meets, or warn that a home run ends short of its closet.
6. FIXED (PR #143) View cones go through walls. The Observe reach of a CM42 (~60 ft) filled the whole building; Identify (13 ft) reads close to the survey's cones. Plot has no walls on a PDF background to stop a cone, so a corridor camera "sees" into classrooms on the print. Ask: clip cones at drawn Walls, or let the designer type a reach.
7. FIXED (PR #143) The View cones Layer starts hidden and the issued B01 then has no cones, though the note and the original survey show them. New camera jobs may want it on by default (or Issue should mention it).
8. NOTE No riser page: Plot's rule is a riser only with 2+ closets. This one-closet remote building would still read better with a riser (8 cameras -> MDF switch -> uplink to the main campus), which Isaiah listed among the things he wants in every rebuild. Question for Isaiah.
9. FIXED (PR #143) Plot picked a 48-port Aruba switch for 8 cameras; set to the 24-port MS130-24P by hand. No 8/16-port PoE switch in the catalog; pick the smallest that fits the port count.
10. FIXED (PR #143) The CD43-E/CD63-E Typicals (N16 family) home to "Ditek Surge Protector in IT Room", but no surge protector lands on the G01 wall layout or the BOM. Either add the Ditek box at the head end when an exterior camera's Typical calls for one, or drop the words.
11. NOTE (same as Davion gap 19) The architect's plan has no text layer, so Locations were typed from reading the drawing.
12. FIXED (PR #143: snap moves Devices with the plan, warns past the Viewport) `sheet scale --snap` on a job left on 11x17 reads the scale on 11x17 paper; a first try at 1/4" made the plan 51 in wide and off the sheet. Fine once you know a Sheet inch is half a paper inch on 11x17, but `sheet scale` could refuse or warn when the scaled plan no longer fits the Viewport.
13. NOTE After `sheet scale` the plan keeps its top-left corner, not its center; moved it with nudgeUnderlay.

## Open facts for Isaiah (not in the ClickUp task)
- Site address of the remote campus building (cover and title blocks leave it blank).
- Which closet holds the switch: the survey shows none. B01 note 6 says to confirm the Closet by Lobby 115B with the school's IT.

## Nov 9 audit fixes (fixer B, wfix build 120dcede)
- `plot front revision Noor-Ul-Iman --edit 0 --put-in C01` (the Drawing List now has an X for C01).
Re-issued `Noor-Ul-Iman School, Remote Campus Building.pdf`: 11 pages, 0 warnings.
Left:
- Code: O01 N2/N3 still read "To Ditek Surge Protector in IT Room" with no surge part in the set (setHome refuses: "A1 is not a lock cable"). The same library text shows on Kent's new N2 (N20).
- Library: BOM "Junction Box (See Note 2)" x2 prints maker and part TBD. The originals name no box.
- For Isaiah: the site address is still blank on the cover.

## Nov 9 look fixes
Backup: scratchpad fixbak/look/Noor-Ul-Iman/.
- B01 plan prints darker: `sheet display B01 --tone color --opacity 55` (was faded; room names and dimensions read now).
- View cones cut to the original's size so they stay in their rooms and on the sheet: `device view C-1-01, C-1-03..08 --reach 7`, `C-1-02 --reach 8` (were 12-16 ft).
- Issued Noor-Ul-Iman School, Remote Campus Building.pdf: 11 pages, warnings 0 -> 0.
- Left: "TO MDF" on the CLOSET label. Taking the closet name off the home runs (`pathway edit --to none`) removes it but raises 8 warnings, so it was put back. Cone colour by model, wall clipping: code. Plan is already centred on its shown part.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- "TO MDF" over the room's "CLOSET" name: the eight home runs now end 0.25 in further west and 0.2 in lower in the closet (`pathway edit Noor-Ul-Iman B01/1..8 --points ...`, last two points 19.95,13.61 / 19.95,13.95 became 19.7,13.61 / 19.7,14.15). The words sit under the name, the name reads.
- Cable Schedule: 7 rows the same, C-1-01 17 -> 19 ft (its run reaches the new end from the east). Total 413 -> 415 ft, still one 500 ft box. (A first try that only dropped the last jog cut the total to 399 ft and changed the order to 400 ft cut length: undone.)
- Issued `Noor-Ul-Iman School, Remote Campus Building.pdf`: 11 pages, 0 warnings. Looked at page 4.
- Left: C-1-01's cone over the east wall dimensions (the camera is on that wall), one pale cone color, thin diagram: source / code.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

- Street address on the cover and title block: SKIPPED. No street address in this gap log (it lists the address as an open question for Isaiah) nor in 06-noor-ul-iman/originals/ (design.pdf, floor-plan.pdf: no street or ZIP in their text) or work/. Not guessed. Job not changed, not re-issued.

## Nov 10 content check (checker B, build a0a755f8 v310)
MATCH, job not changed. design.pdf: 8 cameras (1 CD43-E, 1 CD63-E, 6 CM42); each sits in the room the survey shows; Old tags FCAM-001..008 are on the right cameras in the job (checked by position against the PDF's words). Plot prints the Old tag nowhere (by design), so the issued set does not show the FCAM numbers. Assumed and not in the original: 3-year licenses, closet, patch panel, mounts.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/ (the job's folder). Faults: audit-nov9/look11/spot-B.md.
- No change, not re-issued. Nothing in the spot read is job data the source can settle: "To Ditek Surge Protector in IT Room" is the library Typical's fixed wording (code); Wall Type on the wall cameras and the site address are in no original (no wall material or street in the source text; not guessed); the junction box maker and part stay TBD by design; "TO MDF" over a backdrop word, the tables-only G01 and the N1 note sentence are code.
