# Fixes, round 3: Rock Center camera typicals

Answers [cameras-rc-col-reaudit-3.md](cameras-rc-col-reaudit-3.md): 3 device-art defects in RC P3, Q1 and P4. Not a PASS claim; the independent auditor re-audits. Only Rock Center art and scenes were touched (no Galaxy, 550 or Columbia file).

## Where the art comes from
Schneider's three mount pictures are gray rasters, not vectors, so there is no line work of his to lift from the PDF. What the PDF does give is each picture's pixels and its placement matrix, and both were used:
- **His pixels.** Each mount is now stored in his picture's own pixel frame, with a zero-width frame at the picture's ink box (the same box `scene_lift_pdf.ink_box` gives the scene). `placeArt` then maps his pixels onto his box one to one, also after the box is turned.
- **His matrix.** Q1's and P4's pictures have a negative x scale: he placed both flipped left to right. The scenes turned Axis's art 7 and 5 degrees but never flipped it, which put P4's right clip about 3 pt right of his and moved Q1's ring. Both mounts are now Axis's line work mirrored as he placed it.

New code: `scripts/typical-gen/camera_art_rc.py` (builds the three assets, `--splice` writes them into `camera-art.ts`; `extract-camera-art.py` also adds them when it rebuilds the file) and `scripts/typical-gen/camera_art_rc_strokes.py` (the strokes traced off his pixels). `scene-regions/rc.json` names the new art with `use`, and `lift-scene.py` re-lifted rc-p3, rc-p4 and rc-q1.

## Defect by defect
**cam-rc-p3, 1. TQ5001-E wall mount was a bare outline** → fixed. Art `axisTQ5001Erc`, traced from his 118 x 196 px picture as clean line work (straight lines and arcs), turned 90 degrees onto his box. It now has his back plate as a heavy rounded box with its inner rectangle and the sagging bottom lines. It also has the flange strip against the wall with its heavy end and posts, the arm's root line, the two inner lines along the arm's underside, the line down the middle, and the two lines inside the top edge. At the elbow it has the step over the pendant kit: the inner lines closing on the line across the arm, the small block beside the heavy edge, and the rounded end. Line weights follow his strokes: 3 px black is 1.0 pt, 2 px is 0.65 pt, 1 px black is 0.4 pt, 1 px gray is 0.3 pt, and faint lines are 0.22 pt. The lift no longer traces this picture (`trace` is off). Crops: `rc-p3-wall-mount.png`, `rc-p3-elbow.png`.

**cam-rc-q1, 1. TP3201 trim ring too long and too deep** → fixed. Art `axisTP3201rc`. Above the can's top edge (his row 51) it uses Axis's TP3201 clips and can, which fit his picture, mirrored. Below that, Axis's ring sits about 3 px lower than his and is shaped differently, so his own lines are traced. Those are the can sides, the collar, the ring's top line, its gray inner line, the heavy lower line, the ring's faint lower edge and the band under it. The ring now starts and ends where his does, and the body's left wall is on his. Crops: `rc-q1-mount.png`, `rc-q1-ring.png`.

**cam-rc-p4, 1. TQ3201-E right clip and ring 2 to 3 pt off** → fixed. Art `axisTQ3201Erc`: Axis's TQ3201-E line work, mirrored as he placed it, on his ink box. In his own (unflipped) pixel frame Axis's art already matched every clip and the ring within about 1 px. The offset came only from the missing flip. Crops: `rc-p4-mount.png`, `rc-p4-ring.png`.

Each crop is Schneider | Plot | overlay at 400 dpi (red = Schneider only, blue = Plot only, black = both). His pictures are gray rasters, so light gray lines of his read as "Plot only" where Plot draws them crisp.

## How it was checked
- Review set rebuilt with `REVIEW_ONLY=cam-rc-p3,cam-rc-p4,cam-rc-q1 SCHNEIDER_DIR=... node --experimental-strip-types scripts/typical-gen/review.mjs`. It wrote only those three regions; Schneider's PNGs and `manifest.json` did not change.
- 400 dpi with `scene-check.mjs` (Chromium for Plot, PyMuPDF for Schneider), read side by side and as overlays at 1x to 5x zoom.
- Offset by cross-correlation (blurred ink, ±10 px search at 400 dpi) on each mount. Every one is now within 1 px (0.18 pt):

| Spot | Before: offset, match | After: offset, match |
|---|---|---|
| P3 wall mount, whole | 0.18, 0.18 pt; 0.48 | 0.18, 0 pt; 0.90 |
| Q1 ring and band | 0.18, 0 pt; 0.85 | 0, 0 pt; 0.97 |
| Q1 clips and can | 0, 0 pt; 0.74 | 0.18, -0.18 pt; 0.86 |
| P4 ring | 0, -0.18 pt; 0.78 | 0, -0.18 pt; 0.94 |
| P4 clips | -0.18, 0.18 pt; 0.77 | -0.18, 0.18 pt; 0.94 |

Mismatch at 400 dpi (scene-check share of inked pixels that differ): rc-p3 15.9% → 10.2%, rc-p4 10.9% → 8.6%, rc-q1 10.8% → 8.6%.

**Nothing else moved.** In each of the three review SVGs, the only elements that changed are the mount art. P3 lost one traced path and gained the new strokes. P4 and Q1 each swapped their one art path, and Q1 gained its traced ring lines. Each also gained the invisible frame path. Every other element (construction, text, leaders, key, notes, wiring, the camera and pendant-kit art) is byte-identical. When re-lifted on this machine, each scene's sheet frame line came out 0.0001 in off (a PyMuPDF float difference). Those three lines were put back to the committed values.

Seen and left alone, outside these defects: in P3, his pendant kit's top plate (the TQ3101-E, not the wall mount) still differs at 400 dpi as it did before this round. The last re-audit passed it.

`npx tsc -p tsconfig.json --noEmit` is clean and `npx vitest run --maxWorkers=1 --exclude "**/*walk*"` passes 1538 tests (17 skipped). Three files fail before any typical code runs: `title-block-pixels`, `notes-typing` and `viewport-mode` throw "No Plot server" because they need a running app server, which this VM does not have.
