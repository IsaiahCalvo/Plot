# AV / paging typicals: audit defects and their fixes

Fixer's record for the independent audit in [av.md](av.md), [av-regions.md](av-regions.md) and [av-regions-2.md](av-regions-2.md) (63 defects, S1–S10). The fixer does not mark anything PASS; the auditor re-audits. Region names below are the audit's (S family); the typicals are now V1–V10 and the review set's regions are `review/v*-…`.

## Family letter and cable codes

| Audit point | Fix |
|---|---|
| Letter S collides with 550 Madison's Camera Type S1 and Elyon's "Speaker S7" | Family is now **V** (voice and paging): codes V1–V10, section V (`typicals.ts`), library family V (`typicals-builtin-av.ts`), tests, review regions, `COMPARE.md`, `component-primer.md`. A scan of all 19 Schneider PDFs and Elyon's RCH AV set finds no "Type V…" anywhere. |
| P1–P4 reuse Rock Center's camera family P | Codes are now **U1** (speaker line), **U2** (CAN bus), **U3** (24 VDC), **U4** (page audio pair). A token scan of every page of the four jobs' PDFs (cable legends included) and Elyon's set finds no U code at all; W, Y and Z appear (W01, W3, Y0–Y3, Z1). `cable-types.ts` seeds U1–U4 into the Cable Types legend. |
| S10 invents "DC" and "AC" cable codes | Cords carry no code: the MVP130BG's plug-in supply, its modular cord and the TPU60B's line cord are drawn as cords with words only. |
| S4–S6 overlap Schneider's M family | Kept in the paging family (they are paging alert devices, not local alarms), but V4 follows SEC-M01 M3's height rule, Operation block and wall section. |

## Global defects

| | Defect | Fix |
|---|---|---|
| G1 | No junction box or enclosure in any wiring diagram | `av-wiring.ts` puts every device in a dashed box named sideways as SE-011 names "Junction Box": "Back Can" (V1 and V9 speakers), "Junction Box" for V7's telecom outlet (as N1), the single gang, double gang or 4" square box of each wall device, and "Equipment Rack" round the head-end (V4, V10). Every cable enters through the box top with its code tag inside, then opens into conductors. Test: every device sits in a dashed box and every splice dot is inside one. |
| G2 | PoE home runs plug straight into the device | `AvLine.outlet`: the home run lands on a Telecom Outlet (SE-011's 58.5 x 72 pt box) inside the device's box, then a plug, a "CAT6 Patch Cord" tag and a plug into the device's jack (V5, V6 both, V7, V8 speaker, V10 MVP130BG). The sections and wall views name "Telecom Outlet" and "CAT6 Patch Cord" on leaders (N1, N2). |
| G3a | Dimension line runs through the text | `floorDim` writes the height left of the line, never on it (no halo). Test checks no dimension word carries a halo. |
| G3b | Mixed references (bottom vs centre) | Every dimension goes to the device centre (SEC-L01, M3's note). ADA 307.2 protrusion stays in the checker (`heights.ts`), not on the drawing. |
| G4 | Notes are not Schneider's notes | "Notes:" with short numbered statements ("1. …"), or "Note:" with one statement; no citations in parentheses, no design guidance. Test checks numbering and no "(Bogen…)" / "(ADA…)" / "(NFPA…)". |
| G5 | Wall views are face elevations | `av-wall.ts` draws SEC-M01 M2/M3 and SEC-O01 N2's wall section: the wall cut ("Wall" bold italic in it; hatched "Exterior Wall" outdoors), the box in the wall, 3/4" conduit to above the finished ceiling, the device standing off the wall, a key bubble on the device only, words on leaders for the box, conduit, outlet, patch cord and cable. Boxes are no longer keyed. |
| G6 | Extra ceiling labels | Sections print only "Finished Ceiling" (no "9'-0" AFF", no "Gypsum Board"). |
| G7 | Titles mix forms and family words | Every title is the Rock Center form "Paging Type V1 Detail" (one family word, the kind's title word); the library builds the same title. |
| G8 | Cable codes | See above (U1–U4, no DC/AC). |

## Region by region

### s1-sections (V1 sections)
1. Rails on the gypsum, no framing → the gypsum view draws ceiling framing (metal channel, 24 in on centre) hung from the slab, the board under it, and the support rails resting on the framing above the ceiling; "Ceiling Framing (by others)" on a leader.
2. Ambiguous callouts → key bubbles sit on the parts (speaker under the grille, back can inside the can) or leave the part at an angle (tile bridge, rails); key circles are clear of the board line.
3. G6 → fixed (above).
4. Key item 4 → "Support Rails (by others)".
5. Cable termination → the cable enters the back can through a "Cable Connector" and lands on the "Speaker Terminal Strip", both named on leaders; the can is the dashed box in the wiring.

### s1-wiring (V1 wiring)
1. Free-air splices → the line loops in and out on each speaker's own screws inside its back can (Red on the tap, Black on COM), as Bogen's parallel drawing; no trunk, no dots outside a box. Where the out conductors must pass the in conductors, they hop (`av-hop.ts`), since both cables leave the top.
2. No tag at speaker 1 → each can has its U1 tag inside it; each cable between cans carries its own label box (SPK-xx-yy).
3. G1, G4, G8 → fixed.

### s1-transformer (V1 speaker box)
1. 25 V / 70 V not drawable → the strip shows COM and all nine T725 taps: 25V 4W, 25V 2W, 25V 1W; "70V 4W, 25V 1/2W", "70V 2W, 25V 1/4W", "70V 1W, 25V 1/8W"; 70V 1/2W, 1/4W, 1/8W (Bogen's T725 lead table: Black COM; Brown, Red, Orange; Yellow, Green, Blue; Violet, Gray, White; Bogen's NQ-S1810CT-T1 guide prints "70V/4W yellow wire, 25V/4W brown wire, COM black wire"). The tap reads "Tap: 1 W @ 70 V".
2. Invented terminal names → named by the tap each screw carries, from Bogen's own T725 data; the BR strip's printing is illegible in Bogen's photo (stated in `component-primer.md`).
3. Coils not wired → COM to the primary's bottom lead, the tap in use to its top lead, the secondary to the cone.

### s2-elevation (V2)
1. 7'-1 1/4" to the bottom → 7'-6" to centre, as Elyon's Terrace Speaker Height.
2. G3a → fixed. 3. G5 → wall section, box named on a leader ("Single Gang Box").
4. Layout guidance in notes → removed; two numbered notes.
5. Wiring box missing → the speaker sits in its dashed "Single Gang Box" in the wiring.

### s3-elevations (V3 views)
1. 7'-3 1/2" to the bottom, line through text → 7'-8" to centre, words beside the line.
2. No wall → interior and exterior wall sections; the exterior wall is hatched and labelled "Exterior Wall".
3. Outdoor conduit → "3/4" Conduit, wet location fittings, into the building" on a leader; the conduit runs on the wall face from the weatherproof box and through the wall; the "Bogen TCSPT1 Terminal Cover" is drawn on the horn and named, and note 2 says the conduit lands in it.
4. 0.46 W → Bogen's .48 W (the 25 V values now live in `component-primer.md`, copied from Bogen's tap sheet; the note names positions, not watts).

### s3-wiring (V3 wiring)
1. + and − → the horn's screws read **1** and **2**, as Bogen's SPT15A tap sheet prints them.
2. Tap by watts only → "Tap: Position 4 (7.5 W @ 70 V)"; note 1: positions 1 to 5 only on a 70 V line, 6 and 7 are for 25 V.
3. Cone and transformer art → a re-entrant horn (driver, folded throat, bell) with its rotary selector.
4. No box → the horn sits in its dashed "4" Square Box".

### s4-wiring (V4 wiring)
1. Relay and supply not drawn → the head-end's UTI1 is drawn in its "Equipment Rack" box: the AUX CONTACT screws N.C., COM, N.O. with the relay blade under them, and the 24 VDC + and − (PAGE & MUSIC strip; the UTI1 manual: "+ and − terminals provide 24V DC … 1A"). PAGE & MUSIC + is jumpered to COM; N.O. (Red) and − (Black) run to the siren on U3.
2. No source in the system → the UTI1 is now part of the V10 head-end (MVP130BG into its TRUNK/PAGE PORT), and V10's wiring shows the same AUX/24 VDC line "To Sirens (Type V4)". Contact rating 2 A at 30 VDC and the 1 A supply are in the UTI1 manual.
3. Height → SEC-M01 M3's rule: 18" below the 9'-0" finished ceiling, 7'-6" to centre; M3's note copied as V4's note.
4. No Operation block → "Siren Operation / Activation: …" above the note, as M3 (`TypicalSpec.operation`).
5. G1, G3a, G5, G8 → fixed (siren in its 4" square box; U3).

### s5-elevation (V5)
1. NFPA 72 checked the centre only → `codeBand.spanIn` (4.8 in) makes `adaProblem` test the whole lens: centre 82.4–93.6 in. Test: 94 in is refused, 93 in passes. The note reads "Strobe lens shall be wholly between 80" and 96" AFF."
2. No Operation block → "Strobe Operation / Activation: …".
3. G2, G3a, G5 → telecom outlet and patch cord in the double gang box (wiring and view), words beside the dimension, wall section.

### s6-elevation (V6)
1. Two references → both dimensioned to centre (8'-2", 7'-0").
2. Stacked texts through the lines → beside the lines; the lower device dimensions nearest the wall so no word sits on another's extension line.
3. Box listed twice → boxes are not keyed; each is named on its own leader.
4. Wrong "6 in clear" claim → the claim is gone from the review notes.
5. No Operation block, G5 → "Horn and Strobe Operation"; wall section.

### s6-wiring (V6 wiring)
1. G2 → each home run lands on a Telecom Outlet in its double gang box, then a patch cord.
2. Wrong reference → the review region's reference is SE-011 SEC-O01 N1 (page 95).
3. (Accepted by the auditor.) Legend printed once.

### s7-sections (V7 sections)
1. CAT6 into the can → the CAT6 lands on a "Telecom Outlet" above the ceiling beside the can and a "CAT6 Patch Cord" runs into the can, both on leaders, as N1.
2. S1 defects 1, 2, 4 and G6 → fixed as V1 (framing and rails, bubbles on parts, "Support Rails (by others)", "Finished Ceiling" only).
3. Wiring G2 → telecom outlet in the "Junction Box", patch cord to the speaker.

### s8-wiring (V8)
1. Call switch not routed → 3/4" conduit from the single gang box up to the speaker's 4" square box, named on a leader; the speaker's box has its conduit to above the ceiling.
2. Text on the extension line, mixed references → both to centre, words beside the lines, lower dimension nearest the wall.
3. Wrong reference, assumed GND → reference is SEC-O01 N1; the speaker's CAN block now reads as the Nyquist module prints it: "5V CANH CANL GND" (NQ-S1810CT-T1 guide, Figure 3), so GND is Bogen's word.
4. U2 had no label → U2 carries its label box "CS-xx-yy" on the way into the call switch's box.
5. ADA 308 stated wrong → the note is gone; reach is checked in `heights.ts` (operable part 15–48 in).
6. "Classroom Wall" → "Recessed Wall Mounted - Interior".
7. G1, G2, G4 → the speaker in its 4" square box with the telecom outlet and patch cord, the switch in its single gang box; two numbered notes.

### s9-wiring (V9)
1. Invented lead words, screw circles → the AT35A's flying leads read "70V RED", "COM BLACK", "GREEN" (Bogen's attenuator drawing) and have no screw circle; each is spliced (dot) inside the double gang box.
2. Out cable unidentified, COM spliced in free air → the out cable has its own label box (SPK-xx-yy; code U1, the same cable type); the line COM, the out COM and the BLACK lead meet in one splice in the box.
3. Key item 3 without a callout → the remote speakers are not keyed (named "Ceiling Speaker (Type V1)" in the wiring).
4. 44 in vs Elyon's 48 in → 48" AFF to centre, as Elyon's RCH volume controls.
5. G3a, G4, G5 → fixed.

### s10-wiring (V10)
1. FXS/FXO drawn as screws → the MVP130BG has jacks POWER, ETHERNET and FXS/FXO; a modular (RJ11) cord with plugs runs from FXS/FXO to the UTI1's TRUNK/PAGE PORT jack, and the UTI1's PAGE ONLY T and R go to the TPU60B's two TEL screws in Blue and Green (Bogen's UTI312 to TPU drawing; the UTI1 is needed for the siren contact, see s4-wiring 2).
2. Power as field cables → POWER is a barrel jack fed by the plug-in supply's cord; the TPU60B's line cord leaves the chassis "To 120 VAC Receptacle (By Others)"; neither has a code.
3. GND left out → GND runs to "To Equipment Ground"; COM floats; note 2: "Do not ground speaker lines."
4. Text breaks and crowding → a number keeps its unit ("70 V", "24 VDC") and "Type V4" stays on one line; home runs stand apart.
5. G2, G1, legend → telecom outlet and patch cord into ETHERNET; the rack is the dashed box; head-end cables are labelled by rack and port ("yy-Rack Number, zz-Port Number"), Schneider's panel form, in V10 and V4.

### s10-backboard (V10 views)
1. Backboard instead of Elyon's rack → a rack elevation (`av-rack.ts`): 19" wall-mount rack, shelf with the MVP130BG and UTI1, TPU60B on Bogen's RPK82 kit.
2. Nothing connects, no dimensions → the TPU60B's line cord to the receptacle beside the rack, field cables out of the rack top "to above finished ceiling", rack and receptacle heights dimensioned to centre.
3. Leader to the board corner → bubbles sit on the equipment or leave it at an angle and end on it.

## Checks
`npx tsc -p tsconfig.json --noEmit` and the full `npx vitest run` pass. The review set's AV regions were regenerated with `REVIEW_ONLY=av` (BOGEN_DIR, RCH_AV_PDF via SCHNEIDER_DIR); the old `review/s*` files are removed.
