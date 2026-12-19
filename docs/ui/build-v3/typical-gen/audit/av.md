# Audit: AV / paging typicals S1–S10

Auditor: independent (did not build these). Date 2026-10-01. Method: `PROTOCOL.md`.

Renders: every S typical regenerated whole (title down to the wiring) from `src/document/typical-gen/presets/av-*.ts` at 300 dpi with Playwright (`/opt/pw-browsers/chromium`), not the review crops, which stop above the key list. References rendered straight from PDF at 200 dpi: SE-011 pages 81 (SEC-L01), 89 (SEC-M01, horn strobes), 95 (SEC-O01, cameras); Bogen connectivity drawings; Elyon's RCH AV set pages 14–16; 550 Madison page 70; Bogen S86/S810 spec sheet 54-7777-08A.

Schneider drew no paging typicals. So "one-to-one" here means two things: (a) the sheet anatomy, wording and drafting conventions of Schneider's own typicals, closest being SEC-M01 (Wheelock horn strobes, M2 and M3) and SEC-O01 (PoE cameras); (b) the wiring of the Bogen drawing named for each region. The manifest's "justified" notes were treated as claims to check, not as permission.

Defects per region are in [av-regions.md](av-regions.md). Crop pairs are in [av/](av/), Plot on the left and the reference on the right.

## What matches (no defect)

- Title: Arial Bold 10 pt (Plot 0.1383 in), centered over a column the width of Schneider's camera columns (7.17 in vs about 7.3 in).
- Body text 5 pt Arial (0.07 in), key circles, the italic legend ("Cable Label: / xx-Floor Number / yy-Device Number"), label box, cable-code tick with leader, home label at the top, conductors fanning to the device with their colors written along them. All in Schneider's form.
- Ceiling sections: "Ceiling Slab" hatched, "Finished Ceiling" in bold italic, cable "thru J-hooks", the same as SEC-O01.
- Key list wording follows the SEC-O01 / 550 Madison pattern: "Maker, Description, Model", with "(by others)".
- Line weights: two weights (0.0035 and 0.0076 in) plus a heavy cable stroke, matching Schneider's three.

## Defects that apply to many regions

These are counted once under each region they affect (see the table at the end of av-regions.md).

**G1. No junction box or enclosure in any S wiring diagram.** Every Schneider wiring diagram (doors, M1–M4, cameras) draws a dashed "Junction Box" with the cable entering through the top, tick inside, and the conductors fanning out below it. The decisions doc says: "Every wire goes through the junction box as Schneider draws it." S1–S10 draw none, even where the typical's own key lists a box (S2 single-gang, S3 4 in square / weatherproof, S4 4 in square, S5/S6 double-gang, S8 two boxes, S9 double-gang). For speakers, draw the speaker's back box or back can as the dashed enclosure. Pair: `av/g1-no-junction-box.png`.

**G2. PoE home runs plug straight into the device.** Schneider's PoE pattern (SEC-O01 N1/N2, SEC-M01 M4) is: home run, A1 tick, a **Telecom Outlet** inside the dashed Junction Box, then a "CAT6 Patch Cord" tick, then the device's jack. S5, S6 (both), S7, S8 (speaker) and S10 (MVP130BG LAN) skip the outlet, the box and the patch cord. The sections do the same: S7 runs the CAT6 into the back can where N1 shows "Telecom Outlet" and "CAT6 Patch Cord" callouts. Pairs: `av/g2-poe-no-telecom-outlet.png`, `av/s7-cat6-into-can.png`.

**G3. Dimensions.** (a) Schneider puts the dimension text beside the line ("42"" left of it, SEC-L01). In every S elevation the dimension line runs through the text ("7'-1 1/4"", "7'-3 1/2"", "7'-10 3/4"", "7'-0"", "8'-0"", "7'-2"", "44""). (b) Reference point: Schneider dimensions to the device center (A1 reader, and M3's own note "7'-0" AFF to center of device"); Elyon's RCH elevations do the same. S2, S3, S6 (horn) and S8 (speaker) dimension to the device bottom; S4, S5, S6 (strobe), S8 (switch), S9 dimension to the center. S6 mixes both in one view. Dimension to center and put the ADA bottom check in the checker, not on the drawing. Pair: `av/g3-dimension-text.png`.

**G4. Notes are not Schneider's notes.** Schneider writes "Note:" (one line, bold) and one or two short statements ("Reference to SEC-N series drawings for mounting type."); 550 Madison numbers them ("Notes: 1. ..."). Plot writes "Notes:" over unnumbered paragraphs (five in S1) that read like an installation manual, with citations in parentheses ("(Bogen)", "(ADA 307.2)", "(Bogen, Series/Parallel Speaker Wiring)") and design guidance that belongs in the spec or on the plan ("about one every 20 ft"). Number them; cut to a few contractor statements. Pair: `av/g4-notes.png`.

**G5. Wall views.** Schneider's wall devices (M2, M3 horn strobes; N2 cameras) are drawn as a wall section: hatched wall labeled "Wall" in bold italic, the box, conduit to the ceiling, the device standing off the wall, with words on leaders ("3/4" Conduit", "Single Gang Box") and only the device keyed. Plot's S2–S6, S8, S9 draw a face elevation with no wall line at all, and key the box as a numbered item. The face elevation with a ceiling line and height dimension is Schneider's door style, so either form can be argued, but the alerting devices (S4–S6) have a direct Schneider counterpart (M3) and do not follow it. Pair: `av/g5-wall-view.png`.

**G6. Extra ceiling labels.** S1 and S7 add "9'-0" AFF" and "Gypsum Board" under "Finished Ceiling". Schneider's sections print only "Finished Ceiling". Pair: `av/g6-ceiling-labels.png`.

**G7. Titles.** Schneider: "Camera Type N1 Detail" (Rock Center) or "Camera Type N1: Interior Fixed Dome ... – Recessed Ceiling Mount" (550 Madison, Columbia). Plot appends a descriptor without the colon ("Speaker Type S1 Ceiling Speaker Detail"), and one letter family carries two family words ("Speaker Type" S1–S3, S7, S9; "Paging Type" S4–S6, S8, S10). Use one family word and one of Schneider's two title forms.

**G8. Cable codes.** The new field codes P1–P4 reuse the letter of Schneider's camera family P (Rock Center Camera Types P1–P5 on SEC-O02–O05). A sheet with "P1" ticks next to a "Camera Type P1" detail reads two ways. S10 also invents "DC" and "AC" as cable codes for a plug-in supply and a line cord; neither is a field cable. None of P1–P4 is shown in a Cable Types legend.

## Does the letter S confuse a reviewer? Yes

- 550 Madison already used **Camera Type S1** (SEC-O05, page 70: "Interior Fixed Bullet Network Camera – Door Top Surface Mount"). A reviewer who knows that set reads S1 as a camera.
- Rock Center's own AV set (Elyon, RCH page 14, A8 "Terrace Speaker Height") tags a speaker **"Speaker S7"**. On that job Plot's S7 (an IP ceiling speaker) would sit beside Elyon's S7 (a wall speaker at 90 in). That is the job the S typicals cite.
- Pair: `av/family-letter-s.png`.
- Across all 19 Schneider PDFs the letters used after "Type" are A–I, K, L, M, N–R, S. J, U, V, W have never been used. Recommend **V** (voice / paging) for this family, and a cable letter that is not a typical family letter.

Also: S4 (siren), S5 (strobe) and S6 (speaker-strobe) overlap Schneider's own **M** family. SEC-M01 M2/M3 are horn strobes ("Local Alarm"). A reviewer will ask why a strobe is M on one job and S on the next.
