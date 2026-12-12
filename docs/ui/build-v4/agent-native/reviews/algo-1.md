# Review 1: Paging Type V1 (Algo 8301 to Bogen TPU60B)

Independent check. I rendered `rv.svg` again, pulled every text box with its position and size, and compared it with Algo's "8301 Recommended Wiring for Bogen TPU-35/60/100/250" (maker.png), the 8301 user guide wiring (maker-ug-wiring.png), facts.md and spec.json. Schneider has no paging typical in this style: the Rock Center AV set (pages 13 to 18) has only rack fronts and a schematic by Elyon. So the fidelity reference is Plot's own V10 (UTI1 to TPU60B), which uses the same rack, amplifier, kit, shelf and wiring style. I rendered V10 into a temp job to compare.

Units: the detail is 7.37 in wide at 1:1. Body text is 0.07 in (5.0 pt), device names are 6.0 pt, the title is 10.0 pt. These match V10.

What is right:
- 8301 LINE OUT 3, 4 go to TEL BAL T, R (Blue on T, Black on R). RELAY OUT 7, 8 go to the two MUSIC MUTE screws. 70 V and COM go out on U1. The COM to GND shorting clip is shown, and GND goes to the ground bar. All of this matches Algo's Bogen TPU drawing and facts.md (AIG). The 8301 relay is normally open only, which is what a music mute needs.
- The terminal order on both boxes matches the maker: 3 4 then 7 8 on the 8301; MUSIC MUTE, then TEL BAL T R, then the speaker block on the TPU.
- A1 is CAT 6 to the RJ45, with a code tag, a label box and home words. U1 has a code tag, a label box and home words. The pairs inside the rack carry no code, as on V10.
- No wire crosses another wire or a device box. Every key 1 to 8 appears on the elevation. The 8301 sits on the shelf more than 2 in below the amplifier, as Bogen's TPU manual (p. 5) requires.

## Defects

1. **Wiring, A1 label box: the label pattern does not match the legend.** The box reads `PA-xx-yy`. The legend beside it defines only `yy-Rack Number` and `zz-Port Number`, and every other Plot label uses yy-zz (V10: `SIR-yy-zz`, `AL-yy-zz`, `ZN-yy-zz`; this sheet: `ZN-yy-zz`). It should read `PA-yy-zz`. Source: the sheet's own cable label legend; V10.

2. **Wiring, TPU60B MUSIC MUTE terminals: invented names that touch the strip label.** Each screw is labelled `MUSIC MUTE 1` and `MUSIC MUTE 2`, written vertically. The text runs down to y 1656 and the strip label `MUSIC MUTE` starts at y 1657, a gap of about 0.5 pt, so the words touch in render.png. Bogen prints only one bracket, "MUSIC MUTE", over two blank screws (maker.png, TPU terminal strip). Leave the two screw labels blank and keep only the strip label `MUSIC MUTE`. spec.json already asks for this (`"text": " "`), but the saved `.plt` dropped the `text` field, so the internal names print instead. Source: maker.png; brief ("no words overlap").

3. **Wiring, "Audio Pair" tag: the words touch the U1 cable.** The text box ends at x 733 and the U1 conductor runs at x 734, a gap of about 0.5 pt, so the "r" sits on the wire. Put the label on the left of its leader, as "Mute Pair" is, or shorten the leader so there is at least 2 pt of clear space. Source: brief ("no wire crosses a word").

4. **Notes: the numbers are missing.** The eight notes print without `1.` to `8.`. spec.json has them numbered, and V10 prints them numbered (`1. UTI1 PAGE ONLY ...`). The saved typical's notes lost the numbers. Print them numbered 1 to 8, as V10 does. Source: V10 render; spec.json.

5. **Rack elevation, key 1 (8301): drawn on edge instead of lying flat.** The box measures 7.1 in wide by 4.3 in tall at the rack's scale (177 by 106 px against a 510 px, 20.5 in rack). That is the 8301's top face, as if it stood on its side. On a shelf it lies flat, as note 8 says, so the front view is 7.1 in wide by 1.3 in tall. Draw it 7.1 W by 1.3 H, resting on the shelf at about 42 in AFF. Source: facts.md (PS p2, 7.1 x 4.3 x 1.3 in; UG: mounts horizontally); note 8.

6. **Notes, words.** Fix these to follow `docs/ui/writing-rules.md`:
   - Note 5: "Total taps on the zone shall not exceed 48 W (80% of 60 W)." should read "Keep the zone's speaker taps at 48 W or less (80% of 60 W)." Use plain, active words, not "shall not exceed".
   - Note 2: the line break splits "30 V" into "30" and "V 50 mA max.". Use a non-breaking space, or write "rated 30 V, 50 mA max".
   - Note 8: "32 to 104 F" should read "32 to 104 °F".
   - Note 3: "0 dBm 600 ohm" should read "0 dBm, 600 Ω" (or "600 ohms"), to match how facts.md and Algo's UG write it.

## Advisory (no fix needed on V1)

- V10 labels the same TPU60B strip `TEL`. V1 labels it `TEL BAL`, which is what Bogen prints and what Algo's drawing shows. V1 is right, and V10 should be made to match it at some point.
- The two in-rack pairs have no cable code, which follows V10. If EDC wants codes on them, the table has U4 (page audio) and U3 (dry contact pair).
- The 8301 box shows only the strips it uses (LINE OUT, RELAY OUT, RJ45). Its unused LINE IN 1, 2 and RELAY IN 5, 6 are separate strips, so leaving them off is fine.
- ADA reach does not apply. The rack is service equipment, and Bogen requires the amplifier at the top.

VERDICT: FIX
