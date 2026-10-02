# Fixes, round 2: Rock Center and Columbia camera typicals

Answers [cameras-rc-col-reaudit.md](cameras-rc-col-reaudit.md) and [cameras-rc-col-reaudit-2.md](cameras-rc-col-reaudit-2.md): 10 defects in 8 regions. Not a PASS claim; the independent auditor re-audits.

## How it was checked
`scripts/typical-gen/scene-check.mjs` renders Plot's column (Chromium, embedded Carlito) and Schneider's column (PyMuPDF) at 300 dpi. Each sheet in `cameras-rc-col-fixes-2/` is Schneider | Plot | overlay of one spot at 300 dpi (some scaled down to fit): red is Schneider only, blue is Plot only, black is both. Schneider's device pictures are gray rasters, so light gray lines in his picture read as "Plot only" where Plot draws them crisp.

## Defect by defect

**cam-rc-n3, 1. Window ran past his column rule** → fixed. Every window now follows Schneider's column rules, read from the PDF (vertical lines from the top border to the bottom border): p95 at 576; p96 at 360 and 886.5; p97 at 477 and 828; p98 at 378, 666 and 1044; p99 at 378 and 666; Columbia p67 at 320.3, 590.4 and 853.2, p68 at 363.4. N3 is now 58 to 360 pt and carries none of P1's words, slashes or slab (`rc-n3-window.png`).

**cam-rc-p1, 1. Window cut off P1's own column** → fixed. P1 is 360 to 886.5 pt. "Ceiling Slab", "Finished Ceiling", the "Note:" heading, the whole note line, both slab ends, "thru J-hooks or 3/4" conduit" and "Telecom Outlet" are all whole (`rc-p1-window-left.png`, `rc-p1-window-right.png`).

**Every other window** → moved onto his rules too: N1 58-576, N2 576-1111.6, P2 58-477, P3 477-828, P4 828-1112, Q1 58-378, Q2 378-666, O1 666-1044, P5 58-378, R1 378-666; Columbia N1 58-320.3, N2 320.3-590.4, N3 590.4-853.2, O1 853.2-1112, O2 58-363.4. A script checked every word and every path on the five RC pages and two Columbia pages: no word or shape owned by a window crosses its edge, and nothing from a neighbour reaches in. The only hit is Columbia N2's revision cloud, which is left off by ruling. The bound words (`binds.json`) moved with the window edges.

**cam-rc-p1, 2. Surface view camera outline** → fixed. Schneider's picture in P1 (both views), P2 (both views), P3 and P5 is one raster, the same image he uses for the P3265-LV in N1, N2 and N3 (same pixels, xref hash f83fba01), whatever the key names. So these boxes now take Axis's P3265-LV drawing (`use: axisP3265LV`, the drawing N1 to N3 pass with): the wide flat body over the clear hemisphere, at his box (`rc-p1-surface-camera.png`).

**cam-rc-p2, 1 and 2. Recessed and concrete view cameras** → fixed. Same picture, same art: the side-view dome with its flanged body, turned 90 degrees as in N2, filling his 0.40 x 0.58 in. box (`rc-p2-camera-recessed.png`, `rc-p2-camera-concrete.png`).

**cam-rc-p3, 1. Camera under the pendant kit** → fixed. P3265-LV art in his box. His pendant-kit picture is opaque and painted after the camera, so it hides the camera's top; the art now keeps the camera picture's place in paint order (`under` in `rc.json`, `lift-scene.py`), so the kit's white hides the same top band, and the body, its dark band and the hemisphere sit where his are (`rc-p3-camera.png`).

**cam-rc-p5, 1. Camera** → fixed, as P2 (`rc-p5-camera.png`).

**cam-rc-r1, 1. P4705-PLVE art** → fixed. A new art view, `axisP4705PLVEfront`: Axis's own P4705-PLVE front view (the one showing both domes) lifted from the dimension drawing, without the weathershield, as Schneider shows it, and hung from its base. It fills his 0.80 in. box: wide housing with the notch, both domes and the centre block (`rc-r1-camera.png`).

**cam-rc-q2, 1. P3265-LVE side view** → fixed by tracing. His picture is not any Axis view: its base is cut through by the conduit notch into a tab, a left block and a right block, and the shield stands straight. Axis's P3265-LVE and P3245-LVE side views have a whole base and a tilted shield. So his picture is traced to clean line work (straight lines, the dome as a true circular arc), read off his 109 x 110 px raster on its pixel grid (`scripts/typical-gen/camera_art_traced.py`, art `axisP3265LVEwall`): flat shield at his height, the tab on top at the back, the separate lower block, the hood with its slot and a visible dome (`rc-q2-camera.png`).

**cam-col-o2, 1. Delta 4 fragment** → fixed. The delta triangle runs from 336.6 to 354.6 pt; the drop box now covers it (328-358), so the whole delta is gone (`col-o2-delta.png`).

## Mismatch after the fixes
Share of inked pixels that differ (scene-check, 300 dpi, 1 px tolerance). What is left is device art drawn crisp where his is a gray raster, sub-pixel glyph edges, and on Columbia the revision clouds left off by ruling.

| Region | Before | After |
|---|---|---|
| rc-n3 | 5.8% | 5.8% |
| rc-p1 | 7.8% | 5.3% |
| rc-p2 | 10.2% | 5.7% |
| rc-p3 | 14.2% | 11.6% |
| rc-q2 | 5.1% | 4.3% |
| rc-p5 | 8.5% | 5.0% |
| rc-r1 | 7.4% | 5.1% |
| col-o2 | 24.4% | 30.8% (the window now runs to his rule at 363.4, so more of the cloud that is left off falls inside it) |

## Tooling
- `extract-camera-art.py`: a `CUT` table keeps or drops parts of a view (the P4705-PLVE weathershield), and the traced pictures join `camera-art.ts`.
- `lift-scene.py`: the art option `under`.
- `review-cameras.mjs`: the RC and Columbia crop windows follow the same column rules.

## Second pass (after merging the base)
The work above was committed as WIP, then `claude/gallant-brahmagupta-12ilw6` was merged (new camera shapes and mounts, view-cone lens data). It merged clean; none of the base's camera files were overridden. The review set for the 16 RC and Columbia regions was rebuilt with `review.mjs` (`REVIEW_ONLY`, so the 550, Galaxy and AV entries stay as they were), and every region was checked again with `scene-check.mjs` at 400 dpi.

What the 400 dpi pass found and fixed:
- **cam-rc-q2, line weights of the traced P3265-LVE.** The outline matched, but every stroke was thin. His raster draws the base, its two blocks and the body's front edge two source pixels wide, the hood, dome and shield one pixel dark, and the inner lines one pixel gray. `camera_art_traced.py` now has three weights (0.6, 0.35, 0.22 pt) set stroke by stroke to match (`rc-q2-camera-400dpi.png`: Schneider | Plot | overlay).

Shared file touched: `src/document/typical-gen/symbols/camera-art.ts`, the `axisP3265LVEwall` entry only (used by RC Q2 alone). It was spliced in from `camera_art_traced.py`; no other entry changed.

Checked at 400 dpi and holding: the N3/P1 window edges, P1 surface camera, P2 recessed and concrete cameras, P3 camera under the pendant kit (same crisp-art departures from his raster as N1, which passed), P5, the R1 two-dome front view (bands within about 1 pt), and Columbia O2 with the whole delta gone.

| Region | Mismatch at 400 dpi |
|---|---|
| rc-n1 | 7.7% |
| rc-n2 | 9.1% |
| rc-n3 | 8.5% |
| rc-p1 | 8.1% |
| rc-p2 | 9.1% |
| rc-p3 | 15.9% (his wall mount and pendant kit are gray rasters with interior shading) |
| rc-p4 | 10.9% |
| rc-q1 | 10.8% |
| rc-q2 | 7.0% |
| rc-o1 | 6.2% |
| rc-p5 | 8.3% |
| rc-r1 | 7.5% |
| col-n1 | 21.7% (revision cloud left off by ruling) |
| col-n2 | 13.4% (cloud) |
| col-n3 | 8.1% |
| col-o1 | 8.7% |
| col-o2 | 33.8% (cloud and delta left off by ruling) |

Mismatch runs higher than the 300 dpi table above because thin raster lines cover more pixels at 400 dpi; the pass/fail reading is by eye.

`npx tsc -p tsconfig.json --noEmit` is clean and `npx vitest run --maxWorkers=1 --exclude "**/*walk*"` passes 1485 of 1485.
