# Job 35: Clifton Blue Academy, Access Control and Intrusion (ClickUp 86ac0ndka)

- ClickUp task: 86ac0ndka "Clifton Blue Academy (Access Control)", Intake Form list, status design complete. Read only.
- System: Verkada TD33 intercom doors with maglocks, plus a Verkada wireless alarm (BP32, WH52, BK22, QC11-W). First access control and intrusion job on a CAD plan.
- Job folder: jobs/Clifton Blue Academy Access Control/ (Clifton Blue Academy.plt, Clifton Blue Academy Access Control.pdf).
- Built on S/w33 at 0216e892, fixed in look pass 26 on 411650b0. 15 pages, Arch D. 11 warnings (10 "Not landed", 1 "No voltage"). `job check` passes every check since look 26 (DS-1-01 is placed, see Look pass 26).
- Job number blank (ClickUp gives none). No "Plot" on any page (read back from the PDF text).

## Sources (35-clifton-access-control/originals/)

- access-layout.pdf: EDC System Surveyor export dated 10/28/2025, one page, a 4996 x 3330 picture of the architect's sheet A-1 with the device icons on it. Legend: Magnetic Lock 2, Request to Exit 2, Door Position Switch 7, Motion Detector 2, Double Door 2, Intercom End Point 2, Intercom Master Station 1, Single Door 5, IDS Panel 1, IDS Expansion Module 1, IDS Keypad 1.
- access-calculator.xlsx: "clifton_blue_acad_AC+Alarms_V1.3 EDC Access Control Labor Calculator 070125". Tabs LaborCalc and Hardware+ BOM.
- a1-floor-plans.pdf: sheet A-1 (Basement, First and Second Floor plans, 1/8 in.) cut as one page from the architect's AutoCAD vector set, 36 x 24 in. The set is the task's "SITE AND FLOOR PLAN" attachment, the same file job 34 holds as 34-clifton-blue-academy/originals/site-and-floor-plan.pdf (page 3 of 5), so it was not downloaded again.

## Choices (EDC's picks are marked on the sheets)

- Two plan Sheets: B01 First Floor at 3/16 in. = 1'-0" (1/4 in. does not fit: the floor with its porch is 86 ft deep) and B02 Second Floor at 1/4 in. The basement has no devices and is not drawn (note 9 on B01). Display tone Color at 50 %, weight 0.6. Crops take off the architect's titles, notes and sheet border; the architect's north arrow on B01 sits inside the plan box and is covered with `shape wipeout --color paper`.
- No architect's key plan: sheet A-1 has none, and each Sheet shows its floor whole.
- Device spots: the layout picture is A-1 itself at 1.9275 px per point with no offset (checked side by side against the vector page at the west entrance). Icon centres were read from the picture and each Device was then set on its door opening or wall face in the vector plan (within about 2 ft of the icon).
- 2DR-001 + ICEP-001 and 2DR-002 + ICEP-002 are one Device each (IC-1-01, IC-1-02): the TD33 is the door's own controller, with the maglock, REX motion sensor, push button and door contact in its Typical A1. Old tags kept.
- 1DR-001 to 1DR-005 are DPC-1-01 to DPC-1-04 and DPC-2-01: the calculator's "Door Type 4 (DPI only)", wireless, monitor only, with five QC11-W-HW on the estimate. No cable.
- IDP-001 = BP-1-01 (BP32), IDXM-001 = WH-1-01 (WH52), IDKP-001 = KP-1-01 (BK22). BP and KP are set on the lobby face of the office wall under their icons.
- ICMS-001 (Intercom Master Station, the iPad desk station): the layout parks its icon in the yard outside the building, so it has no spot. Until look pass 26 DS-1-01 had no plan spot and `job check` counts failed; it now sits at the Office desk as EDC's pick (see Look pass 26).
- MDF "IT Closet" at the spot job 34 took from the camera layout's NODE-001. The access layout shows no closet. The lock power supply (Altronix AL175ULX, on the estimate) is said to go there (note 5, EDC's pick). The estimate's line "48PT POE SWITCH SOLD w/ CAMERAS" is the switch: typed as by others with that description.
- Home runs: one route for each cabled Device (IC-1-01, IC-1-02, BP-1-01, KP-1-01, WH-1-01), sharing trunks through the corridor, lobby and door openings; note 4 says the routes are EDC's pick. Lengths are Plot's, measured on the true-scale plan (213 ft of CAT6 in all).
- Cat6 runs: the calculator says "How many Cat6 Runs for Controllers: 3" and does not say which. The set runs CAT6 to both TD33, the BP32, the WH52 and the BK22 (5 runs). See Open.
- Typicals, all built for this job (the library has none of them):
  - A1 Verkada TD33 Intercom Door, Maglock, REX Motion Sensor and Push Button: Somerset's A2 wiring with the TD33 part and pigtail colours from St. Leo's A6, parts renamed to the estimate (Schlage M420P, SCAN 2B, 623-RD-EX-SF626, GRI 4460A, AL175ULX). work/a1.json. `spec check` passes; the exposed-relay finding is excepted as on St. Leo's.
  - I1 BP32 on PoE, I2 BK22 on PoE (both from library I7's shape), I3 QC11-W battery sensor (from library I8's shape), I4 library I7 WH52 with "BP52" reworded to "BP32". Mount heights for BP32, BK22 and QC11 are not dimensioned and the notes say "at a height agreed with the owner": the source gives none.
- BOM against the estimate, line by line: TD33-HW 2, ACC-INT-ANGLE-4 2, BP32-HW-NA 1, WH52-HW 1, BK22 1, QC11-W-HW 5, LIC-TD-3Y-CAP 2, LIC-TX-3Y-CAP 1, ACCX-TBL-3 1, ACCX-TBL-STD-1 1, ACC-EV3-1 1, M420P 2, 623-RD-EX-SF626 2, SCAN 2B 2, 4460A 2, AL175ULX 1 all match (angle mounts, card pack and supply by `bom add`). Differences are under Open.
- G01 (Enclosure Schedule and the MDF "existing conditions" wall page) is taken out of the set: Plot fills it with an AL600ULACM and a BP52 that the job does not have (faults 3 and 4). The Cable, Intercom and Zone schedules were given their own Sheets first.

## Plot gaps and faults

Broken
1. `plot panel supply "<job>" ACP-1-01 LPS1 --model AL175ULX` answers "Plot doesn't know the supply AL175ULX. It knows AL600ULACM, AL400ULPD8, FPO250-M8, FPO150-D8P, MN-PSU-KIT and MN-PSU-6." `plot gear add "<job>" MDF AL175ULX --tag LPS-1` answers "Plot's catalog has no box "AL175ULX" you can add." So the estimate's lock power supply cannot be drawn anywhere; it is a typed BOM row and a note.
2. `plot gear set "<job>" MDF "acp:LPS- 1" --model AL175ULX --maker Altronix --description "..."` answers "LPS- 1 is a Device on the plan. Change it there." There is no such Device: the job has no ACP, and LPS- 1 is the box Plot adds by itself for the two intercom doors. It always reads AL600ULACM (Enclosure Schedule, wall page, and with a new wall the BOM plus two BT126 batteries).
3. The BP Block is always a closet panel and always a BP52: with BP-1-01 placed on the lobby wall as a BP32 (Typical I1, `device set BP-1-01 --model BP32-HW-NA`), the riser draws BP-1-01 inside the MDF box, the Enclosure Schedule lists "BP-1-01 Alarm Panel Enclosure BP52-HW-NA", and the wall page lists "BP52-HW-NA, 21.9 x 12.7 x 4.6, 1.46 A". `plot gear hide "<job>" MDF "alarm:BP-1-01"` answers "BP-1-01 is a Device on the plan. Delete or move it there."
4. Issue warns 10 times "Not landed: IC-1-01's cable ICR-01-01 (E1) has no far end. Land it on a port or a panel." (E1, L2, E2, L4, L3 on both doors), while the Cable Schedule prints each To end ("Lock Power Supply", "Video Intercom") and `job check` cables passes. L2 and L3 end on the intercom at the door. `plot schedule set "<job>" cable --row ICR-01-01 --col To --value "..."` answers "To is Plot's own value". Adding an ACP only to hold the supply clears the warnings but adds an ACP row, an A1 run and an H01 panel page with an AL600ULACM, so it was deleted again.
5. BOM license for the BP Block is fixed at LIC-BX-MA-3Y-CAP (Advanced Video Alarms). The estimate buys LIC-BX-MB-3Y-CAP (Basic Alarms). `plot schedule set "<job>" bom --row "<row id>#3" --col "Part Number" --value LIC-BX-MB-3Y-CAP` answers "Part Number on ...#3 is Plot's own value". `plot schedule note ... --text "..."` is taken but does not print. Typical I1 note 3 names the right license.
6. Intrusion Zone Schedule puts the five wireless sensors on "BP-1-01 Z2" to "Z6" and the PoE keypad on "BP-1-01 RS-485 2": it has no wireless or PoE way to say how a point reports.

Missing
7. No library parts or Typicals for BP32, BK22 on PoE, QC11-W, AL175ULX, or a TD33 door with a maglock. No Block for a wireless door sensor (DPC was used; Issue then warns "No voltage: DPC-1-01 ..." for battery sensors).
8. No way to place a Device "location by owner": the choices are a made-up spot or an unplaced Device that fails `job check` counts.
9. `job issue --paper arch-d` now sets the paper (the old `act setPrintPaper` is no longer needed). Good.

Awkward
10. A part's productId "Schlage SCAN 2B" prints as maker "Schlage SCAN", part "2B" (BOM row and key). A non-breaking space in the model was needed.
11. `closet spot --label x,y` takes the label's centre, not its top left; the help does not say.
12. The riser calls WH-1-01 "Wireless Hub with PIM".
13. `schedule sheets <job> stations --own-sheet` says ok and changes nothing; the Intercom Schedule moves with `av`.

## What the original shows that the rebuild does not

- The layout is one page with all three floors at 1/8 in. and red boxes round each opening; the rebuild has one Sheet per floor with devices and no boxes.
- The desk station icon (parked off the building on the layout) is not on a plan.

## Open

- Which three Cat6 "controller" runs the calculator counts, against five drawn. If the BP32 or BK22 are not on PoE the runs and Typicals I1 and I2 change.
- Estimate cable lines against the set: the estimate buys three 50 ft pieces of shielded 18/4 (EDC18/4PLSh) and one 1000 ft box of plenum Cat6 (GENGS6PL-WH). The set's BOM lists Plot's five door cable types (E1, E2, L2, L3, L4) and 300 ft of GENGS6PL-WH.
- LIC-BX-MB-3Y-CAP against the printed LIC-BX-MA-3Y-CAP (fault 5).
- 2DR-002 is a double door on the layout; the architect draws one leaf there. One M420P (a single-door magnet) is bought for each pair (note 7 on B01, Typical A1 note).
- Fire alarm release of the maglocks: the sources are silent. The Typical says the fire alarm relay is by others and lands on the supply's disconnect input.
- Lock power supply spot and MDF spot are EDC's picks; the access layout shows neither.
- Mount heights for BP32, BK22, QC11-W.

## Look pass 26 (2026-11-12, S/w33 at 411650b0; backup in S/fixbak/look26/j35/)

- DS-1-01 placed on B01 at the Office desk (the hub's call), `device move DS-1-01 --sheet B01 --to 18.9,15.6`, no closet. Note 8 on B01 now ends "Desk station spot is EDC's pick; owner to confirm." `job check` counts passes (11 of 11) and the "Unplaced" warning is gone.
- IC-1-01 and IC-1-02 moved from the door openings to the wall beside each door where the layout draws the TD33 (about 3.5 ft): IC-1-01 east of the west entrance door, IC-1-02 west of the south-east entrance door. Their home runs were redrawn; lengths are Plot's.
- IC-1-02's run now jogs east round "ENTRANCE 143 S.F." and the "FIRST FLOOR 3,479 S.F." box; nothing crosses either. DPC-1-02's bubble sits beside its door (`device tag DPC-1-02 --at 0.62,0.05`).
- BOM desk station: the tablet stand now reads "Stouchi Tablet Stand, Verkada, ACCX-TBL-STD-1" and the iPad "Apple 11-inch iPad, 128GB, Verkada, ACCX-TBL-3", both as the estimate. This took a job Typical K1 "Intercom Desk Station (iPad on a Tablet Stand)" (work/ds2.json), which adds Sheet K02 (put into Revision 0 with `front revision --edit 0 --put-in K02`).
- Note 10 on B01: the set draws five Cat6 runs, the estimate carries three, EDC to settle.

Faults met in look 26
14. A desk station with no Typical always buys "Apple iPad Stand, Apple, ACCX-TBL-STD-1" and maker Apple for the iPad (hard-wired in the BOM). `plot schedule set "<job>" bom --row "<device id>#3" --col Description --value "Stouchi Tablet Stand"` answers "Description on ...#3 is Plot's own value, so you can't type in it"; the same for Manufacturer and for row #2. The only way round was a Typical.
15. Typical K1's elevation drew the iPad on a wall above a box ("Plot moved the tablet stand down to 23 in so it does not stick out into the walkway"): there is no desk mount. The view was taken out (`context.views: []`), so K02 is a page of two part lines and three notes.
16. Giving DS-1-01 an intercom Typical renamed B01 by itself to "First Floor Access Control, Intercom and Intrusion Alarm Plan" and added Sheet K02 after Revision 0 (the revision trap).
