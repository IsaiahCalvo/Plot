# Door typicals: defect → fix (second fix round, 2026-10-01)

Answers the 22 open defects in `doors-reaudit.md` and `doors-reaudit-2.md`. The builder does not claim PASS; the independent auditor re-audits.

How it was checked: every door region regenerated from the code and rendered at 400 dpi beside Schneider's, Galaxy's and Madison's pages (PyMuPDF, same rects as `review-regions*.mjs`), compared as crop pairs, red/blue overlays and a word-by-word text diff (tolerance 1.3 pt). Every number below was measured on the source page with `get_drawings()` / `get_text("dict")`. Review set rebuilt with `review.mjs`.

## T1 (550 Madison page 76): the only electrical defect

| Defect | Fix |
|---|---|
| t1-turnstile-io 1, returns not tied to Ground | Madison brings the second conductor of OUT-VALID, FACP and TS-PED1-IN-Alarm to one point with IN-VALID's Black, which lands on Ground. Plot now splices OUT-VALID Black, FACP Black and D1 Red onto IN-VALID's Black in the junction box (`boxSplices`, one row, a dot on each), and that Black lands on Ground. No conductor is spare any more; Exit, FACP and General Alarm each have their return. Test: `typical-gen-hardware.test.ts` "T1: ... returns are spliced". The link crosses OUT-VALID and FACP Red, as Madison's returns cross; the crossing count allows those two. |

## The breakout colour words (5 defects: A1, B4, G1, B3, D2)

Measured on SE-011 pages 81, 83, 87 and Galaxy 127, 129. One rule covers the pages: at a breakout, the colour words are centred 13.6 pt under the fan's end (`SE.breakWords`). That is already the junction-box breakout spacing (18.1 − 4.5). The generator had put the door position cable's (L3) words midway to the splice (15.8 pt) like the other device fans, and the Galaxy resistor assembly's words midway to the assembly (18 pt). Galaxy B3's hinge pair, which breaks out at the foot of the box 20.25 pt over the strip's pin dots, centres its words 8.5 pt under the fan (`SE.breakWordsTight`). The tight spacing is used whenever a strip's dots come closer than two breakout spacings.

| Defect | Fix |
|---|---|
| a1-door-contact 1 | L3 words 13.6 pt under the fan (`wiring-conductors.ts fanWords`). Now on Schneider's. |
| b4-push-maglock 1 | Same rule. |
| g1-wiring 2 | Same rule. |
| d2-whole 3 | The assembly run's words 13.6 pt under the fan (`wiring-assembly.ts`). |
| b3-whole 5 | Hinge pair 8.5 pt under the fan, clear of the pin dots; L3 into the assembly as D2. |

The other device fans keep 15.8 pt; they match every page.

## B3 (Galaxy page 127)

| Defect | Fix |
|---|---|
| elevations 1, contact conduit | New `elevation.linkTo`: a 0.5 pt conduit from bubble edge to bubble edge, midway up the frame head (Galaxy: y 88.87 between the head lines at 87.75 and 90). DC links to DC2. |
| elevations 2, home run 16 pt long | Galaxy ends the home run 36 pt right of the box centre on both B3 and D2, not at the view's edge. New `homeRunLength` (Galaxy 36). |
| elevations 3, 1/2" callout | Galaxy's leaders meet 5.62 pt right of the view, with a 6.75 pt stub and the words 8.82 pt on (`callout.many.stub`, `.text`). |
| elevations 4, entry run from the box | The reader's run leaves the box at mid height, as Galaxy's (`lane: 4.5`). |
| whole 6, inactive-hinge L2 tag | `tickSide: "right"` on the second leaf's L2. |
| whole 7, exit device switch art | New part flag `compactContacts`: plates 18 and 22.5 pt under the box top, bus at 31.5 pt, as Galaxy (measured: plates 702 / 706.5, bus 715.5 under the box top 684). |
| whole 5 | See the colour words above. |

## D2 (Galaxy page 129)

| Defect | Fix |
|---|---|
| whole 1, home run 15 pt long | Same cause as B3: `homeRunLength` 36 (D2 takes Galaxy's door context). |
| whole 2, callouts | `1” Conduit`: tap 20.25 pt right of the box, leader rising 6.75 pt to a knee 4.5 pt over, flat to 11.25 pt, words 2.04 pt on (`callout.home.rise / knee / end`). "Armored Cable": tap 1.9 pt above the turn into the contact, as Galaxy (it was midway down the drop). |
| whole 3 | See the colour words above. |
| whole 4, wiring 1, operator terminals | New part field `pinY`: the operator's two circles 6.75 pt under the box top, where Galaxy draws them. |

## B4 (SE-011 page 83)

| Defect | Fix |
|---|---|
| elevations 1, cage mesh | SE-011 fills the leaf with a tiled pattern (a 6 x 6 pt tile with a 0.75 pt bar on its top and left edges, anchored 0.37 pt left of the opening and at the head) cut at the opening. Plot now draws exactly that (`mesh: { pitch: 6, bar: 0.75, dx: 0.37 }`, `door-openings.ts patternMesh`): no leaf outline, no heavy border, bars in his phase, the narrow cell at the latch side. The Green / White words stay (awaiting Isaiah's sign-off). |
| elevations 2, exit-view 42" | New `elevation.dim`: the button's dimension 13.5 pt outboard of its bubble, floor extension from 5.37 pt in to 5 pt out, as SE-011. |
| push-maglock 1 | See the colour words above. |

Also matched while there: "Junction Box" 3.19 pt left of the box (`jbLabelGap`, was 1.3 pt off).

## G1 (SE-011 page 87)

| Defect | Fix |
|---|---|
| elevations 1, junction box exits | The home run leaves the box's right side a quarter down (2.25 pt under the top), the conduit to the door at mid height; the slash 39.37 pt right of the box centre (`homeRunLength`). |
| elevations 2, 42" | The reader's dimension 16.88 pt outboard, floor extension 5 pt in to 13.25 pt out, as SE-011 draws it on G1. |
| wiring 1, box words | "Junction Box" 5.65 pt left of the box (`jbLabelGap`); the legend's last line ends 0.91 pt above the box top (`legendAbove`). |
| wiring 2 | See the colour words above. |

## A1 (SE-011 page 81)

| Defect | Fix |
|---|---|
| home-runs 1, L3 words | On every SE-011 and Galaxy door (A1, B4, G1, B3, D2) the door position cable's home words end 1.46 pt nearer its run than the others (307.08 vs 308.54 on page 81). The rule is in `wiring.ts` for door typicals. |
| door-contact 1 | See the colour words above. |
| hinge 1, ovals | Measured: on page 81 the L4 tag under the hinge sits 0.84 pt right of its cable on all three details; the L2 tag is centred on its cable (the "about 2 pt left" was the fan legs, not the oval). L4 now carries `stripTagDx: 0.84`; L2 unchanged. |

## Left for the auditor or Isaiah

- **Isaiah:** B4's Red / Black → Green / White words on the spliced REX pair (the earlier ruling) still need his one-line sign-off. Unchanged.
- **Isaiah:** A1-OSDP's door size (see `doors-reaudit-2.md`). Unchanged.
- Small offsets the text diff still shows, not in the defect list and not chased here: B4 L2 home words 1.7 pt left, B3 top L4 tag 1.7 pt, G1 L2 tags 1.3 pt, D2 "Push" 1.3 pt, and B3's two door-contact bubbles on the exit head sit 0.75 pt high. The auditor should decide whether they count.

## Tests

`typical-gen-hardware.test.ts`: T1 splice test added; T1 allowed its two return-link crossings. `typical-gen-schneider.test.ts`: a cable tag must have its cable through the ellipse's middle third (was: exactly through its centre), so A1's offset L4 tag passes. `npx tsc` passes; `npx vitest run --maxWorkers=2`: 121 files, 1490 tests pass. The review set was rebuilt; only door regions changed (D5 picks up the L3 word rule).
