# Bogen paging and LENS stencils

2026-10-02. Gaps 4 and 5 of `docs/reference/edc-project-gaps.md`: paging is 14 % of EDC's jobs and LENS 8 %. This adds 17 looks covering 36 models in three new maker folders: `bogen/`, `lens/` (STI, Tomar, American Time parts EDC sells as LENS) and `algo/`.

Every view was rendered next to its source at the same scale with `verify-stencils.py` (source | stencil | overlay) and looked at by eye. The sheets are in `bogen-lens/<maker>-<id>.png`. Views with no orthographic maker drawing say so below.

Rerun: download the PDFs named in `scripts/typical-gen/product-sources/{bogen,lens,algo}.json` into `<dir>/bogen/`, `<dir>/lens/` and `<dir>/algo/` (Algo and LENS files can share one folder). Tomar's R37 drawing is a JPG: wrap it as a one-page PDF named `tomar-r37-dimensions.pdf` (1 px = 1 pt). Then run `python3 scripts/typical-gen/extract-products.py <dir> bogen lens algo --manifest m.json` and `python3 scripts/typical-gen/verify-stencils.py <dir> m.json <out> bogen/ lens/ algo/`.

## What is used where (ClickUp survey)

- **Paging**: EDC installs Bogen Nyquist IP speakers and Bogen analog speakers. On a big high school that means speaker-clocks (NQ-S1810WBC), 2x2 drop-ins (CSD2X2), wall baffles, MB8 metal boxes, SPT15A horns, and call switches. The AV typicals (V1 to V3, V7, V8) use the S86T725PG8WBR ceiling speaker on an RE84 can and TB8 bridge, the WBS8T725BR wall baffle, the SPT15A horn, NQ-S1810CT/WT and NQ-E7020.
- **LENS**: the New Hanover County design doc (ClickUp, Aug 2026) and the NWR7 proposal give the parts. Each school gets a LENS IP headend and expansion, RECT37 strobes (9 outdoor, 4 indoor), 3 PoE lockdown buttons, an ATS sign board with its integrator, an Algo 8180, and Nyquist I/O. The proposal adds the BOM codes: LENSRECT37B "Strobe/Beacon Rect 37 w/ bezel (BLUE)", LENSRECT16B, LENSLD1 "Bright Blue Lock Down Button w/ Key to Reset", LENSBE3 three-button enclosure, LENSEADV3 "ATS Dynamic Display 22''", LENSEAIV3 integrator, LENSWRI1 RF receiver, LENSEXP-2 expansion.

## Looks added

| Look | Models | Views | Method and source | Check |
|---|---|---|---|---|
| `bogen/ceiling-s86` | S86T725PG8W, -WBR, -WVR, -WVK, -U, -UBR, S810T725PG8W, -U | bottom, side | Bottom lifted from Bogen's S86/S810 grille drawing (spec sheet p2, vector). The dots are dropped and the perforated field is drawn as a 6.6 in circle. Side uses Bogen's own 8 in speaker side art (connectivity drawings) over the 13 in grille at the published 3-1/4 in depth | IoU 0.994 |
| `bogen/ceiling-nq-s1810ct` | NQ-S1810CT-G3, NQ-S1810CT-T1 | bottom, side | Fitted to Bogen's NQ-S1810CT-G2 photo: a larger perforated field (0.6 of the grille) and 4 rim screws. Side is the same speaker art plus the VoIP module | photo, by eye |
| `bogen/RE84` | RE84 | side, top | Drawn at 12-1/4 dia x 4-1/2 in. Bogen's silhouette is not to scale (3.7 : 1) | by eye |
| `bogen/TB8` | TB8 | plan | Drawn at 23-3/4 x 14-1/2 in, proportioned from Bogen's photo | by eye |
| `bogen/CSD2X2` | CSD2X2, CSD2X2VR, CSD2X2VRU | bottom, side | Drawn at 24 x 24 x 4-7/8 in. The can's width is read off Bogen's 3/4 sketch | by eye |
| `bogen/WBS8` | WBS8T725, -BR, -V, -BRV, WBS810T725 | rear, side, top | Rear and side lifted from Bogen's line drawings (vector), fitted to 9-1/2 x 9-1/2 x 5-1/4 in. Bogen draws them 7 % tall. Top drawn | IoU 0.999 / 0.983 |
| `bogen/MB8TSQ` | MB8TSQ, MB8TSQVR | front, side, top | Drawn at 11-5/8 square x 4-1/4 in. Grille and screws are read off Bogen's photo | by eye |
| `bogen/MB8TSL` | MB8TSL, MB8TSLVR | front, side, top | The same face, on a side 5-3/8 in deep at the top and 3-1/8 in at the bottom | by eye |
| `bogen/nq-s1810wt` | NQ-S1810WT-G3 | front, side | Front fitted to the G2 photo. Side is the enclosure profile from Bogen's install guide Fig. 5, at 9.2 x 10 x 5.2 in | 0.972 front. Side matches by eye; its IoU (0.11) is low because Bogen's outline is not closed |
| `bogen/nq-s1810wbc` | NQ-S1810WBC | front, side | Front fitted to Bogen's photo: grille, display bezel, window and flasher bar. Side is Fig. 5 (a 4.25 in box, which matches the spec sheet) plus the grille, 4.8 in in all | 0.987 / 0.957 |
| `bogen/SPT15A` | SPT15A | front, side | Drawn at 9 in dia x 9-1/4 in. Bogen shows only a 3/4 photo | by eye |
| `bogen/NQ-E7020` | NQ-E7020, NQ-E7020-G2 | front, side | Front lifted from Bogen's spec sheet drawing (vector) with its decora plate, fitted to a standard 2-3/4 x 4-1/2 in plate. The opening comes out at 1.30 x 2.65 in, matching the standard. The Bogen mark is dropped | IoU 1.0 |
| `lens/LD1` | SS2470LD-EN | front, side | STI's Universal Stopper cover, lifted from STI's install sheet Fig. 1 (vector). STI's own 4.90 and 6.80 in dimensions give the scale. The blue Stopper Station inside (3.25 x 4.87 in, octagon shroud) is placed from STI's station drawing | IoU 0.98 / 0.995 |
| `lens/RECT37` | RECT37 | front, top, side | Fitted to Tomar's R37 dimension drawing (Tomar's current 3 x 7 in head): 7.23 x 3.04 x 1.171 in, with screws on 6.550 x 2.375 in centers | 0.85 / 0.97 / 0.93 |
| `lens/EADV3` | EADV3 | front, side | Drawn at 20-13/16 x 12-9/16 x 1-3/8 in with the 21.5 in screen. American Time shows only perspective photos | by eye |
| `algo/8180` | 8180, 8180-IC | front, side | Front fitted to Algo's G2 photo at 4 x 7 in: the slot grille, panel seams, and mic pill. Side drawn | 0.73 (white-on-white photo), by eye |
| `algo/8186` | 8186, 8186-IC | back, side | Back fitted to Algo's back photo at 6.6 x 11 in. Side drawn from the 10.5 in depth | 0.95 |

No logos or words are drawn. There are no dimension lines. Every view is at full size in inches.

## Could not source

- **LENS IP headend, LENS expansion chassis, the 3-button enclosure (LENSBE3), the RF receivers (LENSWRI1), and the ATS integrator (LENSEAIV3).** These are EDC's own parts or have no published size. `lens.md` gives no sizes, so nothing is drawn.
- **Tomar RECT-37 bezel and EDC's sign plate.** Tomar gives the bezel only as 8.13 x 3.94 in outside, and EDC's "School Emergency When Flashing" plate has no source. The lamp is drawn; the bezel is not.
- **RECT16 strobe (LENSRECT16B).** Tomar gives 4.5 x 1.25 x 0.75 in but has no drawing. It was left out until the model is confirmed.
- **"Armadillo" speaker and "A6TW"** from the survey. No Bogen product by those names was found. The VRS3 is Bogen's current vandal-resistant speaker, but nothing ties it to "armadillo".
- **Nyquist head-end** (controller, NQ-A4060/A4120 amps, NQ-E7030 bridge, I/O): rack gear. It was out of scope here; the rack work is another agent's.
- STI's SS2000 install PDF on Grainger failed to download (proxy 502). STI's series data sheet and Universal Stopper sheets were used instead.

## Questions for Isaiah

1. Please send a photo or the part number of the LENS IP headend and the expansion chassis, with their enclosure size.
2. Please send a photo or the part number of the RECT37 strobe as EDC mounts it, with its bezel, back box and sign plate. Is it a Tomar RECT-37 head, or the newer R37?
3. Please send a photo or the part number of the lockdown button. EDC's legend shows STI's blue Stopper Station under a clear cover, so I drew the SS2470LD-EN. The New Hanover doc calls it a PoE button; what makes it PoE?
4. Please send a photo or the part number of the three-button enclosure (LENSBE3) and the indoor RF receiver (LENSWRI1).
5. Please send a photo or the part number of the "armadillo" speaker and the "A6TW" from the high school paging job.

## Left

1. The NQ-S1810WT-G3 side uses the WBC guide's enclosure art stretched to the published 5.2 in depth. The G3 guide reuses that art, so it is not a WT-specific drawing.
2. The SPT15A, EADV3, CSD2X2, RE84 and TB8 views, the MB8 faces, and the Algo sides are drawn from published sizes with inner detail read off photos. Treat inner positions as proportions.
3. The contact sheets (`<maker>.png`, `all.png`) were not regenerated, because that rewrites every maker's sheet while another agent is importing vendors. Run `stencil-sheet.mjs` after both merges.
