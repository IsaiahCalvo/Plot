# Job 173: City of Linden Municipal Garage, exterior gate add-on (ClickUp 86agrbzw3, KAL-742)

- Job: "City of Linden/Municipal Garage Gate.plt". Built Nov 17 on 3f4c7029 + this thread's fixes with `173-linden-gate/work/build.sh <scratch dir>`, issued with `173-linden-gate/ic.sh`. 9 Pages, 3 Devices (CR-1-01 at the gate, ACP-1-01 the existing Trove, ACP-1-02 the new Trove1). Typical check and job check pass; Issue has no warnings.
- New kind: gate control. A pedestrian gate in the yard fence, electrified by the fencing contractor, put on the customer's i-PRO MonitorCast (Mercury) system through a new Trove1 whose MR52 runs on the old Trove's RS-485. Jobs 1 to 172 have Verkada gates (83, 136) and Mercury doors (168, 161), but no gate on a Mercury bus and no subpanel on an existing controller.
- Originals (/mnt/project-files/clickup-rebuilds/173-linden-gate/originals/): "Municipal garage access control gate addon0426.pdf" (EDC's one-page design, REV A, 4-30-2026, an oblique aerial with two site photos, no scale), "linden_munic_gara_V1.3_EDC Access Control Labor Calculator 070125.xlsx" (labor calc, Hardware+BOM tab and EDC's scope of work, 4/30/26), "Municipal garage access control design.pdf" (EDC's 2025 design of the garage doors and back gate the 2026 page builds on; not rebuilt). Copy them to `<scratch>/orig/` as design.pdf, calc.xlsx and design-2025.pdf.

Reading the sources (no hand fixes):
- Spots: EDC's symbols in page points through the plan's box: reader (blue cross) 1341,498; new Trove (orange T) 1267,686; existing Trove 562,1020. Plan = the aerial picture, cropped (108,396 to 1702.55,1435.05 pt), NTS.
- EDC's two callouts beside the gate and the Trove are plan notes 4 and 5. The two site photos (`work/photos.py` lifts them off the page; the PDF stores them flipped) are Device photos on CR-1-01 and ACP-1-02 (P01).
- The composite run: the calc's 100 ft of banana cable, typed on CR-1-01 (EDC: "roughly 50-100' away").

Counts against EDC's calc (Hardware+BOM tab) and drawing (EDC / Plot):
| Item | EDC | Plot |
| --- | --- | --- |
| i-PRO Trove1 kit MC-T1MK1F4SMC | 1 | 1 |
| i-PRO MR52 MC-MR52-S3B | 1 (drawing, SOW; calc marks it an option) | 1, in ACP-1-02 on ACP-1-01's bus |
| i-PRO MP1502 controller | 1, priced in the calc total | 0 (see mistake 1) |
| Schlage MT11 reader | 1 | 1 (A38) |
| GRI 4460A contact | 1 | 1 (A38) |
| Composite (banana) cable | 100 ft | L, 1 run, 100 ft (CAROL 4ERS1S) |
| Shielded RS-485 | drawn, not bought | G1 Belden 82761, 1 run, 250 ft (gap 4 HAND), order 300 ft |
| Cat 6 | 100 ft (the MP1502's network run) | 0 |
| Conduit | 50 ft | 1 line (gap 5 HAND) |
| Electrified gate and lock | by the fencing contractor | 1 line, by others |
| Battery in the Trove1 | none | 1, 12 V 6 Ah, maker TBD (note 6) |
| MonitorCast server | "Installed to Existing MC Server", $0 | none |
| Pages | 1 | 9: A01 to A03, B01, G01 schedules, G02 wall layouts, H01 Panel Type A, L01 Door Details, P01 photos |

EDC design mistakes (built as meant, noted here):
1. The calc prices an MC-MP1502 controller plus one Cat 6 run and marks the MR52 "OPTION REPLACE W 1502", leaving it out of the $4,089 hardware total. The drawing and the scope both say one MR52 on RS-485 from the old Trove. Built as the drawing: MR52, no MP1502, no Cat 6.
2. The calc buys no shielded RS-485 cable for the run its drawing labels "Shielded RS-485" (it fits the MP1502 pricing, not the drawing).
3. The scope names the board "MC-MRS2-S3B" (MR52). The drawing spells "Enclousre" and "Acces".

Gaps (cost, then the HAND command left in build.sh, then evidence):
1. FIXED (cost: high) `panel set ACP-1-02 --controller ACP-1-01` was refused when ACP-1-01 is Existing ("ACP-1-01 is marked Existing, so Plot builds no boards..."). EDC's whole design is a new Trove1 of MR52s on the old Trove's RS-485. The panel build already took an Existing head; only the command's self-check looked it up among built panels. `commands-panel.ts`. Test: rebuild-gaps-173 "173-1".
2. FIXED (cost: high) No gate Typical for a dry-relay panel (Mercury, i-PRO): the library's gates are Verkada (A30, D2, D3). A33, the nearest Mercury door, bought an HES 9500, a rim exit device and an EPT-2 the gate has none of. New library A38, "Card Reader Gate, Electrified Gate Lock by Others on the Lock Power Supply, Gate Contact, No REX": A33's MT11 on the OSDP reader port and its L4 lock run from the lock supply's output, the GRI 4460A EDC buys (closed loop, A5's 1k supervision), the fencing contractor's lock by others, a gate opening with no ceiling. Sources: EDC's drawing ("Electrified gate provided by fencing contractor. EDC to install new MT11 reader and provide and install all new wiring") and scope ("reader data, lock/strike control, door position sensor/ajar switch, and any required power"); the calc's door has no REX and no lock of EDC's. `door-mercury-gate.ts`, `typicals-builtin-wiring.ts`. Test: rebuild-gaps-173 "173-2".
3. FIXED (cost: high) A subpanel enclosure (MR52s only) got an A1 network cable: Issue said "Not landed: ACP-1-02's A1 cable has no far end", the Patching Schedule printed a row for it, the BOM bought CAT 6, and nothing bought or scheduled the RS-485, which Plot drew only between two closets (rs485Links). Now a subpanel ACP takes no network cable; between two closets the riser carries its RS-485 as before, and anywhere else it gets its own G1 run to its controller: To "ACP-1-01 (existing), field verify", measured to the controller on a scaled plan (or along a home run drawn `--to ACP-1-01`), bought as G1. `riser-rs485.ts` (subpanelController, rs485OnRiser), `table.ts`, `cable.ts`, `links/check.ts`, `patching.ts`. Test: rebuild-gaps-173 "173-3".
4. OPEN (cost: low) `device set ACP-1-02 --cableLength 250`. EDC gives no length for the RS-485 and the page has no scale. On EDC's picture the RS-485 line is 797 pt and the composite 237 pt, which EDC calls 50 to 100 ft; 250 ft is the middle of that range. Not a Plot fault: the source has no figure. An oblique aerial cannot carry one scale.
5. OPEN (cost: low) `bom add --item Conduit ... --qty 1`. The calc buys 50 ft of conduit for the outdoor composite run. Plot buys no conduit for a run unless a pathway is drawn on a scaled plan. Needs more jobs that price conduit before it is a rule.
6. NOTE The Trove1 kit's battery prints 12 V 6 Ah, maker and part TBD; EDC's calc buys none (it may come with the kit, or EDC forgets it). Left as Plot draws it.
7. NOTE Plot's set is 9 pages to EDC's 1: the wall layouts (G02) draw both Troves on plain walls, and H01 and L01 are the panel and gate details EDC's one page leaves out. Expected for a Plot set.
8. NOTE The set prints on 11x17, Plot's new-job default; EDC's page is 34 x 22 (as job 1 note 11).
9. NOTE The two ACPs print as boxed "ACP" symbols with no tag bubble (Schneider's rule for head-end gear). EDC's own red callouts, part of the plan picture, name them.
10. NOTE A38's elevation hangs the junction box above the gate with the conduit coming down, as A33's door does. A box low on the gate post fed from underground conduit (Galaxy D2's floor box) would be truer to a fence. Drawing only; the wiring and BOM are right.
11. NOTE The composite L carries an L2 pair the gate does not use: the Cable Schedule prints it "Spare, coil and tape back at both ends". EDC's banana cable has the same four members.
12. NOTE The plan picture carries EDC's north arrow; Plot adds its own, so the page shows two.
