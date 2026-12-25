# Bug hunt 4: fresh eyes, a Verkada job from a blank Project

2026-10-03. Built test site (`npm run site:build`, `python3 -m http.server` in `dist-site`), Chromium at 1440 x 900, mouse and keyboard through Playwright. I played Isaiah opening Plot for the first time with no docs: a small Verkada job (Riverside Dental: 5 cameras, 2 Verkada doors, an access panel, a switch) from New Project to an issued Rev 0 set, then the Sample School issued as Rev 1 with every PDF page read. I read the earlier BUGHUNT logs only after my own pass; nothing below repeats them.

Screenshots are in `bughunt-4/`.

## The run

1. Menu, New Project. Both fields already say "Sample School", the open job. Create fails: "A PLT named Sample School.plt already exists". (`01`, `02`)
2. Typed "Riverside Dental Verkada", Create. B01 opens with Place floor plan. Good.
3. Place floor plan, a 1/4" plan. Plot asks to place it at 3/16" because 1/4" does not fit. Clear. (`03`)
4. Stencil, Camera, five clicks on the plan, Esc. Five tagged cameras and an O01 detail Sheet. The camera is an Axis P3265-LV; there is no Verkada camera in the Stencil or the Typicals library.
5. Typicals, N1. Typed Verkada CD52 over the Axis key row. The detail key changed; the inspector still said "Camera: Axis P3265-LV". (`04`)
6. Card reader, two clicks. They take A6 (Verkada door) and cable L on their own. Good.
7. Closets, Add closet. An MDF with "PP (C6), SW (By Others)" inside. It has no spot on the plan. (`05`)
8. Access panel, one click. It picks a Verkada AC43 for the two doors. Good.
9. Issue. "Systems Description is blank" with Show me (it opens the title block field: good) and five "Not landed" camera cables. (`06`)
10. Show me on a camera cable: the camera is picked but stays off screen. (`07`)
11. Links pane: five rows, each with its own "Land on" picker. Placed a Switch; picked SW-1-01 five times. The pane still said "0 switches". (`08`)
12. Issue PDF: 10 Arch D sheets in about 25 minutes of clicking. Read every page.
   - B01 prints as "Sheet B01" in the Drawing List and title block.
   - G02's rack has "NVR-1, Network Video Recorder for the non-Verkada cameras" on a Verkada job: the CD52 typed in step 5 never reached the gear. (`09`)
   - H01 prints an empty Power Distribution Board Schedule, headers only. (`10`)
   - H01 says ACP-1-01 is in "Conference 110" (where I dropped it); G01 says "MDF".
13. Sample School: Issue (no warnings), Rev 1, 24 pages, read each one. Findings below. (`11` to `13`)

## Bugs

| # | Severity | What | Status |
|---|---|---|---|
| 1 | High | Typing a different camera into a Typical's key (Axis to Verkada CD52) changes only the key. The inspector, the view cone and the rack's NVR rule still read the wiring's Axis part, so a Verkada job prints an NVR "for the non-Verkada cameras". | Fixed |
| 2 | Medium | New Project fills in the open job's folder and name, so the first Create always fails with "already exists". | Fixed |
| 3 | Medium | Issue's Show me on a link problem picks the Device but leaves it off screen. | Fixed |
| 4 | Medium | A new Project's first plan is named "Sheet B01", and that prints in the Drawing List and the title block. Both samples do the same. | Fixed |
| 5 | Low | Links says "0 switches" with a Switch on the plan and cables landed on it. | Fixed |
| 6 | Low | H01 prints an empty Power Distribution Board Schedule on every Verkada job. | Fixed |
| 7 | Low | A camera Typical asks for Ingress, Egress and Fire alarm under "Camera operation". | Fixed |
| 8 | Medium | Sample School riser: the trunk label "(5) L, (1) A1, (1) L2 ..." sits across the vertical branch line. | Left |
| 9 | Medium | Sample School riser and B01: door contacts on reader doors and the motion detector print "Cable not set" and "-- / --" bubbles, and Issue gave no warning. An installer reads that as missing information. | Left |
| 10 | Low | H01 and G01 name the same ACP's location two ways ("Conference 110" and "MDF"). | Left |
| 11 | Low | Legend lists N1 as "Detail, Interior Fixed Mini-Dome": the Typical's default title "Detail" reads as part of the description. | Left |
| 12 | Low | Legend's A1 part number 24130091000 wraps mid-number ("241300910 / 00"). | Left |
| 13 | Low | G02's key numbers skip 2 (1, 3, 4, ...). | Left |

## What changed

- **1, camera key:** `typicalCamera` (`src/document/view-cone-resolve.ts`) now lets the key's camera row win when no key row names the wiring's camera part; a mount, box or kit row never counts as the camera. The rack's NVR rule (`src/document/wall-fields/gear.ts`) asks the same function and also follows a Block's default Typical. After: the inspector says "Verkada CD43", 101°, 58 ft; a CD52 job has no NVR (`15`).
- **2, New Project:** the dialog opens blank. The open job's folder is kept aside and put back on Cancel, because saves write to it (the dialog writes each keystroke into that same field, so typing a folder and cancelling could send the next save to the typed folder; read in the code, not reproduced). After: `14`; Save after Cancel still lands in Sample School.
- **3, Show me:** Issue's link rows zoom to the Device the way the Links pane's Show does (`src/main.ts`).
- **4, sheet name:** a new Project's B01 is "First Floor Plan" (`src/document/new-project.ts`), and the samples name theirs First and Second Floor Plan (`scripts/demo/make-site-jobs.ts`).
- **5, Links count:** Switch Devices not tied to closet equipment count as switches (`linksSummary`).
- **6, H01:** the Power Distribution table is left out when it has no rows (`h01Tables`).
- **7, Typical pane:** Ingress, Egress and Fire alarm show on door and intercom Typicals, or on any Typical that already has words in them (`typical-editor.ts`).
- Tests: `test/bughunt-4.test.ts` (6 tests).

## Left, with a recommendation

- **8, riser trunk label over the branch line:** move the trunk label left of the bus, or start the bus below the label. Needs a look at `riser-draw` spacing; not a one-line fix.
- **9, "Cable not set" and "-- / --" in an issued set:** a door contact or REX on a reader door is covered by the door's composite cable. Recommend: leave those Devices off the riser and print the door's tag in their bubble ("See CR-1-03"), and have Issue warn on any other Device with no cable. Needs Isaiah's ruling on how EDC tags contacts on reader doors.
- **10, ACP location two ways:** use the closet name when the ACP is homed to a closet, the room only when it is not. Ask Isaiah which one the field crew reads.
- **11, "Detail, ..." in the Legend:** print the Subtitle alone when the Title is the kind's default word.
- **12, wrapped part number:** let the Part No. column size to its longest word.
- **13, key numbers skip 2:** the wall layout's rack frame takes 1 and its key starts at 3; renumber per drawing.

## First-use friction

Top five, in the order they cost me time:

1. **Landing camera cables is one picker per cable.** Five cameras meant five "Land on" picks after placing a Switch. Recommend one "Land all on SW-1-01" button, or land a new camera on the closet's switch when there is one. The closet already says it holds a switch ("SW (By Others)"), yet nothing lands there.
2. **No Verkada camera to pick.** The Stencil has one Camera, an Axis P3265-LV. To make a Verkada job I had to find the Typicals pane, open N1 and retype the maker and model. Recommend a Verkada camera Typical in the library (the art and lens facts are already in `camera-catalog.ts`).
3. **A closet has no spot on the plan.** Add closet makes an MDF in a side panel only; the room field shows "1-03" as a placeholder. I could not tell where home runs go.
4. **Hidden title-block fields.** Systems Description and the job number live in Title block mode (double-click the title block). Issue's Show me finds them, which saved me, but a new Project should ask for them once.
5. **Words that need a translator:** "Section O" and "Section C" (the Typicals and Closets panes), "PP (C6), SW (By Others)", "Interim picture from SE-011 Rev2 p.95", "Reference to SEC-N series drawings for mounting type" (N1's default note), a Cable placeholder of "A1, L,D1, (2)E1, --, T...", and "From Block: blank".

Smaller ones:

- Wheel scrolls and Ctrl+wheel zooms, as Visio does, but eight Ctrl+wheel ticks jump from 115% to 553%.
- Ctrl+0 (Fit sheet) does nothing while focus is still in a panel field after a dialog closes; click the plan first.
- Placing a floor plan drops you in Viewport mode with "Done shows what prints". Clear once read, surprising the first time.
- The Closets pane shows "Riser shows" checkboxes right under "One closet: no riser needed".
- Links' summary counts door cables as not landed ("7 cables (5 landed)") although doors land on the nearest ACP by rule.
- Riser groups of one read "(Typ. of 1)". Kept: earlier audits chose Schneider's wording.

## Checks

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 232 files, 2820 tests pass, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built; the fixes above were checked on the rebuilt site.
