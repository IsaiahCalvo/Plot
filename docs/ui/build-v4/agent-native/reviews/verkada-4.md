# Review 4: Door Type A10 (Verkada TD63 as RS-485 reader, strike, REX), plus sibling A9

What I checked: HEAD 6b9a002 (notes commit 294849c). Fresh `spec render` of a10.json (rv4.svg, rv4.png) and of the shipped preset "Library lib-door-a9" (a9v4.json, a9v4.svg, a9v4.png). 3x Chromium headless-shell shots cropped by region in out/r4/. `spec check` on both: pass, 0 crossings, 0 overlaps, no lint. Sources: TD63 guide pp.21-22 and datasheet; TD53 install guide (supply/work/td53.pdf); AC42 guide pp.7, 12, 15, 18 (p.18 rendered: AUX block prints 12V+ 12V- IN GND IN GND); AC12 datasheet p.4 power table; verkada.md, verkada-access.md, bosch-ds160.md, cable-codes.md, writing-rules.md; SE-011 SEC-L07 G1 (r2/g1.png).

## Items from review 3

1. Red spare line: fixed ("The intercom runs on PoE, so L1 Red is spare. Cut it back and tape it in the junction box."). Matches the JB band Red tail. See new item 2 for a leftover repeat.
2. L1 line: fixed ("L1: White A, Green B, Black −, all on the reader port. Red is spare.").
3. "Set up the intercom as an external badge reader on this door": fixed in both.
4. Wet Relay Rating: fixed. Matches AC12 datasheet p.4 (700/350 mA), AC42 guide p.7 (700/350 mA), AC62 (1 A / 0.5 A).
5. AC12 PoE citation: fixed. Cites "AC12 datasheet p.4"; confirmed: on plain PoE, DC power out = No.
6. A9 Video Intercom lines: wording fixed (same sentences as A10). Citations not fixed; see item 1.
7-9. Still Isaiah-only (items 5-7 below).

Still correct: TD63 block in datasheet order (NC COM NO / NC COM NO / IN3 IN2 IN1 GND RS-485 B+ RS-485 A-) with Relay 1 and Relay 2 captions; L1 White to A-, Green to B+, Black to GND, controller + unused (TD63 guide p.22); RJ45 on A1. REX Red (+), Black (−), White Relay 1 NO, Green Relay 1 C, DIP 1, 3, 7. L3 C+NC to DPI. L4 wet fail-secure (Red NO, Black COM). Motion sensor AUX landing on 12V+/12V− matches AC42 guide p.18. Cables: A1 CAT 6, L1 4 conductors (RS-485), L2 4, L3 2, L4 2. Every home run has a label box and home words. Intercom top at about 47.95 in (A10) and 48.0 in (A9). No crossings in the elevation, no overlapping words. Titles print with the space. Layout matches G1.

## Findings

1. **A9 Notes, Video Intercom and mounting citations (no page, wrong document for mounting).** A9 prints "(TD53 datasheet)" twice with no page. A10 cites "datasheet p.2" and "install guide pp.9-16". The A9 source comment itself says TD53 datasheet p.2 for the size. Mounting is in the TD53 install guide pp.8-15 (Sub Flush Mounting pp.9-12, Surface Mounting pp.13-15), not the datasheet. Should be: "...4.7 x 9.0 x 1.3 in (TD53 datasheet p.2)" and "...surface box that ships with it (TD53 install guide pp.9-15)." Source: td53.pdf page headings; door-verkada-intercom.ts lines 123-124; review 3 item 6 ("cite TD53 pages").

2. **A10 and A9 Notes, "Red is spare" said twice.** The L1 line ends "Red is spare." and the next-but-one note opens "The intercom runs on PoE, so L1 Red is spare." Keep one. Should be: L1 line "L1: White A, Green B, Black −, all on the reader port." and keep "The intercom runs on PoE, so L1 Red is spare. Cut it back and tape it in the junction box." Source: writing-rules.md §2 (cut every word that does no work).

3. **A10 and A9 Notes, Ingress ("read a card").** The person does not read the card; the reader does. A10: "Enter a valid PIN on the intercom keypad, read a card on the intercom's built-in reader, ..." A9: "Read a card on the intercom's built-in reader, ...". Should be "tap a card on the intercom's built-in reader" (A10) and "Tap a card on..." (A9). Source: writing-rules.md §2 and §4 (literal, natural English).

4. **A9 preset cannot be found by maker (tooling, minor).** `plot spec presets verkada` returns an empty list. The A9 preset has no `use` line and none of its part names say Verkada, so the word filter misses it (the Verkada SV23 sensor preset has a `use` line and is found). Give A9 (and A10 when it ships) a `use` line such as "Verkada TD53 intercom as an RS-485 external badge reader on a Verkada controller, fail-secure strike, REX." Source: `spec presets` help ("A word ... keeps only the wirings whose name, kind or parts have it"); the brief's own instruction to find A9 with that command.

5. **Isaiah: notes length (non-blocking).** G1 has 3 operation lines; A10 has 19 paragraphs. "I recommend keeping the long Verkada notes, since the installer needs the controller settings."

6. **Isaiah: REX on REX1 only (non-blocking).** verkada-access.md line 23: "For safety, wire the REX in parallel with a strike." "I recommend leaving the REX on REX1 only, because the lever gives free egress on its own."

7. **Isaiah: where the L1 drain is grounded (non-blocking, new evidence).** A10 and A9 say "Ground the drain at one end only, near the intercom" (Verkada help page, verkada-access.md line 37). But the AC42 guide p.15 says "The drain wire of the shielded cable should be secured to the nearest AC42 chassis ground", the TD63 has no drain or ground lug other than GND, and the other Verkada door typicals in the repo (door-verkada-parts.ts line 157) say "land the shield on the controller's drain screw only (AC12 guide p.25, AC42 guide p.15)". So the repo gives two answers. "I recommend grounding the L1 drain at the controller's chassis ground, as the AC42 guide says and the other Verkada doors already do."

Minor, not counted toward the verdict:

- Unverified citations: "AC62 guide p.20" and "AC12 guide p.7" (motion sensor power) are not in the downloaded set and not recorded in verkada-access.md, so I could not check them. They agree with the comments in door-verkada-parts.ts line 126. Add the AC12 and AC62 guide pages to the facts file.
- `spec check` advises giving the intercom `poe { class, watts }`. verkada.md line 17 says "Plot has no PoE watts field", which is now out of date. TD63: 802.3af 11.5 W, 802.3at 25.5 W (datasheet p.2); TD53 the same (TD53 guide p.3).

VERDICT: FIX
