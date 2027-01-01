# Product stencils, fix round 2

2026-10-02. Picks up the stopped worker's changes and fixes every defect in `AUDIT.md` / `AUDIT-2.md` that a maker drawing or photo lets us fix. Each stencil was rendered beside its source at the same scale (source | stencil | overlay, `verify-stencils.py`, 60 px per inch, plus zoomed crops) and looked at by eye.

**Result: 51 of 55 looks now match the maker's drawing or photo (was 6 of 53).** Four are still schematic because no maker drawing exists for them (listed at the end).

Rerun: `python3 scripts/typical-gen/extract-products.py <downloads> --manifest m.json`, then `verify-stencils.py <downloads> m.json <out>`, then `node --experimental-strip-types scripts/typical-gen/stencil-sheet.mjs`.

## Pipeline fixes (affect every lifted stencil)

| Fix | Why |
|---|---|
| `products_fit._line_ok` refuses a run that doubles back on itself | A line drawn there and back was thinned to its two ends, cutting a gap in the outline (CD43 shell, others) |
| Arc search starts at the first length where a circle fits | Short prefixes of small circles never fit, so LED dots and screw holes stayed 4-point diamonds |
| Arcs must also hold along each chord | A big circle could pass through the corners of a rounded rectangle and swallow it (AF64 face, LE credential pad) |
| Full rings written as many chords become true circles (`true_circles`) | Axis ring art printed faceted |
| Reversed duplicate curves dropped; dedupe key includes control points | Curves drawn twice back to front; halves of a circle are kept |
| `clean_view` repeats until nothing is left, and drops crumbs under 0.02 in | Dropping one stray could leave its neighbour lone; tiny ring scraps remained |
| `dropIn` runs before measured `extra` shapes; `viewOrder` keeps mixed lifted and drawn views in order | Logo boxes were deleting the clean replacement art |
| Checker samples curves finely (verify sheet and the test's stray check) | Big arcs looked faceted only in the checker; the test read control points as line work |

## Per stencil

| Stencil | Status | What changed |
|---|---|---|
| allegion/6211, 6300, schlage/L9000-case | match | Still pass after the arc fitting (checked) |
| allegion/99EL | schematic | Redrawn: case with sloped nose at the latch end, touchpad beside the case stopping short, rail to the end cap; side with touchpad projection |
| allegion/EPT-10 | match | Refitted to Von Duprin template 40250: 9-1/16 x 3/4 plate, three screws across each end (12), body 7-3/4; side shows both halves face to face |
| assa-abloy/EEB2 | schematic | Button projection in front of the plate and 2-1/2 in backbox behind; Securitron's instructions have no picture |
| assa-abloy/HES-1006 | match | Face and top fitted as clean line work (keeper, countersinks, latch-adjust screw, holes); side gaps closed |
| assa-abloy/HES-9600 | match | Refitted to HES instructions p1/p4: keeper pocket open to the door-side edge, 1-1/16 wide; rounded cover |
| assa-abloy/M62 | match | Refitted to the Securitron manual: armature over the magnet face, side with the strike plate on the face and the screw bores |
| assa-abloy/PTH-4.5 | schematic | Four staggered countersunk holes per leaf, knuckle joints across the barrel, barrel side; still generic, not tied to one current model |
| axis/dual-p470x | match | True front (two lens domes); bottom no longer merged away |
| axis/multi-p373x, multi-p374x | match | Full side, smooth rings, lens schematic for the four heads |
| misc/1078C | match | Flange, ribbed collar, narrow tail; magnet half as its own view |
| misc/2202A | match | Garbled screw heads replaced by clean heads |
| misc/Argus-60 | schematic | Cabinet 8.1 in, glass wing top level with the 39 in cabinet, readers and sensor strip; dormakaba publishes no elevation |
| misc/DS160 | match | Window in a full-height recessed panel near one end, LED on the inner side |
| misc/FG-1625 | match | Plain face with one small port a third of the way down |
| schlage/AD-400 | match | Lever closed, SCHLAGE badge and credential icon gone, keypad keys as clean rings (legends left off) |
| schlage/L9000 | match | Screw holes are true circles |
| schlage/LE | match | Badges, PRIMUS text and credential icon gone; levers closed |
| schlage/NDE | match | Badge and credential icon gone; escutcheon closed |
| schlage/XE360-exit, XE360-mortise | match | Badges and credential icons gone; side levers whole |
| verkada/AC12, TD33, TD53, TD63, TK74 | match | Logo / contactless icon gone, grilles and mic holes kept |
| verkada/AC62, controller-ac43, AX11 | match | Fitted to the install-guide covers; AX11 split into its own stencil |
| verkada/AD34, AD64, AW33 | match | Fitted as clean line work to the photos (LED grid, keys, both antennas whole); label pill dropped |
| verkada/AF64 | match | 3 x 3 speaker holes added; arcs fixed |
| verkada/bullet-cb53, remote-cr63 | match | Logo specks gone |
| verkada/remote-cr63-te | match | Own stencil from its own datasheet (was a stretch of CR63-E) |
| verkada/dome-cd22, dome-cd22-e, mini-cm42 | match | Logo dropped from the side views too |
| verkada/dome-cd43 | match | Shell gap fixed, LED dots round. CD63 / CD63-E still use this housing (see below) |
| verkada/dual-cy53, multi-ch53, fisheye-cf83, split-cm42-s, ptz-cp52, horn-bz11 | match | Fitted by the stopped worker; checked here. BZ11 horn back edge closed |
| verkada/NS151, NS261 | match | Straight sides, cap band, grille panel; NS261 slim bezel, faceted can, bracket, clamp dogs |
| verkada/NS631-E, sensor-sv2x | match | SV2x slot detail (sensor, vent holes, button) added |
| verkada/TS12 | match | 352 grille holes and the button ring as true circles |

## Left

1. EEB2, PTH-4.5, 99EL and Argus-60 have no maker drawing: they are drawn from published sizes. PTH-4.5 should be tied to one current hinge (McKinney QC or Hager ETW) once its drawing is downloaded.
2. Verkada draws CD63 / CD63-E with a taller, straight-sided dome. They still share the CD43 stencil, scaled to their height.
3. Small blemishes: TK74 side outline is doubled (Verkada draws the heavy outline as a filled ribbon); CR63 arm screw is a plain circle; PTZ window chevron under the lens not drawn.
4. `VERIFY.md` was not regenerated; the overlay sheets for this round are not committed (scratch only).
