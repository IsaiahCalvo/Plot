# Bughunt 2: today's tools, coverage, trace, symbols and school systems

2026-10-02, on `claude/gallant-brahmagupta-12ilw6`. Same method as `BUGHUNT-1.md`, aimed at what was built today.

- **Test site** (`npm run site:build`, `python3 -m http.server` in `dist-site`), Chromium at 1440 x 900 through Playwright, with one browser profile kept between steps so saves and reloads were real: Tool sets and per-tool paint, Pathway Line, Arc and Freehand (Esc mid-route, Enter, undo, redo), Symbol set EDC color and Line (undo, redo), Rotation with bad values, Trace outline on the site plan, the closet card's Switches pick (undo, reload).
- **A school built with `plot`** on a throwaway jobs root, the way an estimator would: two floors, MDF and IDF 2 (Meraki in the MDF), Verkada doors, an intercom, cameras, an access point, a LENS IP head end with 8 strobes and 3 buttons, a paging adapter, an amplifier and 6 speakers, a master clock and 5 clocks. `plot check`, then Issue to an 18-page PDF, read page by page (`pdftoppm`, 60 to 200 dpi).
- **The Sample School** issued again after each fix (23 pages).

Screenshots: `bughunt-2/`. Tests: `test/bughunt-2.test.ts` (one per fix), and `test/bughunt-1-left.test.ts` now holds both samples to zero set warnings.

**Count:** 22 bugs. High 2, Medium 12, Low 8. All fixed: 14 in the hunt (finding 2 holds five), then the 8 it left (findings 12 to 17) on its recommendations. No console errors or page errors in any browser step.

## Fixed

### 1. A wall layout's Incoming Cables missed or doubled strobe runs (High)
- Steps: LENS IP head end in the MDF, strobes on floors 1 and 2, IDF 2 upstairs. Issue, read the wall layouts.
- Was: each closet counted the S1 runs of the Devices homed to it. IDF 2 listed "(2) S1" that never end there; the MDF, where the cabinet is, listed only its own floor's.
- Now: every strobe and wired LENS input run counts at the LENS cabinet's closet ("(8) S1" in the MDF) and leaves the closets it passes. `lensRuns` in `src/document/wall-fields/gear.ts`.
- Shot: `01-after-mdf-incoming-cables.png`.

### 2. Both sample jobs issued with spec-fact warnings (High)
- Steps: `?reset`, Issue. "No mounting height", "No voltage" and five more lines for ACPs, switches, door contacts, the push button, the motion, the intercom, every card reader and every access point.
- Decided per kind:
  - **ACP and switch:** the check was wrong. Their facts print on the panel layout and the rack elevation (H and G), not on a device row. Skipped.
  - **Door contact (and any door part):** the check was wrong when the door's Typical draws that part. A1 draws the contact, so the contact beside an A1 reader is covered. A contact whose door's Typical has none is still listed.
  - **Card reader and access point voltage:** the check was wrong. It read only the part's label, not its product ("OSDP card reader, +24 VDC") or its terminal words ("E0 (PoE)").
  - **Motion, push button, intercom:** the sample was wrong; they had no Typical anywhere. The main entry is now A5 (strike and REX motion) with the motion as its REX inside the door; the intercom is A9; the push button, which no non-Verkada library Typical draws, is gone.
- Found on the way, all fixed:
  - **An intercom on a door Typical was no door.** A9's IC-1-01 never reached the panel layout, so its five cables read "Not landed". It is now a door, its own controller (`jobDoors`, `src/document/panel-layout/doors.ts`).
  - **One Verkada intercom turned a Mercury panel Verkada.** It now never decides the panel's family (`buildPanel`).
  - **An "e.g. Verkada AD34" example made A5 a Verkada door.** H02 drew an AC43 for the Mercury school. Examples in parentheses no longer name the maker (`familyOfDoors`).
  - **The sample landed lock and REX cables on switch ports.** Only data cables land on a switch now (`landOnSwitches`).
- Both samples issue with no warning of any kind.

### 3. A9's detail printed one label on two cables (Medium)
- Steps: copy A9, render it (`plot typical render`), or Issue a job with an intercom door.
- Was: the label rule set every cable's tail, so A1 data and E1 trigger both printed IC-D-xx-yy, and L2 and E2 both REX-D-xx-yy. Issue said "2 cables are tagged IC-D-01-01".
- Now: the rule sets the tail the labels share; a label made different on purpose keeps it (IC-xx-yy, REX-P-xx-yy). The schedules' cable tags read the same way (`labelUnderRule`, `src/document/typical-gen-input.ts`). A changed rule ("CR-310-xx") still changes every A1 label.
- Shot: `04-a9-labels-and-flush-row.png` (before).

### 4. The intercom's keyed row ignored the surface box (Medium)
- Steps: A9, terminal editor, mount the intercom on its surface box. Render.
- Was: the drawing moved the intercom out, but the keyed row still said "flush on a double-gang back box". The library row and the note said "flush"; the drawing draws semi-flush.
- Now: the row follows the choice ("on its surface box"), and the library says semi-flush (`rowWithMount`, `src/document/typical-gen/intercom-mount.ts`).

### 5. Trace showed Polygon's navy paint while it drew black (Medium)
- Steps: site plan (B02), Underlay, Trace outline. Read Next shape.
- Was: Navy, 0.015 in, and "Save Polygon to this set", while the outline drew black at 0.03 in. The dock's click turned Trace off before the panel painted.
- Now: Next shape says "Black, 0.03 in. Trace draws the outline in black. Polygon keeps its own color for your other shapes." A plain dock click still gives Polygon its own paint (`armTraceOnNextTool`, `src/sheet/draw-ui.ts`).
- Shots: `05-trace-next-shape-navy.png`, after `05-after-trace-next-shape.png`.

### 6. The Legend's Device Labeling printed codes as their own meaning (Medium)
- Steps: a job with speakers, strobes, clocks, a LENS button. Issue, read A02.
- Was: "SPK SPK", "AMP AMP", "PA PA", "LDB LDB", "ST-E ST-E", "CW CW", "MC MC". Bughunt 1 fixed the Symbols and Abbreviations, not this list.
- Now: "SPK Speaker", "CW Wireless Clock", the same names as the Symbols rows (`labeling`, `src/document/front-data.ts`).
- Shot: `02-legend-labeling-codes.png` (before).

### 7. "Strobe, exterior" beside "Interior Strobe" (Low)
- Same Legend. The exterior strobe's row now reads "Exterior Strobe".

### 8. The LENS check let CAT6 run to 328 ft (Medium)
- Was: an IP lockdown button failed only past 328 ft, while the max-run warning and the pole rulings stop CAT6 at 295 ft. X1's note told the installer 328 ft too.
- Now: 295 ft in the check and in X1's note ("the 328 ft (100 m) channel less the patch cords").

### 9. LENS output message said its limit three times (Low)
- Was: "output 1 carries 3.2 A of strobes; each IP-1522LR relay (3 A) on a D-1384 3 A fuse takes 3 A."
- Now: "LENS-1-01 output 1 carries 3.2 A of strobes, over its 3 A limit (IP-1522LR relay and D-1384 fuse). Spread the strobes or add an expansion."

### 10. Checker steps printed "( Red)" (Low)
- `plot check` on X5: "Power supply + ( Red)". An in-cabinet wire has no cable code. Now "(Red)" (`addConductor`, `src/document/circuit/netlist.ts`).

### 11. Checked: Meraki pick, rotation, symbol set, paint (no bug)
- Closet card Switches: Cisco Meraki, toast, undo back to Aruba, survives reload. Wall layout keys the MS130.
- Rotation: "abc" refused in plain words; -45 is 315°; 400 is 40°.
- Symbol set Line repaints at once; undo and redo walk it.
- Line set to red stays red; Rectangle keeps navy; a saved "Line · Red" draws red; the same tool twice is refused ("… already has this tool").
- Arc pathway lies on its circle (32 points); Freehand lands; Esc mid-route drops the route, as Line does; Enter, undo, redo work.

## Left, then fixed the same day on the recommendations

Each finding keeps what was seen; "Now" says what Plot does. Tests: `test/bughunt-2-left.test.ts` (15). The plan school was built again with `plot` and issued (17 pages), the pages read at 40 to 150 dpi.

### 12. The riser draws closet gear as field Devices (Medium)
- Steps: the plan school. C01.
- Seen: "To LENS IP (Typ. of 1): LENS-1-01 — Cable not set", "To Paging: AMP-1-01 — Cable not set", PA-1-01 and MC-1-01 as field branches. The LENS cabinet, amplifier, paging adapter and master clock sit in the MDF; the riser already draws a LENS IP and an AMP box there. Lockdown buttons group as "To LENS IP".
- Recommendation: treat the LENS head end and expansion, AMP, PA and MC as head ends on the riser (`isHeadEnd` in `closet-homes.ts` or a riser-only list), and name the button group "To Lockdown Buttons".
- Shot: `06-riser-head-ends-as-field.png`.
- Now: the LENS head end and expansions, AMP, PA and MC are head ends in their closet (`systemHead`, `closet-homes.ts`). The strobes' box reads "LENS IP / LENS-1-01", the speakers' box "AMP-1-01"; PA-1-01 and MC-1-01 hang off the patch panel with their own codes; door runs still leave from the ACP, not from the PA. The buttons read "To Lockdown Buttons (Typ. of 2)", A1 (Typ.). IP buttons stay on their closet's switch: X1 says "To PoE Switch, Own Port", and EDC's rule is a dedicated PoE CAT6 (lens-design.md); wired Stoppers (S codes) run to the LENS cabinet, as strobes do. After: `12-after-riser-head-ends.png`.

### 13. Every closet with speakers gets its own amplifier (Medium)
- Seen: IDF 2's wall layout adds AMP-2-01 (TPU60B) and UTI-2-01 for two speakers, though the plan's one AMP-1-01 in the MDF feeds the zone. Same shape as fix 1, for paging.
- Recommendation: home a speaker line to the closet of the AMP whose Zone names the speaker's zone, as the LENS cabinet now does, and add a closet amplifier only for zones no AMP feeds.
- Now: that is the rule (`gear-model/paging-feeds.ts`, `zoneFeeds` in `paging-zones.ts`). With the speakers in zone "1 Halls" and AMP-1-01's Zone "1", IDF 2 has no amplifier and no U1 runs; the MDF's AMP-1-01 lands all six speakers. Speakers no AMP feeds still get UTI and AMP in their closet. The riser's IDF box says "To AMP-1-01 (MDF)". The PA's own U1 is no speaker. After: `13-after-one-amp-uti-tag.png`.

### 14. One long cable list blows up every bubble on the Sheet (Medium)
- Seen: A9's intercom takes "A1,L2,L3,L4,E1,E2". The bubble size is shared per Sheet, so every bubble on B01 grew to about 1.4 in, and the list still touches the circle.
- Recommendation: print a door's cables as its composite code (L, as the readers do), or let one bubble shrink its words, not grow the whole Sheet.
- Shot: `07-bubble-long-cable-list.png`.
- Now: a bubble prints at most three codes, as the longest library defaults do ("A1,U1,U3", "L,D1,E1"). A longer list prints its door parts as the composite, so A9's intercom reads "A1,L" and B01's bubbles keep their size; anything still long keeps two codes and counts the rest ("N1,A1+2"). The Device Schedule and cable schedule keep every code (`compactCableText`, `tag-bubble.ts`). After: `14-after-bubble-compact.png`.

### 15. V17 prints at about half size (Medium)
- Seen: the paging wall cabinet's head-end wiring is wide, so the whole column, key and notes shrink to about 5 pt on Arch D.
- Recommendation: give V17 the full Sheet width (one detail per Sheet), as wide risers get.
- Shot: `08-v17-small-print.png`.
- Now: a generated Typical that would print under 70% of its whole-Sheet size in a column gets a Sheet of its own, one column wide (`needsFullSheet`, `detail-sheets.ts`). V17 prints on V02 at the size other paging details print; M6 and M7 follow the same rule. A saved job lays its detail Sheets out again on open, so V17 never drops off an old V01. After: `15-after-v17-full-sheet.png`.

### 16. The UTI's tag prints under its box (Low)
- Seen: on the wall layouts the UTI box is too short for its tag, so "UTI-2-01 UTI1" sits below the box, near the AMP's.
- Recommendation: draw a tag outside the box only when there is room; else above it.
- Shot: `10-uti-tag-below-box.png`.
- Now: a short box's words go beside it on the right when its column has the room, clear of the nipples; else under it, with the room packing leaves sized to the words (`draw-wall.ts`). A short box whose words fit inside (the AC12) puts its key under them, not on them. After: `13-after-one-amp-uti-tag.png`.

### 17. Small words (Low)
- Verkada door terminations read "12V+ (AUX; AC12: 12V Out +)" on an AC43: the terminal name covers both boards. Recommendation: name the terminal per board when the panel is known.
- The Blocks panel opens on a first visit to G and H Sheets, where nothing can be placed. Recommendation: open it only on plan Sheets.
- Coverage: "Its reach is 60 ft." after naming a lock and a gateway; "WAP-1-01 reaches 60 ft." says whose.
- Now: terminations name the board's own terminal once the panel is known: "12V+ (AUX)" on an AC42 or AC43, "12V+ (AUX1)" on an AC62, "12V Out +" on an AC12 (`onBoard`, `panel-layout/terminals.ts`). The Blocks open on their own only on a new, empty plan Sheet (`shell/stencil-open.ts`). Coverage reads "Lock CR-1-02 is 78 ft from its nearest gateway, WAP-1-01, which reaches only 60 ft."

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 218 files passed, 3 skipped (env-gated); 2684 tests passed, 3 skipped, 0 failed. New: `test/bughunt-2.test.ts` (18 tests).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: builds (34 files, 12.9 MB); both seeds issue with no warning.
- After findings 12 to 17: `npx tsc --noEmit` clean; vitest 219 files passed, 3 skipped; 2699 tests passed, 3 skipped, 0 failed (new: `test/bughunt-2-left.test.ts`, 15); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` builds (34 files, 12.9 MB). No typical drawing changed, so the typical review images and manifest stand.
