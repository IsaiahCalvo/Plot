# Audit 2: lock power supply box on door typical B4

Reference: Galaxy Core and Shell Rev3, PDF page 136 (SEC-L12, Door Type B5), LU column 2 (box 224.75-265.81 x 373.57-405.07 pt). Geometry was read from the PDF drawing list with PyMuPDF. Plot geometry was read from b4-supply.svg (1 in = 72 pt) and measured in Chromium with getBBox.
Renders (400 dpi): /tmp/claude-0/audit2/plot-supply-400.png, /tmp/claude-0/audit2/sch-supply-400.png, /tmp/claude-0/audit2/plot-jb-400.png, full page /tmp/claude-0/audit2/p136.png. A scratch test of the fix in finding 1 is /tmp/claude-0/audit2/patched-400.png.

## Previous blocking findings, re-checked
- Terminal symbol: fixed. The circle is 4.94 pt across (Schneider 4.94) with a 0.24 stroke and white fill. The 45 degree slash is 4.5 pt long at 0.25 stroke, running from lower-left to upper-right, with ends 1.59 pt off centre on each axis. Schneider matches exactly: (239.28,396.17)-(236.10,399.35). There is no stub. The wires start at the block edge in both.
- Pitch: fixed. NC to COM is 6.75 pt (Schneider + to - is 6.75). The conductors run 6.75 apart, and the fan is 3.375 each side over 4.5 pt, as in Schneider.
- Block height: fixed. It is 15.75 pt (Schneider 15.75). Circle edge to block edge is 1.48 (Schneider 1.47). The header baseline sits 5.10 below the block's header edge (Schneider 5.23).
- Name lines: fixed for length. The longest line, "AL600ULACM", is 33.1 pt. Schneider's "Power Supply" is about 33.2 pt, and it also runs past its 31.5 pt box. The stack uses 6 pt type at a 7.2 pt pitch, centred on the box (3.6387 in vs 3.6388 in). The last baseline is 4.06 pt from the box (Schneider 4.36).
- L4 tagged three times: fixed. L4 is now tagged twice, at the supply (3.9588 in) and at the lock (8.2283 in). The JB-edge tag is gone.

## What matches now (pt)
- Dashed box: 41.9 x 31.5 (Schneider 41.06 x 31.5). Stroke 0.25, dash 1.75/1.25. Block inset is 8.44 / 3.375 left/right and 3.37 / 12.38 on the two ends, mirrored because the cable leaves the far side. Schneider is 8.44 / 3.37 / 12.38 / 3.37.
- Block: 30.1 x 15.75 with a 0.5 stroke (Schneider 29.25 x 15.75, 0.5).
- Conductors: the box edge to the fan start is 0.7 (Schneider 0.7). The block edge to the fan start is 13.08 (Schneider 13.08). The conductor stroke is 0.25.
- Red/Black words: 5.04 pt with a white backing, centred between the block and the box edge (Plot 3.7709 in vs midpoint 3.7715 in; Schneider 379.86 vs 379.76).
- L4 tag: the ellipse is 6.75 x 3.38. The fan apex is 2.1 pt from the ellipse centre. The leader runs 3.4 diagonal then 2.2 flat. The 5.04 pt label matches Schneider.
- LU label box: 6.75 x 40.5. The gap from the ellipse to the label box is 8.7 (Schneider 9.1).
- Lock cable: 2 conductors (Red, Black) at the supply, at the JB fan (4.9138 in) and at the lock fan (8.2908 in). Pass.
- Side effects: I diffed the SVG against b4-no-supply-part.svg, allowing for a uniform vertical shift. The only differences are the supply group, the removed JB-edge L4 tag, the removed "To Lock Power Supply" home words, and the page height. Nothing else on the page changed or collides.

## Findings
1. Terminal-name row is clipped by the terminals (BLOCKING). Region: the NC/COM row inside the block. Plot puts the NC/COM baseline 10.40 pt below the block's header edge, which is 1.06 pt below the circle tops. The white-filled circles are painted after the text, so they hide the lower part of the "C" in both "NC" and "COM" (see plot-supply-400.png). Schneider puts its +/- baseline 9.16 pt below the block top, 0.18 pt above the circle tops, so nothing overlaps. Fix: set the terminal-name baseline 9.16 pt from the header edge (y 3.5940 in instead of 3.6112 in), and draw the circles before the names. NC caps then clear the "OUTPUT 1" baseline by about 0.2 pt and touch nothing. A scratch render confirms this: /tmp/claude-0/audit2/patched-400.png.
2. Block and box width (non-blocking). The block is 30.1 pt (Schneider 29.25) and the box is 41.9 pt (Schneider 41.06), 0.84 pt wider in both, because the block holds "COM". This is under 1 pt with the insets kept. It is OK as is.
3. Spacing to the DC column (non-blocking). The dashed box's right edge is 3.9904 in. The ink of the DC "To Access" word is about 3.8 pt away (2.0 pt between em boxes), and the two overlap in height by 9.6 pt. In Schneider, a box sits about 4.5 pt (em) from the next column's text. Nothing overlaps. It is OK, but it is tight.
4. L4 tag row (non-blocking, goes with Isaiah item A). The supply's L4 tag sits 62 pt above the L1/L2/L3 tag row, and L4 crosses the JB edge with no tag while L1-L3 have one. In B5, the supply's L4 tag sits in the same row as L1/D1/L3, and the supply's outputs enter the JB as loose conductors, so having no JB tag is faithful. The row offset follows from putting the supply at the home end.
5. Isaiah, item A (non-blocking). The box sits at the home end (ACM8 in the panel), above the label box. In B5 it is a local box between the tag and the JB, with the cable from the panel landing on IN and the OUT conductors going to the JB. Should a home-end supply draw as a B5 box, or as the home words "To Lock Power Supply"?
6. Isaiah, item B (non-blocking). The wording is "Lock Power / Supply / AL600ULACM / 2.5 A max". The maker "Altronix" has been dropped and only the model is printed. B5 says "Local Lock / Power Supply / (by others)" and gives no model or rating. Should the typical keep the model and rating, and should it say "(by others)" when EDC does not furnish the supply?
7. Isaiah, item C (non-blocking). The no-part variant prints "To Lock Power / Supply" plus "Red: OUTPUT 1 NC" and "Black: OUTPUT 1 COM" beside the home words. 550 Madison prints only "To Lock Power Supply". Should the terminal names stay there? Note that b4-no-supply-part.svg/png are from 12:34, before the latest build (12:49), so they were not re-rendered for this audit.

Blocking: 1. Isaiah decisions (do not block): 5, 6, 7. Notes: 2, 3, 4.

VERDICT: FIX
