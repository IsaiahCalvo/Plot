# Product stencil audit, round 3 (independent)

Audited 2026-10-02 at commit `5bbcf2e` by an auditor who did not build or fix the library. `fixes-2.md` claims 51 of 55 looks match. Only what was seen on screen was trusted.

**Result: 31 of 55 looks pass. 6 have major defects and 18 have minor ones.** No model is out of date. One stencil still covers two looks (CD43 and CD63).

## How it was checked

1. Downloaded every source the JSON names, plus the maker's own refs, into the scratchpad (83 PDFs). Also downloaded sources the fixer did not use: the EEB2 photo in Securitron's current instructions, dormakaba's Argus 60 factsheet, and Verkada's `ns151-line` and `ns261-line` drawings from its product pages.
2. Rebuilt the library with `extract-products.py` in a scratch copy. The output matches the committed files byte for byte, so the sheets below show what ships.
3. Rendered every view next to its source at the same scale (60 px per inch) with `verify-stencils.py`: source, stencil, and overlay. The sheets are in `audit-3/sheets/<maker>-<id>.png`, scaled down to 2000 px at most.
4. For views the verifier has no source for (drawn or fitted), I paired the stencil with the maker's drawing or photo myself. Defect crops are in `audit-3/*.png`.
5. Rendered every model that shares a stencil from its own datasheet, to check it really looks the same.
6. Checked models are current against Verkada's End-of-Sale list (help.verkada.com sitemap, 2026-10-02). None of the kept Verkada models is listed. Securitron EEB2 is listed at ADI. dormakaba published Argus 60 factsheets in 2025.
7. `vitest run test/product-stencils.test.ts` passes (10 of 10). The test does not catch any defect below.

## Major (would read wrong on a shop drawing)

| Look | Defect | Picture |
|---|---|---|
| `allegion/EPT-10` | 1. The side view draws each half 0.69 in deep. Von Duprin template 40250 gives each half a 1-5/8 in body, so the side is less than half as deep as it should be. 2. The template draws the pivot as two dashed (hidden) circles. The stencil draws one solid circle, which reads as a visible hole. 3. The catalog says the stencil is 1.25 in wide, but it is 0.75 in (the template's width). The doc is out of date. | `audit-3/allegion-ept10-side.png` |
| `allegion/99EL` | Still drawn by hand. 1. No latch bolt and no sloped nose at the latch end (see the photo in `audit/allegion-99el.png`). 2. There is a circle on the case that is not on the device. 3. The touchpad runs about 85 % of the rail. On the device it stops at about 60 %. | `audit-3/sheets/allegion-99EL.png` |
| `assa-abloy/PTH-4.5` | A generic hinge, not tied to any current product. It breaks two of Isaiah's rules: current products only, and match the maker's drawing. `fixes-2.md` says this too. | sheet |
| `verkada/dome-cd43` | CD63 and CD63-E share this stencil. Verkada draws them with a taller, straight-sided dome with vertical lines, so they are a second look. | `audit-3/verkada-cd43-vs-cd63-maker.png` |
| `verkada/NS151` | Verkada publishes an orthographic line drawing on the NS151 product page. The stencil does not match it. The stencil has a cap band across the top and a grille panel the full width of the face. Verkada's drawing has no cap band, and its rounded grille panel covers about half the width over the full height. The side view repeats the front. | `audit-3/verkada-ns151-front.png` |
| `verkada/NS261` | Verkada's `ns261-line` side drawing has a flat-topped can with vertical channels, a center bracket panel, clamp dogs, and base blocks on the bezel. The stencil adds chamfered top corners and a carry handle above the can, neither of which is in Verkada's drawing. It also leaves out the channels, the panel, and the base blocks. | `audit-3/verkada-ns261-side.png` |

## Minor (visible blemish or small mismatch)

| Look | Defect | Picture |
|---|---|---|
| `allegion/6300` | The side view keeps a dimension extension line, a free vertical stroke above the strike at the top left. | `audit-3/allegion-6300-side-top.png` |
| `assa-abloy/EEB2` | A maker photo does exist (Securitron's current EEB2/EEB3N instructions, p1), so the fixer's "no picture" is wrong. Against it, the button bezel sits about 0.25 in too high and is a little too wide. | `audit-3/assa-eeb2-front.png` |
| `assa-abloy/HES-1006` | In the top view, the keeper barrel circle crosses outside the body outline at the left, and the hook curve is wobbly. HES draws the circle inside the hook. | `audit-3/assa-hes1006-top.png` |
| `assa-abloy/M62` | The side view has two short loose ticks on the strike plate that touch nothing. | sheet |
| `axis/multi-p373x` | 1. The vent slots on the left and right of the bottom view are garbled: half-filled blobs and open slot outlines. 2. Four lens rings (bottom view) and two ovals plus a ring (side view) were added. They are not on Axis's drawing. Keep them only if Isaiah wants a lens schematic. | `audit-3/axis-p373x-vents.png` |
| `axis/multi-p374x` | 1. The outer rings of the bottom view are ragged and doubled, with tiny tick marks. Axis draws them smooth. 2. The same added lens marks as P373x. | `audit-3/axis-p374x-rings.png` |
| `misc/Argus-60` | Drawn by hand. dormakaba's factsheet photo shows large radii on the cabinet's top ends and two panels per side with a seam. The stencil has small corner radii and no seam. | sheet; [dormakaba Argus 60 factsheet](https://dormakaba-res.cloudinary.com/image/upload/v1745406008/dormakaba-prod/1550735883-dormakaba-sensorschleuse-argus-office-60-factsheet-de.pdf) |
| `schlage/LE` | The ring on the cylinder face is open at the bottom (a C shape). It was cut when the PRIMUS text was removed. | `audit-3/schlage-le-cylinder.png` |
| `verkada/AD64` | The keys sit about 0.1 in right of where the photo puts them (see the overlay). | `audit-3/verkada-ad64-front.png` |
| `verkada/dual-cy53` | The "side" view has no Verkada reference. Verkada draws front, bottom and back only. | sheet |
| `verkada/multi-ch53` | Four lens rings in the bottom view, and two ovals plus a ring on the side, were added. They are not on Verkada's drawing. | sheet |
| `verkada/ptz-cp52` | 1. The side view is the front outline plus one strip, taken from a 3/4 photo, so it shows no lens housing. 2. The chevron under the lens window is not drawn. | sheet |
| `verkada/remote-cr63` | The two screw holes on the bottom cover plate (side view) are left out. | sheet |
| `verkada/remote-cr63-te` | Same as CR63. | sheet |
| `verkada/sensor-sv2x` | The photo shows three columns of holes in the slot. The stencil draws two. | sheet |
| `verkada/TD33` | All detail (grille holes, lens rings) is drawn at the heavy 0.35 pt outline weight, so the grille prints as a dark block. A blank patch is left where the contactless icon was. | sheet |
| `verkada/TD53` | Same as TD33. | sheet |
| `verkada/TD63` | Same as TD33. Also, the key legends are garbled: "3" is broken, "8" reads as "0", and "6" and "9" are blobs. | `audit-3/verkada-td63-keys.png` |

## Pass (matches the maker's drawing or photo)

`allegion/6211`, `assa-abloy/HES-9600`, `axis/dual-p470x`, `misc/1078C` (photo), `misc/2202A`, `misc/DS160` (photo), `misc/FG-1625` (photo), `schlage/AD-400`, `schlage/L9000-case`, `schlage/L9000`, `schlage/NDE`, `schlage/XE360-exit`, `schlage/XE360-mortise`, `verkada/AC12`, `verkada/AC62`, `verkada/AD34`, `verkada/AF64`, `verkada/AW33`, `verkada/AX11`, `verkada/bullet-cb53`, `verkada/controller-ac43`, `verkada/dome-cd22`, `verkada/dome-cd22-e`, `verkada/fisheye-cf83`, `verkada/horn-bz11`, `verkada/mini-cm41-e`, `verkada/mini-cm42`, `verkada/NS631-E` (3/4 photo only), `verkada/split-cm42-s`, `verkada/TK74`, `verkada/TS12`. That is 31.

The side views of AC43, AX11, AC62, AD34, AD64, AW33, SV2x and NS631-E are drawn from published sizes because no maker side view exists. They have no blemishes, but they are unverified.

## Models that share a look

I rendered each model from its own datasheet. These pairs look the same: CD22/CD32, CD22-E/CD32-E, CM42/CM22, CB53-E/CB53-TE/CB63-E/CB63-TE, CY53-E/CY63-E, CH53-E/CH63-E, CP52-E/CP63-E, CD43/CD43-E/CD53/CD53-E, and the Axis P373x and P470x families. Only CD63 and CD63-E do not belong where they are (see Major).

## Compared with `fixes-2.md`

The fixer counts 51 matches and 4 schematic looks (99EL, PTH-4.5, EEB2, Argus-60). Of the 51 matches, 4 are major misses (EPT-10, CD43 shared by CD63, NS151, NS261) and 16 have minor defects, so 31 pass. Of the 4 schematic looks, 2 are major (99EL, PTH-4.5) and 2 are minor (EEB2, Argus-60). The fixer's own list of what is left (CD63, PTH-4.5, the CP52 chevron) is confirmed.
