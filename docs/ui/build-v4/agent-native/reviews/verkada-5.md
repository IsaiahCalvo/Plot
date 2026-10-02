# Review 5: Door Type A10 (Verkada TD63 as RS-485 reader, strike, REX), plus sibling A9

What I checked: HEAD 5ac5bf6 (notes fix bdec0f5). Working tree also has uncommitted edits to src/document/typical-gen/collisions.ts and wiring-home.ts, so the renders include them. Fresh `spec render` of a10.json (rv5.svg, rv5.png) and of the shipped preset "Library lib-door-a9" (a9v5.json, a9v5.svg, a9v5.png). 2x Chromium headless-shell shots cropped by region (/tmp/claude-0/r5/). `spec check` on both: pass, 0 crossings, 0 overlaps, 0 undrawn, no lint. Sources: TD63 install guide (page headings pp.1-25, p.3 specs, p.22 external badge reader), TD63 datasheet p.2, TD53 install guide (page headings, p.3 power, p.21), maker.png (TD63 p.22), verkada.md, verkada-access.md, cable-codes.md, writing-rules.md.

## Items from review 4

1. A9 citations: fixed. "(TD53 datasheet p.2)" and "(TD53 install guide pp.9-15)". Checked against td53.pdf: Sub Flush Mounting pp.9-12, Surface Mounting pp.13-15; external badge reader on p.21.
2. "Red is spare" said twice: fixed. The L1 line ends "all on the reader port." The spare note is said once.
3. "read a card": fixed. A10 "tap a card on the intercom's built-in reader"; A9 "Tap a card on...".
4. `spec presets verkada`: fixed. It now lists "Library lib-door-a9" (it matches on products). The other hits (A1-OSDP, A5, the N-series cameras) carry Verkada products too, so the filter is right.
5-6. Isaiah-only, still open (items 3 and 4 below).
7. L1 drain: fixed. Both now say "Ground the drain at one end only, on the controller's chassis ground (AC42 guide p.15). The intercom has no drain screw." This matches the AC42 guide and the other Verkada door typicals.
Minor from review 4: verkada.md line 17 now records the TD63 PoE figure, and the A10 intercom part carries `poe: { class: 4, watts: 25.5 }` (TD63 guide p.3: 11.5 W on 802.3af, 25.5 W on 802.3at).

Still correct: TD63 block in datasheet order (NC COM NO / NC COM NO / IN3 IN2 IN1 GND RS-485 B+ RS-485 A-) with Relay 1 and Relay 2 captions. L1 White to A-, Green to B+, Black to GND, Red spare in the JB band (maker p.22: ACU A to TD63 A, B to B, − to GND, + unused). RJ45 on A1. REX: Red (+), Black (−), White Relay 1 NO, Green Relay 1 C; DIP 1, 3, 7. L3 C and NC. L4 Red +, Black −; notes say Red NO, Black COM, wet fail-secure. Cables: A1 CAT 6, L1 4 conductors (RS-485), L2 4, L3 2, L4 2. Every home run has a label box and home words. Intercom top about 47.95 in (42 3/4 in center + 5.2 in) on A10 and 48.0 in (43 1/2 + 4.5) on A9. No crossings, no overlapping words. Layout matches SE-011 G1.

## Findings

1. **A10 Notes, Video Intercom and mounting citations (minor, non-blocking).** A10 prints "(datasheet p.2)" and "(install guide pp.9-16)" with no model, while A9 prints "(TD53 datasheet p.2)" and "(TD53 install guide pp.9-15)". The pages are right: TD63 datasheet p.2 has 10.4 x 4.7 x 1.3 in, and TD63 guide p.9 (Mounting Options) to p.16 (Surface Mounting 3/3) covers mounting. For the same wording on both doors, write "(TD63 datasheet p.2)" and "(TD63 install guide pp.10-16)", so the range starts at Sub Flush Mounting the way A9's does. Source: writing-rules.md §1 (same words for the same thing); td63 install guide page headings.

2. **A9 intercom part has no PoE figure (tooling, non-blocking).** `spec check` on A9 still advises giving the intercom `poe { class, watts }`. The A10 TD63 part has it; the shipped TD53 part (door-verkada-intercom.ts line 33) does not. The TD53 guide p.3 gives the same figures as the TD63: 11.5 W on 802.3af, 25.5 W on 802.3at. Add `poe: { class: 4, watts: 25.5 }` to VERKADA_TD53.

3. **Isaiah: notes length (non-blocking).** G1 has 3 operation lines; A10 and A9 have 19 paragraphs each. "I recommend keeping the long Verkada notes, since the installer needs the controller settings."

4. **Isaiah: REX on REX1 only (non-blocking).** verkada-access.md line 23: "For safety, wire the REX in parallel with a strike." "I recommend leaving the REX on REX1 only, because the lever gives free egress on its own."

Advisory, not checked (guides not downloaded): "AC62 guide p.20" and "AC12 guide p.7" (motion sensor power). They agree with door-verkada-parts.ts, but no copy is in the downloaded set and verkada-access.md does not record them.

Advisory: `spec check` on both advises `drawMa` for the strike. The strike is a by-others placeholder with no datasheet, so this is expected.

VERDICT: PASS
