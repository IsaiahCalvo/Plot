# Re-audit 2: AV / paging typicals V1–V10

Auditor: independent (did not build, fix, or write any earlier AV audit). Date 2026-10-01. Method: `PROTOCOL.md` and "Fidelity rule" / "Rulings for the audits" in `docs/spec/v2/typicals-decisions.md`.

Region results: [av-reaudit-2-regions.md](av-reaudit-2-regions.md). Crop pairs: [av-reaudit-2/](av-reaudit-2/), Plot on the left.

**Result: 2 of 16 regions PASS (v1-transformer, v6-wiring), 44 defects.**

## How I looked

- Regenerated all ten typicals whole (title to the bottom of the wiring) from `presets/av-index.ts` at 300 dpi (Playwright, `/opt/pw-browsers/chromium`), so key lists and notes were read, not just the review crops.
- SE-011 pages 89 (SEC-M01, M1–M4) and 95 (SEC-O01, N1/N2) rendered from the PDF at 300 dpi.
- Bogen: `MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier`, `UTI1_to_MVP130BG`, `UTI1_PBX_Switch_Settings`, `UTI312_to_TPU_Amplifiers`, `Core_8X8_w_-_UTI1_and_M_Class_Amp`; UTI1 manual; TPU35B/60B/100B/250 spec sheet and the TPU250 install guide 54-9000-01F (downloaded today from bogen.com); **the MVP130BG configuration guide `mvp130.pdf` (Bogen03, Multi-Tech MultiVOIP), found today at bogen.com/sites/default/files/2021-01/mvp130.pdf** (the earlier auditor could not find an MVP130BG document); NQ-E7020 application manual; NQ-S1810CT-T1 guide.
- Edwards 5530M/5530MHV installation sheet P/N 3100006 rev 4, Figures 1–10 and Tables 2–5, read at 200 dpi.

## Ruling on the fixer's V10 reading

**What Bogen's documents say.**
1. The UTI1 manual, "Paging Output Connections": "The Tip (T) and Ring (R) connections are transformer-isolated audio **outputs** ... compatible with amplifier inputs." So PAGE ONLY T/R are outputs. The fixer read this right.
2. `UTI1_to_MVP130BG` lands the MVP130BG's FXS/FXO cord (blue, green) on PAGE ONLY T and R. With (1), audio runs UTI1 → MVP130BG. The fixer read this right too.
3. `Typical Amplifier Wiring from MVP130BG` lands the FXS/FXO cord (blue, green) on the TPU's two TEL screws. The TPU guide: "The telephone input is a 600-ohm, dry-loop, balanced input available at the T and R terminals." The MVP130BG guide, step 10: "connect a RJ11 phone cord between the MultiVOIP channel 1 FXS/FXO jack and the TIP/RING leads of the speaker amplifier (TPU-15, for example)." So MVP130BG → TPU TEL, Blue on T, Green on R, is what Bogen documents. Plot draws exactly this.
4. The piece the fixer missed: the MVP130BG guide documents the product as a **MultiVOIP gateway used in pairs**. Channel set to "FXS Loop Start and Pass Through", "Auto Call" to the other MultiVOIP, giving "an always on audio connection". At the source site the cord goes onto a zone output (PCMZPM Zone +/–); at the far site it goes onto the TPU. The two Bogen drawings are the two ends of that link: `UTI1_to_MVP130BG` is the **source end** (phone system → UTI1 → PAGE ONLY → MVP130BG), and `MVP130BG to TPU` is the **far end**.

**Verdict.**
- *Electrically:* the MVP130BG-to-TPU60B link is right and matches Bogen. The UTI1 T/R reading is right.
- *Functionally:* **the head-end is incomplete.** Plot uses one MVP130BG and labels its network side "To LAN (SIP Phone System)" and the unit "SIP Paging Interface". No Bogen document shows an MVP130BG registering with a SIP phone system as a page extension and answering on its own. The only documented use is the pass-through pair, with a UTI1 (or PCMZPM) feeding the source MVP. As drawn, nothing defines where the TPU's audio comes from.
- *The UTI1 has no audio job:* its PAGE outputs are not wired. Its tone trigger makes a tone that goes to no speaker. It works only as a relay between "From Alert Contact (By Others)" and the siren, and the alert contact could drive the Edwards input board directly.
- *Fix:* either (a) draw Bogen's documented chain, phone system → UTI1 trunk/station port → PAGE ONLY → MVP130BG (source) ⇢ IP ⇢ MVP130BG (this rack) → TPU TEL, with both MVPs set to FXS Loop Start + Pass Through, or (b) replace the MVP130BG with a real SIP paging adapter that has a dry audio output, and drop the UTI1 or wire its outputs. Either choice needs Isaiah's sign-off. Pair: `v10-head-end.png`.

## V4 siren on the UTI1 AUX contact

- **Wrong figure cited.** Edwards Figure 5 (method 1) straps IN4 to +VS and puts the relay contact between **N and GND**. Plot puts the contact between IN4 and +VS and jumpers N to GND. That is **Figure 6 (method 2)**. Method 2 is also an Edwards dry-contact method, so the circuit works. But `presets/av-alerts.ts` (lines 8, 23) and the fix log cite Figure 5, method 1. Fix the citation, or redraw as Figure 5. Pair: `v4-figure5-vs-6.png`.
- **Contact ratings:** the input board draws 6 mA at 24 VDC (Table 2), well inside the UTI1's 2 A at 30 VDC. Fine.
- **AUX enabled for the tone trigger only:** the UTI1 manual documents this ("enable the night ring event and disable all other events", Event-Driven, No Delay), so voice pages will not sound the siren. But V4's operation line says the siren sounds "while the alert contact closes". That is true only if the tone type is a follow-contact type ("Tone Follow Contact", "Chime/Slow Whoop Follow Contact"). The default and the burst types play one tone and ignore a held closure. Note 2 must set the tone type (see v4-wiring 4).
- **Power and mounting:** the 5530M-24N5 runs on its own 120 VAC (0.36 A tone on, Table 3). Edwards wants the power and earth-ground leads kept apart from the signal leads (Figure 4) and wires brought in by raceway through the bottom knockouts (Figure 1, Wiring step 1). V4 shows neither. See v4-elevation and v4-wiring.

## The rule "crossings allowed only right above device screws"

Schneider does the opposite. In SEC-M01 M3 (6062 module), the plain crossings are on straight runs **inside the Junction Box**: TRG crosses the 12V and GND leads, C crosses NO. Every fan onto a device's screws is clean, with each conductor named. Plot puts its only crossings in the device fan, 0.1–0.3 in above the screws, where four diagonals meet in a small X (V1, V2, V3, V9 speakers; V4's N–GND jumper over +VS). A plain crossing with no dot is Schneider's form, so the crossing itself is acceptable. **Where it sits is not.** Cross once on a straight run inside the Junction Box, then fan clean. This is counted as **W4** under each region it affects. Pair: `w4-fan-crossing.png`.

## Defects that apply to many regions (counted under each region)

**W1. Wall construction does not match N2 / M3.** In N2, the wall is a thin gray board. The finished-ceiling board runs over its top. The box and the 3/4" conduit sit in the cavity behind the board, and the conduit carries on above the ceiling. In M3, the wall is a thin hatched cut with the conduit and box on the cavity side. Plot draws one solid wall band 0.25–0.3 in thick that runs up past the ceiling. The ceiling dies into the band's face, and the conduit and box sit inside the band; in V2 the box pokes out of the back face. The fix log's "gray board dying into the wall face (N2)" does not describe N2. Affects V2, V3 (interior), V4 (hatched band), V5, V6, V8, V9. Pair: `w1-wall-construction.png`.

**W2. Telecom outlet and patch cord not drawn in the wall sections.** N2 draws the outlet as a rectangle in the box and the patch cord as a curve to the device. Plot draws the outlet as a 1-pixel tick and the patch cord only as the leader's small circle on nothing. Affects V5, V6, V8. Pair: `w2-outlet-patch-cord.png`.

**W3. Small devices at the foot of tall sections, with bubbles on them.** The sections are 4–5 in tall. The strobe (V5, V6), call switch (V8) and volume control (V9) are about 0.3 in, below 3 in of bare conduit, and their key bubble is drawn over the device outline. N2's whole section is about 1.6 in with the device about 0.45 in, and the bubble sits clear inside the device. Affects V5, V6, V8, V9. Pair: `w3-scale-bubble.png`.

**W4. Crossing in the device fan** (see the ruling above). Affects V1, V2, V3, V4, V9.

## Other checks asked for

- **Every field device below a dashed Junction Box:** true in V1–V9. This matches M1–M3, where the cable passes through the box with a tick above and below it. The exception is V1 (and V9's V1 speakers). The sections show no box: the cable goes straight into the RE84 through its Cable Connector, so the wiring's Junction Box has nothing to match it (v1-wiring 2). Head-end units sit in the dashed "Equipment Rack", which is fine.
- **Heights in notes vs M3:** this matches. M3's note reads "Local Alarm Devices shall be mounted 18" below finished ceiling, or 7'-0" AFF to center of device, unless otherwise noted." V4's note is the same with "Sirens". V2, V3, V5, V6, V8, V9 and V10 follow the same form, filled from resolved heights. No defect.
- **Cropped wall sections:** cropped top and bottom, with no floor. The scale and construction are wrong (W1, W3).
- **Leader columns:** the words now line up in a column and no two leaders cross each other. What remains: V1 and V7 (gypsum views) leaders cross a framing member or hanger wire, bubble 5 sits on its own wire, and the cable words have no leader (v1-sections, v7-sections).

## Outside the region count

`docs/reference/typicals/component-primer.md` §"Head-end" (lines 318, 373, 375) still describes the old V10: UTI1 between MVP and TPU, FXS into TRUNK/PAGE PORT, UTI1 24 VDC running the sirens, "COM floats", U3 = 24 VDC, U4 page pair. It contradicts the current presets and should be rewritten.

Open ruling for Isaiah: V5–V8 and V10 use **A1** for CAT6. A1 is Schneider's own camera code. The ruling says AV cable codes appear in no Schneider legend. It is the same cable type, so this is not counted as a defect, but it needs his call.
