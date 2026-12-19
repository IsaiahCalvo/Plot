# AV / paging typicals: re-audit defects and their fixes (round 2)

Fixer's record for the re-audit in [av-reaudit.md](av-reaudit.md) and [av-reaudit-regions.md](av-reaudit-regions.md) (58 defects, V1–V10). Nothing here is a PASS; a fresh auditor checks. The review regions were regenerated with `REVIEW_ONLY=av` (BOGEN_DIR, RCH_AV_PDF, SCHNEIDER_DIR).

## Sources read for this round

- Bogen: `UTI1_to_MVP130BG`, `UTI1_PBX_Switch_Settings`, `MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier` (rendered at 200 dpi), the UTI1 manual (AUX contact events, tone trigger, line cord), the S86/S810 spec sheet 54-7777-08A and the WBS8 spec (A&E text for the BR strip), the NQ-E7020 Application Manual 740-00075B and the NQ-S1810WT-G3 information sheet (both downloaded from bogen.com).
- Edwards Signaling 5530M / 5530MHV Adaptatone installation sheet P/N 3100006 (Tables 2–4, Figures 5–9).
- SE-011 page 89 (SEC-M01 M3: wall section, Junction Box with the device below it, plain crossing) and page 95 (SEC-O01 N1, N2).

## Global defects

| | Defect | Fix |
|---|---|---|
| R1 | Wires hop | `av-hop.ts` is deleted. Wires never hop. Where the in and out cables of a looped device must cross (two cables onto the same two screws cannot be drawn apart in the plane), they cross once, plainly, in the device's fan, as M3's TRG lead crosses 12V and GND. (**Superseded by av-fixes-3:** M3's crossings are on straight runs inside the Junction Box, not in the fan; the crossing now sits there.) Every other crossing was routed away (V10 has none outside a fan). Test: no `hop` prim; crossings only between fan segments. |
| R2 | Device drawn inside its own dashed box | `av-wiring.ts`, `av-wiring-ends.ts`: a field device now hangs below its dashed box, and every such box is labeled "Junction Box" (M3, N1). Each cable goes in through the box top with its code tag, passes through (or lands on the telecom outlet, or splices to flying leads inside it), and comes out the bottom with its code tag again, then opens onto the device's terminals. Only the head-end equipment sits inside its dashed "Equipment Rack". Test: every device box is under a Junction Box or inside the rack. |
| R3 | Wall sections floor to ceiling at tiny scale | `av-wall.ts` rewritten: the section is cropped from 10 in above the finished ceiling to 8 in below the lowest box or device, drawn as large as 1:10 (3.6 in tallest), with no floor and no dimension. The mounting height moves into the notes, as M3 does ("… mounted {ID} AFF to center of device"); the note text is filled from the job's resolved heights (`detail.ts`, AV only), so an override still redraws correctly. |
| R4 | Wall drawing | N2's narrow gray wall with "Wall" bold italic up its foot (default), or M3's hatched wall with "Wall" in italic under it (`AvView.wall: "hatched"`, used by V4); exterior walls are always hatched. ~~The finished ceiling is a gray board dying into the wall face (N2).~~ **Corrected in av-fixes-3:** that was not N2; in N2 the ceiling board caps the wall, and the walls now copy N2. |
| R5 | Leaders cross parts and each other | New `stackCallouts` (`av-view-parts.ts`): words in one column, each block at least 12–14 pt under the one above, in target order, so no two leaders cross; a 4.5 pt stub and one angled leader. Sections set a column on each side of the can (N1); wall sections one column right of the wall (N2). |
| R6 | Splice drawn while the note says loop | `drawFan`: a second wire under one screw runs down beside the first and meets it at the screw; no dot. V1, V2, V3 and V9's speakers now loop in and out on the screws, as the notes and Bogen's parallel drawing say. Test: no splice dot in V1. |

## Region by region

### v1-sections
1. Leaders cross → "Cable Connector" and "Speaker Terminal Strip" (both moved to the can's left, the drop at X −4.6 in) are named from a column left of the can; "Telecom Outlet" and "CAT6 Patch Cord" (V7) likewise; "Ceiling Framing" from the right. No leader crosses the cone, the can or another leader.
2. Framing arrow short of the member → the channel is drawn web outward, flanges toward the can, so the arrow ends on the web.
3. Unlabeled dashed verticals → they are the back can's support wires to structure: solid, from the can's tabs to the slab, keyed ("Support Wires to Structure (by others)", new part `SUPPORT_WIRES`) in both views.
4. Note 3 against the drawing → the drawing now shows the can hung from structure on its own wires in both views; note 3: "Hang the back can from structure on its own support wires (by others), independent of the ceiling."

### v1-wiring
1. Hop → plain crossing in the fan (R1). 2. Splice → loop on the screws (R6). 3. Device in its box → speaker below its Junction Box (R2). 4. Last cable without a label box → "To Next Speaker" now rises to the top like a home run, with its SPK-xx-yy label box and code tags (`av-wiring-spans.ts`: a line's end is an open run).

### v1-transformer
1. 10 screws vs Bogen's 8 → the wiring shows only the two screws in use; it no longer claims a screw count.
2. Names not printed by Bogen → the screws are named as Bogen's A&E specification labels the BR strip: "Terminals shall be labeled for 4, 2, 1, 1/2, 1/4, and 1/8 watt connection" (`BR_TAPS`: 4W, 2W, 1W, 1/2W, 1/4W, 1/8W, COM). The T725 lead-colour names are gone.
3. Primary leads stop short → each lead leaves its screw sideways from the terminal circle (tap to the left, COM to the right), runs beside the names and lands on the primary; the screws sit at the box's left, the T725 and cone to their right.

### v2-elevation
1. R3/R4 → N2 section, gray wall, height in note 3. 2. Hop → plain crossing. 3. Baffle in its box → below its Junction Box. 4. Splice → loop. 5. Unsourced strip on the WBS8T725BR → same `BR_TAPS`, sourced from Bogen's WBS8 A&E text ("labeled for 4, 2, 1, 1/2, 1/4, and 1/8 watt power connection"); only 2W and COM shown.

### v3-elevations
1. Plain interior wall → N2 gray wall; exterior stays hatched, "Exterior Wall" under it; TCSPT1 named from a left column so its leader does not cross the wall.

### v3-wiring
1. Hop → plain crossing. 2. Horn in its box → below its Junction Box. 3. Crowded splice dots → no splices (loop on screws 1 and 2); note 3 says so.

### v4-elevation
1. Siren without maker → key 1 "Edwards Signaling, Adaptatone Multi-Tone Signal, 5530M-24N5". 2. Wall → M3's hatched wall, "Wall" in italic under it. 3. Tiny siren → cropped section, siren 8 7/8 x 13 x 8 1/4 in at scale; M3's note keeps the height.

### v4-wiring
1. Jumper hop → the UTI1 jumper is gone; the only jumper (siren N–GND) crosses the +VS wire plainly in the fan. 2. Siren in its box → below its Junction Box. 3. No U3 tag in the rack → every cable gets a code tag in the top of each box it crosses, at both ends. 4. Four-line UTI1 caption → "Universal Telephone Interface (Bogen UTI1, Type V10)", name and model only. 5. Second siren not shown → note 4: "One siren per UTI1 AUX contact." (Edwards documents paralleling only to its "B" models, so no loop-out is drawn.)
6. Head-end use not in Bogen's documents, no model, siren over every page → redesigned on documented uses only. The UTI1 manual: the AUX contact is "a dual form contact rated at 2A @ 30V DC … used to activate external equipment", and "the installer can decide which of these 4 events the UTI1 will allow to activate the AUX relay"; its own examples enable one event and disable the rest. Edwards' installation sheet, Figure 6, method 2: a dry relay contact between IN4 and +VS of the 24 V input board, N jumpered to GND. (**Corrected in av-fixes-3:** this log first cited Figure 5, method 1, which is a different circuit: IN4 strapped to +VS and the contact on N–GND.) So: UTI1 AUX COM and N.O. on U3 to IN4 and +VS; the siren's own 120 VAC (0.10 A standby, 0.36 A tone on, Table 3) by the electrical contractor; the UTI1's 24 VDC is no longer used. Note 2 enables the AUX contact for the tone trigger event only (Event-Driven, No Delay), so the siren sounds only while the alert contact holds the tone trigger (TN–C, shown in V10), never on a voice page. The contact carries only the input board's signal current, inside its 2 A @ 30 VDC. U3 is now "Alert Contact Pair (Dry Contact)" in `cable-types.ts`.

### v5-elevation
1. Three arrowheads on one spot → cropped section; outlet, patch cord and box words spaced in one column. 2. Wall → gray. 3. "Double Gang Box" in the wiring → "Junction Box". 4. Constant lens span → `NFPA_STROBE` carries no span; each strobe gives its own lens (`codeBand.spanIn`), 4.8 in for the Algo 8128 from Algo's sheet (4.8 x 4.8 x 3 in, the lens filling the face). The test reads each strobe's own span.

### v6-elevation
1. Eight leaders on 1 in → cropped section at about 1:12, words spaced 14 pt apart, each box named once next to its own device. 2. Wall → gray.

### v6-wiring
1. Box name → "Junction Box".

### v7-sections
1. Crossing leaders → left column (v1-sections 1). 2. Note against rails → support wires keyed, note 2 reworded as V1. 3. G3 model unconfirmed → key and product are now the NQ-S1810CT-T1, the model Bogen's install guide covers.

### v8-wiring
1. Devices in boxes → each below its Junction Box. 2. Unsourced call switch names → Bogen's NQ-E7020 Application Manual (740-00075B): "The back has four screw-terminal connections (GND, CL, CH, 5V)", cited at the terminals. 3. No U2 tag at the speaker → tags in and under both Junction Boxes. 4. Setting in the caption → removed; note 2 keeps it. 5. Elevation → cropped gray-wall section; outlet, patch cord and box each named once in a spaced column; heights in note 3.

### v9-wiring
1. Hops → plain crossings in the fans. 2. Out cable without a tag in the attenuator's box → tagged in its Junction Box. 3. Attenuator and speakers in boxes → each below its Junction Box; the AT35A's leads rise into its Junction Box and splice there (dots inside the box). 4. Elevation → cropped gray-wall section, height in note 3.

### v10-wiring
1. and 2. Port mode and hookup → the audio path is now exactly Bogen's "Typical Amplifier Wiring from MVP130BG": the MVP130BG's FXS/FXO modular cord, Blue and Green, onto the TPU60B's TEL T and R. Note 1 says so. The FXS/TRUNK/page-port note is gone. Bogen's "UTI1 to MVP130BG" drawing lands the MVP130BG cord on the UTI1's PAGE ONLY T and R, which the UTI1 manual calls outputs ("Page Only Terminals – Provides connections to the paging system … The paging outputs are intended to connect to amplified speakers … compatible with amplifier inputs"). That drawing therefore runs the other way, UTI1 page audio into the MVP130BG (analog paging out to IP), and is not the path from a SIP phone system to an amplifier, so it is not used for the audio. The UTI1 stays for the siren (V4). (**Superseded by av-fixes-3:** Bogen's MVP130BG guide documents the two drawings as the two ends of one pass-through pair; V10 now draws that pair, with the UTI1's PAGE ONLY feeding the source MVP130BG.)
3. UTI1 strip → as Bogen prints them, each strip named under its screws: AUX CONTACT (N.C., COM, N.O., GND STRT) and TONES (NTR, C, TN); the unused PAGE strips are left out. The TPU's TEL strip is named too.
4. UTI1 without power → its Line Cord to the rack power strip; note 5: "Do not use extension cords."
5. COM–GND clip → drawn ringing COM and GND (`PartSpec.clip`, Bogen's drawing rings them), named under the TPU ("COM–GND Shorting Clip (see Note 3)"); note 3: "The TPU60B ships with a shorting clip between COM and GND, which grounds the speaker line. Remove the clip for an ungrounded 70 V line." GND goes to the rack ground bar.
6. Hops → none; the layout (MVP, TPU, UTI1) has no crossing outside a fan.
7. Telecom outlet in a rack → the LAN lands on the rack's "Patch Panel" (`AvLine.outletLabel`), then the CAT6 patch cord.
8. U4 jumper and the plug-in supply as a home run → U4 is gone (the MVP-to-TPU link is Bogen's modular cord, tagged "Modular Cord", no field code or label). The plug-in supply, both line cords and GND stay inside the rack (`CableSpec.inRack`): "Plug-In Supply to Power Strip", "To Power Strip", "To Ground Bar".

### v10-rack
1. One cord for three plugs → a keyed rack power strip (1U) takes the TPU60B and UTI1 line cords and the MVP130BG supply (note 5); only its cord goes to the duplex receptacle, named "Power Strip Cord".
2. No patch panel or ground bar → keyed 24-port patch panel (1U, top) and rack ground bar on the right rail; the wiring's LAN and GND land on them.

## Checks
`npx tsc -p tsconfig.json --noEmit` passes; `test/typical-gen-av.test.ts` passes (60 tests) with the new checks above; `findCollisions` is clean on V1–V10. Files: `src/document/typical-gen/av-wiring*.ts`, `av-wall.ts`, `av-section.ts`, `av-rack.ts`, `av-view-parts.ts`, `presets/av-*.ts` (new `av-head-end.ts`); additive fields in `types.ts` (`Terminal.strip`, `CableSpec.inRack`, `AvLine.outletLabel`, `AvView.wall`, `PartSpec.clip`); the `{ID}` height fill in `detail.ts`; U3's description in `cable-types.ts`.
