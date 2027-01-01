# Re-audit: is each earlier defect fixed?

The earlier audit is in [av.md](av.md), [av-regions.md](av-regions.md) and [av-regions-2.md](av-regions-2.md). The fix log is [av-fixes.md](av-fixes.md). Each line was checked on the 300 dpi whole renders, not on the fix log. "Partly" and "No" lines are carried into the new defect count in [av-reaudit-regions.md](av-reaudit-regions.md).

## Global

| Item | Status | What I saw |
|---|---|---|
| G1 junction box | Partly | Boxes added. The PoE ones follow N1. The speaker, horn, siren, switch and attenuator ones put the device inside the box (new R2). |
| G2 telecom outlet / patch cord | Yes (field); No (rack) | V5–V8 are right. V10 puts a wall-style Telecom Outlet in a rack (v10-wiring 7). |
| G3a text beside line | Yes | |
| G3b to center | Yes | |
| G4 notes | Yes | |
| G5 wall views | Partly | Sections added, but floor to ceiling at tiny scale, unhatched (new R3, R4). |
| G6 ceiling labels | Yes | |
| G7 titles | Yes | |
| G8 cable codes | Yes | U1–U4: no hits in 20 Schneider PDFs (own scan). No DC or AC codes. |
| Letter S | Yes | V family. |

## Regions

| Earlier defect | Status | Note |
|---|---|---|
| s1-sections 1 rails on gypsum | Yes, with a new conflict | The rails now sit on framing, but note 3 says "independent of the ceiling". |
| s1-sections 2 callouts | Partly | The bubbles are fine. The leaders now cross each other and the can. |
| s1-sections 3 G6 | Yes | |
| s1-sections 4 key item 4 | Yes | |
| s1-sections 5 cable termination | Yes | |
| s1-wiring 1 free-air splices | Partly | The splices are now inside the can. They are still splices, not a loop on the screws, and a hop was added. |
| s1-wiring 2 tag at speaker 1 | Partly | Each can has a tick. The last cable has no label box. |
| s1-wiring 3 | Yes | |
| s1-transformer 1 25/70 V | Yes in principle | Taps are now listed. Screw count 10 vs Bogen's 8. |
| s1-transformer 2 terminal names | No | Still not printed anywhere Bogen shows. |
| s1-transformer 3 coil wiring | Partly | The leads stop short of the screws. |
| s2 1, 2, 4 | Yes | 7'-6" to center, beside the line, no layout guidance. |
| s2 3 wall / box keyed | Partly | The box is named on a leader. The wall form is R4. |
| s2 5 box in wiring | Partly | Added, but the baffle is drawn inside it. |
| s3-elevations 1–4 | Yes | |
| s3-wiring 1 screws 1/2 | Yes | |
| s3-wiring 2 tap position | Yes | |
| s3-wiring 3 horn art | Yes | |
| s3-wiring 4 box | Partly | R2. |
| s4-wiring 1 relay drawn | Yes | N.C., COM, N.O. and the blade are drawn, but the GND STRT screw is left off. |
| s4-wiring 2 source in system | Partly | The UTI1 is in V10, but its link to the MVP is wrong (v10-wiring 1–2). |
| s4-wiring 3 height | Yes | 7'-6" (M3 rule). |
| s4-wiring 4 operation | Yes | The block is there. Its content raises v4-wiring 6. |
| s4-wiring 5 | Partly | Code U3 is right. Box and wall: R2, R4. |
| s5 1 NFPA whole lens | Yes | The span is a constant (v5-elevation 4). |
| s5 2 operation | Yes | |
| s5 3 G2/G3a/G5 | Yes / Yes / Partly | |
| s6-elevation 1–4 | Yes | |
| s6-elevation 5 | Partly | The operation block is fine. The wall view is crowded (R3). |
| s6-wiring 1–2 | Yes | |
| s7-sections 1 outlet | Yes | |
| s7-sections 2 S1 repeats | Partly | Same leader and support issues as V1. |
| s7-sections 3 | Yes | |
| s8 1 switch routed | Yes | |
| s8 2 text / references | Yes | |
| s8 3 reference / GND | Partly | Speaker side matches Bogen. Call switch names have no source. |
| s8 4 U2 label | Yes | The tick at the speaker end is missing. |
| s8 5, 6 | Yes | |
| s8 7 | Partly | R2. |
| s9 1 lead words | Yes | |
| s9 2 out cable / COM splice | Partly | The splice is right and the label box is there. No code tick in the box. |
| s9 3, 4 | Yes | |
| s10-wiring 1 jack and cord | Partly / wrong | The jack and cord are drawn, but into the wrong port and mode for FXS. |
| s10-wiring 2 power as field cables | Yes | Codes removed. The UTI1 power that came with the fix is missing. |
| s10-wiring 3 GND | No | GND is drawn, but the factory COM–GND clip is ignored, so "COM floats" is false. |
| s10-wiring 4 text breaks | Yes | |
| s10-wiring 5 G2, G1, legend | Partly | Rack and port legend fine. Outlet in a rack. |
| s10-backboard 1 rack | Yes | |
| s10-backboard 2 connections / dims | Partly | One cord and one receptacle drawn. Two more cords are needed. |
| s10-backboard 3 leader | Yes | |

Fix-log claims that turned out false: "the line loops in and out on each speaker's own screws" (s1-wiring 1), "COM floats" (s10-wiring 3), and the FXS/FXO hookup credited to Bogen (s10-wiring 1).
