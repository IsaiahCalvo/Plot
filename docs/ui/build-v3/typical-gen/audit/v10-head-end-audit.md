# V10 head-end audit (one rack, UTI1 to TPU60B)

Date 2026-10-02. Independent auditor. Checked commit c4dcda0 (V10 files unchanged at 1b3c7d6). No code edited.

## Method

- Ran `scripts/typical-gen/review.mjs` with `REVIEW_ONLY=v10-wiring,v10-rack`, `SCHNEIDER_DIR=references/schneider`, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`, `RCH_AV_PDF` = the Rock Center AV PDF. Two regions written. The fresh files matched the committed ones (`git status` clean right after the run). Also rendered the whole V10 sheet at 150 dpi.
- Sources read page by page:
  - UTI1 manual 54-2095-01A with its addendum 54-6707-01A (`uti1_manual.pdf`). Page numbers below are the printed ones. The PDF has the addendum as its page 1, so printed p. 7 is PDF p. 8.
  - UTI1 spec sheet.
  - TPU manual 54-5900-01E (local copy), and 54-5900-01F fetched today from bogen.com (`2025-10/54-9000-01F_TPU250 Install Guide.pdf`). Pages 5, 6 and 8 have the same text in both.
  - Bogen drawings: "UTI312 to TPU Amplifiers", "PBX to UTI1 switch set up", "Core 8X8 w/ UTI1 and M Class Amp", "UTI1 to MVP130BG", "MVP130BG to TPU Series and M-Class".
  - `mvp130.pdf` (Multi-Tech Doc Bogen03), pp. 3 to 6.

## Connection by connection

| Connection on V10 | Source | Verdict |
|---|---|---|
| Loop start trunk port to TRUNK/PAGE PORT, modular cord; GS/LS at LS, TRUNK/STATION at TRUNK | UTI1 p. 7; "PBX to UTI1 switch set up", Loop Start FXO panel (LS and TRUNK in red) | Correct. See defect 5 for polarity. |
| GND STRT unconnected | UTI1 p. 8 (ground start only) | Correct |
| PAGE ONLY T to TEL T (Blue), R to TEL R (Black); + and − unused | UTI1 p. 11 (T and R transformer-isolated, 8 Ω, "compatible with amplifier inputs"; + and − are 24 VDC); TPU p. 6, Fig. 4 (TEL is 600 Ω, dry-loop, balanced, "to PBX pageport or telephone paging access device"); UTI312 to TPU drawing (Blue on the left TEL screw, Black on the right) | Correct. Leaving + and − off is required, because 24 VDC on a dry-loop input would be wrong. |
| Level | UTI1 p. 18: output −10 dBm nominal. TPU spec: TEL sensitivity −20 dBm (77 mV). | Enough level, with headroom |
| Setup tone, dial 00 in program mode | UTI1 p. 14 | Correct. Program mode is reached through a 2500 set on the OVERRIDE jack (p. 14). Note 2 does not say so; that is advisory only. |
| Alert contact on TN (Red) and C (Black) | UTI1 p. 11 (TN is +5 V, C is the return), p. 13 | Correct. The contact must be dry, because C is UTI1 system ground (p. 8). |
| AUX COM and N.O. to the siren (V4 IN4 and +VS) | UTI1 p. 11 (2 A at 30 VDC), pp. 15 to 17; V4 note 3 | Correct. The contact switches only the siren's 24 V input board, and the siren has its own 120 VAC. |
| Note 5: Tone Follow Contact (code 21); AUX on tone trigger only, Event-Driven, No Delay | UTI1 p. 17 (codes 21, 60/63/64/66, 71, 69) | Correct. The factory default enables all four events, so this note is needed. |
| Note 7: trunk disconnect off by default (14), enable with 15 | Addendum table (default 14) overrides p. 17 (default 15) | Correct |
| 70 V and COM to the zone (Red, Black); COM–GND clip left in; GND to ground bar (Green) | TPU p. 8 (70 V between 70V and COM; the clip makes the output unbalanced); UTI312 to TPU drawing (COM and GND ringed) | Correct. A grounded 70 V line is Bogen's factory state. |
| Note 3: 48 W of taps (80% of 60 W) | TPU spec, 60 W RMS | Correct |
| Rack: UTI1 on a shelf directly above the TPU60B | TPU p. 5 | **Wrong: defect 1** |

## Grounding

- Loop start mode: GND STRT is open and UTI1 system ground is not earthed. That meets the p. 8 warning ("none of the UTI1 system ground terminals are connected to earth ground" when GND STRT is used). The PAGE ONLY outputs are transformer-isolated (p. 8, p. 11), so tying the TPU's COM to earth through its clip makes no loop back into the UTI1.
- Both units have 3-prong cords. The TPU's GND is also run to the rack ground bar. Advisory: nothing on V10 shows the ground bar bonded to the building telecom ground (TGB). Add one line to the key or notes if that is the intent.

## Claim: a one-building system needs no MVP130BG pair

**Confirmed.**
- `mvp130.pdf` p. 3, Fig. 1: a PBX and PCM/ZPM at the Corporate site, then the Internet, then an MVP130-BG at Branch A and at Branch B, each feeding an amplifier and horn. Pp. 4 to 6: an IP plan with three units on separate sites, and FXS Pass Through between them.
- Bogen's "UTI1 to MVP130BG" puts the gateway between UTI1 PAGE ONLY and a LAN/WAN cloud. "MVP130BG to TPU Series" is the far end.
- The gateway exists only to cross an IP network. With the trunk port, UTI1 and amplifier in one building, PAGE ONLY goes straight to TEL, as Bogen draws it for the UTI312 and the Core 8X8.
- Small correction to the fixer's wording: Fig. 1's source end is an MVP210-BG, not an MVP130-BG. Note 8 ("MVP130BG at each end") is still right for one remote building, as Bogen's two UTI1 and MVP130BG drawings show.

## Defects

1. **Rack elevation: the UTI1 shelf sits right on top of the amplifier.**
   - Where: V10 rack elevation, keys 1, 4 and 2. The shelf (54" AFF) touches the top of the RPK82 (top about 50.4" to 53.6" AFF). The power strip (key 6) is about 0.25" below the amplifier.
   - What Bogen says, TPU manual p. 5: mount the amplifier "near the top of the … rack so that no other equipment will be above it". Otherwise leave 12" (7 rack spaces) above it, and at least 2" (1 rack space) below it.
   - Fix: put the TPU60B and RPK82 at the top of the rack. Put the UTI1 shelf below it with at least 1U between them, then the power strip.
   - Crops: `d1-plot-rack.png` and `d1-tpu-manual-p5-ventilation.png`.
2. **The UTI1 is drawn at the wrong size.**
   - Where: the `UTI1` part in `av-head-parts.ts` is 8.5 W x 1.75 H x 8 D, so the elevation draws a 1U-high box.
   - What Bogen says: UTI1 manual p. 18 gives 12-3/16" W x 5-1/4" H x 2-1/2" D, and the spec sheet gives 12-1/4" x 5-1/4" x 2-1/2". It is a wall-mount box (p. 6 only describes wall mounting). Standing upright on a shelf it needs at least 3U of clearance.
   - Fix: use Bogen's dimensions and show it standing on the shelf, sized to match, below the amplifier.
   - Crops: `d2-plot-rack.png` and `d2-uti1-manual-p18-dimensions.png`.
3. **Wrong TPU manual number.**
   - Where: `av-head-end.ts` comment, `component-primer.md` and `v10-head-end.md` all say "54-9000-01F".
   - What Bogen says: the document itself prints 54-5900-01F. "54-9000" appears only in Bogen's download file name.
   - Fix: cite 54-5900-01F (or 54-5900-01E).
   - Crop: `d3-tpu-manual-cover-number.png`.
4. **The fixer's plain-English step 2 describes the UTI1 backwards.**
   - Where: `v10-head-end.md` says the UTI1 "makes the phone port think it is talking to a phone".
   - What Bogen says, UTI1 p. 7: on a loop start trunk port, the UTI1 "supplies a 24V talk battery and loop current detection". So the PBX trunk port sees a phone-company line, not a phone. The phone case is station mode (p. 9), which V10 does not use.
   - Fix: reword step 2. This text is not on the drawing.
   - Crop: `d4-uti1-manual-p7-loop-start.png`.
5. **Note 7 leaves out Bogen's Tip and Ring polarity warning.**
   - Where: V10 note 7.
   - What Bogen says, UTI1 p. 7: the centre two conductors "are Tip and Ring (24V DC) and have a specific polarity". If the trunk needs the opposite polarity, use a reversing modular cord or reverse it at a modular block.
   - Fix: add that sentence to note 7.
   - Crops: `d5-plot-note7.png` and `d5-uti1-manual-p7-polarity.png`.

## Advisory (not counted)

- A1. The TPU's silkscreen and Fig. 4 name the page input "TEL BAL" (T, R). The night-ringer pair "TEL RING" also has T and R screws. V10 says "TEL", as Bogen's UTI312 drawing does, so it matches its reference. Still, "TEL BAL" would stop an installer landing the page pair on TEL RING. Crops: `a1-plot-tel.png` and `a1-tpu-manual-fig4-tel-bal.png`.
- Note 6 says to plug the cords into the rack power strip, while the UTI1 (safety list, items 6 and 8) says not to use extension cords and to stay within 6 ft of a grounded receptacle. A rack power strip is normal practice, and V10 shows the receptacle at the rack.

## Count

| Region | Result |
|---|---|
| v10-wiring | PASS on every conductor, terminal, colour and the 70 V, trunk, siren-relay and grounding logic. Defect 5 is a note. |
| v10-rack | 2 defects (1, 2) |
| Docs and comments | 2 defects (3, 4) |
| **Total** | **5 defects. FAIL on the rack elevation; the wiring is sound.** |
