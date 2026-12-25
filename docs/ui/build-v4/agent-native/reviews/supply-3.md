# Audit 3: lock power supply box on door typical B4

Reference: Galaxy Core and Shell Rev3, PDF page 136 (SEC-L12, Door Type B5), LU column 2. The box is at 224.75-265.81 x 373.57-405.07 pt and the block at 233.19-262.44 x 385.95-401.70 pt. I read the geometry from the PDF drawing list with PyMuPDF.
Plot: fix commit 1e84b05, rendered by me from work/ps.json. I also rendered its parent c28c0d3 and the current working tree. Units: 1 in = 72 pt.
Renders, all in /tmp/claude-0/audit3/:
- 400 dpi: plot-supply-400.png, sch-supply-400.png, plot-block-zoom-400.png, sch-block-zoom-400.png, plot-jb-400.png, plot-lock-400.png
- terminal rows at 2000 dpi: plot-terms-2000.png, sch-terms-2000.png
- terminal rows at 400 dpi, enlarged 5x: plot-terms-400-x5.png, sch-terms-400-x5.png

## 0. The "fresh" render is not the supply render (blocks the hand-off, not the code)
/tmp/claude-0/agent-native/supply/b4-supply.svg (13:17) has no supply box. It shows the home words "To Lock Power / Supply" and is 10.5 in tall. It is byte-identical, fonts aside, to my render of work/b4.json, the spec with no PS part and no home terminals. So it was rendered from the wrong spec. Anyone who opens it sees no box. Re-render it from work/ps.json before showing it. Every finding below comes from my own render of ps.json at the fix commit.

## Region by region (Plot vs Schneider, pt)
1. Dashed box: Plot is 41.90 x 31.50 and Schneider is 41.06 x 31.50. Both use a 0.25 stroke and a 1.75/1.25 dash. The block insets are 8.44 and 3.37 left and right, and 3.37 and 12.38 at the two ends. Schneider's are 8.44, 3.37, 12.38 and 3.37. The ends are mirrored because the cable leaves the far side. The 0.84 pt extra width comes from "COM". OK.
2. Block: Plot is 30.08 x 15.75 with a 0.5 stroke and white fill. Schneider is 29.25 x 15.75 with 0.5. OK.
3. Terminal symbols:
   - Circle: 4.94 across (radius 2.47), 0.24 stroke, white fill. The centre is 11.81 below the header edge in both drawings.
   - Slash: 45°, from lower left to upper right, 3.18 pt on each axis at a 0.25 stroke. Schneider's runs (236.10,399.35)-(239.28,396.17), the same.
   - Circle to block edge: 1.47 in both. There is no stub.
   - OK.
4. Pitch: NC to COM is 6.75 (Schneider + to - is 6.75). The conductors run 6.75 apart. OK.
5. Terminal words against the circles (BLOCKING). The fix took effect: the NC/COM baseline is 9.16 pt below the header edge (y 3.5940 in, was 3.6112), and the circles are drawn before the words. There is no overlap, and the words paint on top. But at 2000 dpi the ink measures as follows:
   - "OUTPUT 1" ink ends 0.14 pt above the NC/COM cap tops.
   - The feet of NC/COM end 0.07 pt above the circle tops.

   At 400 dpi both gaps are under one pixel. The "C" of NC and the "C" of COM print touching their circles, and the "U" of OUTPUT touches the "C"s below it (plot-terms-400-x5.png). Schneider leaves 0.65 pt between "+" and its circle and about 0.9 pt between "IN" and "+", with clear white at 400 dpi (sch-terms-400-x5.png). Galaxy's 9.16 pt baseline works for "+ -" because those glyphs sit above the baseline and are short. Capitals at 6 pt fill the whole 9 pt between the header and the circles. The 9.16 pt baseline alone fixed the overlap but not the look.

   Fix: open about 0.3 pt of air at both gaps. Option one: put the header baseline at 4.75 pt and the terminal baseline at 8.95 pt, both 6 pt. That gives roughly 0.3 / 0.3 pt of air, with OUTPUT's cap top about 0.5 pt inside the block's top line. Option two: set NC/COM at 5.04 pt with the baseline at 8.85, which gives about 0.45 / 0.37 pt. Then check that a 400 dpi render shows white under every letter.
6. Header: "OUTPUT 1" is 6 pt with its baseline 5.10 below the block edge (Schneider "IN OUT" 5.23). It is 24.5 pt long, inside the 30.1 pt block. It does not move unless option one of finding 5 is used.
7. Terminal words: NC is 7.2 pt long and anchored at its end, 1.6 pt right of its circle. COM is 12.5 pt long and anchored at its start, 1.6 pt left of its circle, with a 3.55 pt gap between them. Schneider centres "+ -" over each circle. 6.75 pt is too narrow to centre NC and COM, so pushing them outward reads correctly. COM's ink stops about 1.6 pt inside the block's right line. OK.
8. Name lines: four lines, "Lock Power / Supply / AL600ULACM / 2.5 A max", 6 pt type at a 7.2 pt pitch (Schneider 6 / 7.2). They sit left of the box, as in Schneider, and centre on the box (3.6387 in vs 3.63875 in). The last baseline is 4.06 from the box (Schneider 4.36). The longest line, "AL600ULACM", is 32.64 pt, so it runs 0.57 pt past the box at each end. Schneider's "Power Supply" is 34.6 pt with its trailing space and also runs past its box. OK.
9. Conductors:
   - Stroke: 0.25.
   - Block edge to fan start: 13.08 (Schneider 13.08).
   - Box edge to fan start: 0.70 (Schneider 0.70).
   - Fan: 4.5 deep, 3.375 each side.

   OK.
10. Red/Black words: 5.04 pt, centred between the block and the box edge (3.7709 in vs 3.7715 in). The baseline is 1.53 right of each conductor (Schneider 1.52 / 1.51). Plot backs the words with a 1.2 pt white halo, while Schneider uses 6 pt white rectangles. They look the same, and Plot does it the same way in every other column. OK.
11. L4 tags: the ellipse is 6.74 x 3.38. The fan apex is 2.10 from the ellipse centre (Schneider 2.11). The leader runs 3.39 diagonally, then 2.22 flat (Schneider 3.40 / 2.23). There are exactly two L4 tags, at the supply (3.9588 in) and at the lock (8.2283 in). The "L4" word ends 0.30 pt from its leader (Schneider 0.9), the same as Plot's L1-L3 tags. Not part of this change. OK.
12. LU label box: 6.75 x 40.5, white, 0.25 stroke, as in Schneider. The ellipse to label box gap is 8.71 (Schneider 9.14). OK.
13. Cable body: 1.0 pt in Plot and 0.72 pt in Schneider. Every Plot column uses 1.0, so this is a page-wide style and not part of this change. Note only.
14. Junction box and lock cable: L4 has 2 conductors at every stage:
    - 2 out of the supply terminals.
    - 2 at the JB fan (4.9138 in), straight through. Red is spliced in the JB to the REX/PB legs, the same as the no-part variant.
    - 2 back into the cable (7.1019 in).
    - 2 out of the lock fan (8.2908 in) to the two lock terminals.

    Pass.
15. Neighbour spacing: the dashed box's right edge (3.9904 in) is 3.45 pt from the ink of the DC column's "To Access" and 1.9 pt from its em box. The two overlap in height by 8.4 pt. The name stack's left ink is at 2.998 in, with nothing else between 2.45 in and 2.99 in at that height. L4's word sits 2.3 pt below the box. Nothing touches. It is tight on the right but unchanged from audit 2. OK.
16. Side effects on the B4 page: I diffed the ps.json render at c28c0d3 against 1e84b05. The only change is the two NC/COM text elements, which moved 0.0172 in (1.24 pt) up and now come after the circles. The no-part render (nopart.json) is byte-identical before and after. Tests: 2174 passed, 2 skipped. OK.
17. Side effects on other typicals (BLOCKING unless accepted). I rendered all 127 preset typicals at c28c0d3 and at 1e84b05. Two changed: Intrusion M6 (INTRUSION_M6) and Cellular M7 (CELLULAR_M7). In both, everything from the key list down moves up 0.0133 in (0.96 pt), and the page is 0.96 pt shorter. Putting back the old collisions.ts alone restores M7 exactly, so the cause is the textBox descender change. It now counts 0.02 em below the baseline instead of 0.21 em when a word has no descender. textBox is not only the collision check. It also feeds layout: detail.ts inkSpan (column width), camera-callouts.ts (callout placement) and av-view-parts.ts (bounds). The commit message says only the overlap check changed. Fix: keep the descender change inside findCollisions (for example, a flag or a separate helper) so layout keeps 0.21 em. Or re-audit M6 and M7 against their references and accept the 0.96 pt shift on purpose.

## For Isaiah (non-blocking)
18. Isaiah. Home-end box vs B5's local box. Plot puts the supply at the home end (ACM8 output in the panel), above the label box, with L4 running from it to the JB. In B5 the supply is a local box after the tag and label box: the panel cable lands on IN, and OUT runs on into the JB. Should a home-end supply draw as a B5 box at all?
19. Isaiah. Model and rating vs "(by others)". Plot prints "AL600ULACM / 2.5 A max". B5 prints "Local Lock / Power Supply / (by others)" and gives no model or rating.
20. Isaiah. Terminal names beside "To Lock Power Supply" when there is no part. The no-part variant prints "Red: OUTPUT 1 NC" and "Black: OUTPUT 1 COM" beside the home words. 550 Madison prints only "To Lock Power Supply". This fix did not change it.

Blocking: 5 (terminal rows touch at print), 17 (M6/M7 shift from the shared textBox change), and 0 (re-render the hand-off image from ps.json). Everything else matches within 1 pt or is Isaiah's call.

VERDICT: FIX
