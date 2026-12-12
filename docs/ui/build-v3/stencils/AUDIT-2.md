# Product stencil audit, per stencil

Continues `AUDIT.md`. Same-scale sheet for every row: `audit/sheets/<maker>-<id>.png`. Extra crop pairs are named in the row. **Major** = would read wrong on a shop drawing; **minor** = visible blemish.

## Door hardware, misc (Allegion, ASSA ABLOY, misc, Schlage)

| Stencil | Views | Verdict | Defects |
|---|---|---|---|
| `allegion/6211` | face, side | PASS | Faceplate, keeper, body and leads match template 107222. (Screw holes are slightly polygonal at full size.) |
| `allegion/6300` | front, side | PASS | Logo text and leaders gone; matches. |
| `allegion/99EL` | front, side | Major | Ref: Access Hardware product photo (`audit/allegion-99el.png`). 1. The center case is a plain box; the real case has a sloped nose and a latch bolt, none drawn. 2. The touchpad runs almost the full rail; on the real device it sits next to the case and a narrower rail runs on to the end cap. 3. Side view is a generic rounded rectangle with one line, not the case profile (3-13/16 projection with the touchpad step). |
| `allegion/EPT-10` | front, side | Major | Ref: Von Duprin template 40250 (already downloaded; `audit/allegion-ept10.png`). 1. Each half has three #10-24 screws in a row across each end (12 total); stencil has one hole per end. 2. Plate is 9-1/16 long and narrower than drawn. 3. Side view omits the body (7-3/4 long, shorter than the plate) and flanges; it is a plain 9 x 1-5/8 box with a center line. |
| `assa-abloy/EEB2` | front, side | Major | No maker picture found (Securitron manual is text only); unverified. 1. Side view has no button projection in front of the plate; only a box behind it. 2. Button corner radius and screw positions are guesses. |
| `assa-abloy/HES-1006` | face, side, top | Minor | 1. Traced: inner keeper lines broken in face and side. 2. Top view outline wobbly; the latch-adjust screw and small holes dropped. |
| `assa-abloy/HES-9600` | front, side | Major | Ref: HES 9400/9600 instructions p4, the builder's cited URL (`audit/assa-hes9600-front.png`). 1. Keeper pocket is centered and small; HES puts it at the door-side edge, 1-1/16 wide, 2-5/8 tall. 2. Clearance holes and lockdown holes not shown. 3. Side view is a guessed trapezoid. |
| `assa-abloy/M62` | front, side | Major | Ref: Securitron M62 manual Fig. 1 (isometric). 1. Front stacks the armature under the magnet with a gap; installed, the armature sits against the magnet face, so in elevation it overlaps the magnet. 2. Mounting bracket and end-cap details schematic. |
| `assa-abloy/PTH-4.5` | front, side | Major | No maker named; generic. 1. Commercial 4-1/2 in full-mortise hinges have four staggered screw holes per leaf; stencil has three in a line. 2. Knuckle joints drawn as short ticks across the pin line; they read as stray dimension ticks. 3. Side view shows no barrel. 4. Not tied to a current model (pick McKinney QC/ElectroLynx or Hager ETW and use its drawing). |
| `misc/1078C` | front, side | Major | Ref: Edwards/Interlogix 1078CW-M photo (`audit/misc-1078c.png`); still sold as Edwards 1078C-M. 1. Side view is a plain rectangle; the real switch has a flange wider than the body, a ribbed collar and a narrower tail. 2. Magnet half not drawn. |
| `misc/2202A` | front, end, top | Minor | 1. The two screw heads in the front view are garbled blobs, not a screw with a cross. |
| `misc/Argus-60` | front, side | Major | Ref: dormakaba Argus 60 data (glass leaf top edge 990 mm = 39 in; 1060 mm total width, 650 mm passage, so each housing is about 205 mm = 8.1 in). 1. Glass wing top sits about 10 in below the cabinet top; dormakaba gives the leaf top at 39 in, same as the cabinet. 2. Cabinet drawn about 7 in wide instead of about 8.1 in. 3. Both views are plain outlines (no reader, no sensor strip). |
| `misc/DS160` | front, side | Major | Ref: DS160 product photo (`audit/misc-ds160.png`). 1. The lens window sits in a full-height recessed panel near one end; the stencil has a free-floating window and no recess. 2. The LED is beside the window on the inner side; stencil puts it on the outer side. |
| `misc/FG-1625` | front, side | Major | Ref: Honeywell FG-1625 data sheet photo (`audit/misc-fg1625.png`). 1. The real face is plain with one small mic/LED port about 1/3 down; the stencil invents a large center circle and a slot at the top. |
| `schlage/AD-400` | front, side, back, backSide | Major | `audit/schlage-ad400-front.png`, `-backside.png`. 1. Front lever clipped at the left edge (open end). 2. Back-view lever clipped at the right edge. 3. SCHLAGE logo badge kept. 4. The heavy outline is doubled (filled stroke turned into two parallel lines). 5. Polyline-only (2,234 straight segments in front) gives faceted curves. |
| `schlage/L9000-case` | case | PASS | Case, front, latch, deadbolt and cutouts match; no dimension marks. |
| `schlage/L9000` | edge | Minor | 1. Screw holes are ovals (stretched sideways); the template draws circles, so x and y were scaled differently when fitting the not-to-scale template. |
| `schlage/LE` | front, side, back, backSide | Major | `audit/schlage-le-front.png`, `-backside.png`. 1. Two SCHLAGE badges and the PRIMUS cylinder text and key logo kept. 2. backSide lever runs off the right edge, open. 3. Credential icon kept. |
| `schlage/NDE` | front, side, back, backSide | Minor | `audit/schlage-nde-clipboxes.png`. 1. SCHLAGE badge kept. 2. Front escutcheon outline is open on the right side as well as behind the lever. |
| `schlage/XE360-exit` | front, side, back, backSide | Major | 1. Side lever tip missing; a loose arc floats past the end. 2. A long door-face line remains down the left of the side view, with a short heavy mark at mid-height. 3. A heavy blob on the left edge of backSide. 4. SCHLAGE badge partly kept. |
| `schlage/XE360-mortise` | front, side, back, backSide | Minor | 1. SCHLAGE badge kept as a filled blob. 2. Side lever end has a notch where the clip box cut it. |

## Cameras and Axis

| Stencil | Views | Verdict | Defects |
|---|---|---|---|
| `axis/dual-p470x` | front, side, bottom | Major | `audit/axis-p470x-front-vs-true-front.png`. 1. "Front" is Axis's rear elevation; the true front with both lens domes is not used, so the 2-lens camera does not read as 2-lens. 2. Bottom view clipped at the bottom edge (outer rings open). 3. Front curves faceted (140 straight-facet joints). |
| `axis/multi-p373x` | side, bottom | Major | `audit/axis-p373x-side-clip.png`. 1. Side clip box cuts off the lower base: about 0.9 in of housing missing, top edge open with loose vertical stubs. 2. Small stray tick on the left edge of the bottom view (kept from the drawing). 3. Bottom rings faceted. 4. The four lenses do not show in any view (Axis hides them under the dome; add the 3/4 view or a lens schematic). |
| `axis/multi-p374x` | side, bottom | Minor | 1. Bottom rings are visibly faceted and doubled at full size; the Axis drawing is smooth. 2. Small fragments sit on the top edge of the side and bottom views (mount-plate details cut short). 3. Same as above: the four lenses do not show. |
| `verkada/bullet-cb53` | side, front | Minor | 1. Verkada logo left as four loose specks over the lens. |
| `verkada/dome-cd22` | front, side | Minor | 1. Verkada logo kept. |
| `verkada/dome-cd22-e` | front, side | Minor | 1. Verkada logo kept. |
| `verkada/dome-cd43` | front, side | Minor | 1. Shell curves simplified to about 80 straight segments (the source uses 1,742); facets show at full size. 2. LED dots kept as diamond specks. 3. CD63 and CD63-E are drawn by Verkada with a taller, straight-sided dome with internal lines; scaling the CD43 dome does not reproduce it. |
| `verkada/dual-cy53` | front, bottom, back | Major | `audit/verkada-cy53-bottom.png`. 1. Lens circles, the inner track and both dome joints are open (gaps). 2. Slot loops open (C-shapes). 3. "Back" is Verkada's second front perspective, not a back view; it duplicates the front. 4. Four corner screws dropped. |
| `verkada/fisheye-cf83` | bottom, side | Minor | 1. Middle and inner rings broken. 2. The two side mount holes (about 0.4 in) dropped. 3. Side dome base line broken. |
| `verkada/mini-cm41-e` | front, side | PASS | Matches. |
| `verkada/mini-cm42` | front, side | Minor | 1. Verkada logo kept. |
| `verkada/multi-ch53` | bottom, side | Major | `audit/verkada-ch53-bottom.png`. 1. Traced from a 65 pt raster: rings wobble, inner ring broken. 2. A notch is cut into the outer ring on the left and at the bottom. 3. The four camera heads (the product's look) are not shown. 4. Side: plate seams dropped, plate corners drawn as bumps. |
| `verkada/ptz-cp52` | front | Major | `audit/verkada-cp52-front-trueaspect.png`. 1. About 20 % too short for its width (photo fitted to 13.23 in; its proportions match 15.98 in). 2. No side view. 3. No lens window, lens or yoke. 4. Dome joint line broken in the middle; window-top line is a loose crescent. |
| `verkada/remote-cr63` | side, front | Minor | 1. Half the Verkada logo left in the front view. 2. Arm screw drawn as a plain circle. 3. CR63-TE is a stretch of CR63-E (whole view scaled 1.2 in length, arm included). |
| `verkada/split-cm42-s` | front, side, main | Major | `audit/verkada-cm42s-front.png`, `-main.png`. 1. Head oval lost; outer outline merges bracket and head. 2. Lens rings are broken polygons. 3. Bracket knobs flattened to points. 4. Main unit slots open, corner screws dropped. |

## Verkada access, intercoms, speakers, sensors

| Stencil | Views | Verdict | Defects |
|---|---|---|---|
| `verkada/AC12` | front, side | Minor | 1. Verkada logo kept in the center of the reader circle. 2. Status LEDs dropped (fine), but a short doubled segment sits on the right edge. |
| `verkada/AC62` | front, side | Major | Ref: AC62 install guide cover, an orthographic front (`audit/verkada-ac62-front.png`). 1. Vent field across the bottom third missing. 2. Inset frame and the circle near the top are invented. 3. The lock is a small round key lock at mid-right, not a slot. 4. Side view unchecked (install guide p6 bottom view could anchor it). |
| `verkada/controller-ac43` | front, side | Major | Ref: AC43 and AX11 install-guide covers (`audit/verkada-ac43-front.png`, `audit/verkada-ax11-front.png`). 1. AC43 and AX11 look different (AC43: vent field down the left third, square corners, round lock at mid-right; AX11: plain door, large corner radii, small round lock) and should be two stencils. 2. Inset frame, top circle and slot latch are invented for both. |
| `verkada/AD34` | front, side | Minor | 1. The 3 x 3 LED grid is drawn as broken C-shaped specks. 2. Outline traced from a 3/4 photo, so the right side face is included and the bottom edge doubles. |
| `verkada/AD64` | front, side | Major | 1. Traced from a 3/4 photo: the right side face is part of the outline, so the front is lopsided (right edge bulges, bottom slopes). 2. Side view drawn, no reference. |
| `verkada/AF64` | front, side | Minor | 1. The 3 x 3 speaker holes dropped. 2. Lens rings faceted. |
| `verkada/AW33` | front, side | Major | 1. Antenna tops run off the top edge, open (clipped). 2. Antenna edges and connectors wobble (traced from the photo). 3. The "AW33" label pill kept. |
| `verkada/NS151` | front, side | Major | Ref: datasheet 3/4 photo. 1. Front and side use the plan-view corner radius (about 1.2 in) on all four corners; in elevation the speaker has straight sides and only small top and bottom fillets. 2. Grille boundary not drawn. |
| `verkada/NS261` | bottom, side | Major | Ref: datasheet photo (`audit/verkada-ns261.png`). 1. Side shows the back can as a plain rectangle; the real can is faceted with two blue clamp dogs and a top bracket. 2. The inner ring in the bottom view is not on the product (the grille runs to the bezel edge). |
| `verkada/NS631-E` | front, side | PASS (loose) | Proportions and grille panel agree with the 3/4 photo; no orthographic reference exists. |
| `verkada/sensor-sv2x` | front, side | PASS (loose) | Corner radius and vent slot match the photo; the dot field inside the slot is not drawn. |
| `verkada/TD33` | front, side | Minor | `audit/verkada-td33-front.png`. 1. Lens rings are octagons. 2. Speaker grille dropped. 3. Contactless icon kept. |
| `verkada/TD53` | front, side | Minor | 1. Speaker grille dropped, leaving a blank lower panel. 2. Contactless icon kept. |
| `verkada/TD63` | front, side | Minor | 1. Speaker grille dropped. 2. Keypad bumps on the side view dropped. 3. Contactless icon kept. |
| `verkada/TK74` | front, side | Minor | 1. Speaker grille and the four top mic holes dropped. 2. Inner lens ring faceted. 3. Contactless icon kept. |
| `verkada/TS12` | front, side | Minor | 1. The speaker grille (most of the face) dropped, so the front is a blank square. 2. Button circle open at the top right and faceted. 3. Missing from `VERIFY.md`. |
| `verkada/horn-bz11` | side, plan | Minor | 1. Plan view (traced from the photo) has jagged housing sides and a ragged top edge. 2. Side: small hook at the lower mouth corner and a stray double line in the gland. 3. Bracket lower edge not drawn in plan. |

## What would fix most of this

1. Re-clip the Axis P373x side view and use the P470x true front; add a lens schematic for the multi-lens cameras.
2. Re-fit CP52 to the 15.98 in height (or crop the neck) and draw the lens window; add a side view.
3. Redraw AC43, AX11 and AC62 from the install-guide covers (the AX11 cover is vector; the AC43 and AC62 covers are images to trace), and split AX11 into its own stencil.
4. Re-trace CH53, CY53, CM42-S, CF83 and the BZ11 plan at higher resolution with smoothing, close the gaps, and fit circles and arcs as true curves.
5. Drop logos (SCHLAGE, Verkada mark, contactless icon, label pills) and re-clip the levers so their ends are closed.
6. Keep curve segments as curves (no polyline simplification) for CD43, P374x, P470x and AD-400.
