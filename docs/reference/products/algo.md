# Algo

EDC lists Algo on its paging, bells and clocks page. Algo makes SIP endpoints: speakers, horns, strobes, intercoms and paging adapters. Each is a PoE network device registered to the phone system (Mitel, Zoom Phone, and others), or driven by multicast.

Researched 2026-09-30 from Algo product sheets (algosolutions.com/resources/product-sheets/<model>).

## Products

| Model | What it is | Size | Mounting and box | Power | I/O | Rating |
|---|---|---|---|---|---|---|
| 8186 | SIP horn speaker, 116 dB, talkback | 11 × 6.6 × 10.5 in | Wall, ceiling, or **double gang electrical box**. Gaskets included for wet locations | PoE 802.3af **Class 0**, 15.4 W max at the switch, 8 W at device, 2 W idle | Relay input (dry contact, NO or NC, supervision optional). Relay output 30 V 50 mA, normally open. Reset terminal | IP65 / IPX6 |
| 8128 | SIP strobe (visual alerter), white LEDs, 11 patterns | 4.8 × 4.8 × 3 in | Plastic bracket fits **single and double gang boxes** or low voltage brackets. Wall or ceiling | PoE 802.3af Class 0, 15.4 W max, 2 W idle | Relay input (as 8186). Relay output 30 V 50 mA NO | IP66 when installed with gaskets |
| 8201 | SIP PoE intercom, stainless faceplate, one call button | 4.5 × 4.5 × 1.65 in | **Flush or surface in a 2-gang electrical box**. Plastic bezel for surface mount | PoE 802.3af Class 0, 4 W max, 2 W idle | RJ45 only on the sheet | Outdoor rated with gaskets |
| 8305 | Multi-interface IP paging adapter (to a legacy amp or FXS port) | 6.9 × 4.3 × 1.3 in | Snap mounting bracket | PoE 802.3af Class 0, 4 W max | Telephone port (FXS side), 8 Ω output, balanced line out, relay input, relay output 30 V 50 mA NO, aux 3.5 mm line out. Indoor only | Indoor |
| 8301 | IP paging adapter and scheduler (drives a legacy amplifier's dry page input) | 7.1 × 4.3 × 1.3 in (sheet); 6.75 × 4.3 × 1.18 in (line drawing). See the 8301 section | Snap mounting bracket, wall, horizontal | PoE 802.3af Class 0, 4 W max, 2 W idle | Terminal block 1 to 8, mini-XLR line in and out, 3.5 mm AUX in and out, RJ45. See the 8301 section | Dry indoor only |

Accessories that plug into the relay input: 1202 call button, 1203 call switch, 1204 (named on the 8186 and 8128 sheets).

## Supervised relay input (8186, 8128, 8305)

Algo prints a current table instead of terminal names:

| Mode | Active | Idle | Tamper |
|---|---|---|---|
| Normally open | > 4 mA | < 4 mA | — |
| Normally open, supervised | > 20 mA | 4–20 mA | < 4 mA |
| Normally closed | < 4 mA | > 4 mA | — |
| Normally closed, supervised | 4–20 mA | > 20 mA | < 4 mA |

Nominal 12 V source, current limited to 40 mA. **Typical supervision resistor: 1 kΩ**, at the button end.

Printed terminal labels on the relay blocks: **not published** on the product sheets. Mounting height: **not published**.

Sources: [8186 sheet](https://www.algosolutions.com/resources/product-sheets/8186), [8128 sheet](https://www.algosolutions.com/resources/product-sheets/8128), [8201 sheet](https://www.algosolutions.com/resources/product-sheets/8201), [8305 sheet](https://www.algosolutions.com/resources/product-sheets/8305), [8301 sheet](https://www.algosolutions.com/resources/product-sheets/8301). The 8301 section below lists its own sources.

## 8301 IP Paging Adapter and Scheduler

Researched 2026-10-02 for Plot typical "IP Paging Adapter to Paging Amplifier" (AV kind, Bogen TPU60B amplifier).

Sources:

- **PS**: [8301 product sheet](https://www.algosolutions.com/resources/product-sheets/8301) (PDF PS8301BR-290526, 2 pages), page 2.
- **UG**: [8301 User Guide](https://docs.algosolutions.com/docs/8301-user-guide), an HTML page (no PDF), sections "Installation", "Wiring Connections", "Hardware".
- **AIG**: [Algo Paging Adapter and Amplifier Integration Guide](https://docs.algosolutions.com/docs/algo-paging-adapter-amplifier-integration-guide), section "Bogen TPU-35/60/100/250 with 8301", figure "8301 Recommended Wiring for Bogen TPU-35/60/100/250".
- **LD**: [8301 line drawing](https://www.algosolutions.com/wp-content/uploads/2021/07/8301-Line-Drawing-scaled.jpg) on the product page (raster, with dimension callouts).

### Size, mounting, power

| Fact | Value | Source |
|---|---|---|
| Size | 7.1 × 4.3 × 1.3 in (18.0 × 10.9 × 3.2 cm) | PS p2 |
| Size, second figure | 6.75 × 4.3 × 1.18 in (17.2 × 10.9 × 3.0 cm). Differs from PS; Plot uses PS | LD |
| Weight | 0.9 lb | PS p2 |
| Mounting | Snap bracket included. "Wall-mountable in a horizontal orientation using the supplied bracket", four #8 screws into drywall anchors | PS p2, UG Installation |
| Mounting height | **not published** | — |
| Environment | 32 to 104 °F, 10–95 % RH non-condensing, dry indoor locations only | PS p2 |
| Power | PoE IEEE 802.3af Class 0, 48 V, 15.4 W at the switch; 4 W max at the device; 2 W idle | PS p2 |
| PoE source | "48 V 350 mA IEEE 802.3af compliant", switch or injector | UG Hardware |
| Draw used in Plot | 83 mA (4 W ÷ 48 V), worked out, not printed | PS p2 |

### Terminals as printed

Back panel (UG Back View; PS p2 photo):

| Printed | Kind | What it does | Role in Plot |
|---|---|---|---|
| LINE IN (mini-XLR) | Jack | Balanced, isolated input; pass-through to Line Out or multicast | signal |
| LINE OUT (mini-XLR) | Jack | Balanced, isolated output to an amplifier, level set in the web page | signal |
| LINE IN 1, 2 | Terminal block | Pair parallel to the mini-XLR line in, polarity independent | signal |
| LINE OUT 3, 4 | Terminal block | Pair parallel to the mini-XLR line out, polarity independent | signal |
| RELAY IN 5, 6 | Terminal block | Dry contact input, NO or NC, optional supervision (1 kΩ EOL). Inactive by default | signal |
| RELAY OUT 7, 8 | Terminal block | Contact closes while the 8301 is active. Normally open only. Max 30 V 50 mA | relayC (7), relayNO (8), contact "RELAY OUT" |

Front panel (UG Front View; PS p2 photo): RESET (button), RJ45 (PoE), LEDs SIP, MCAST, INPUT, OUTPUT, AUX IN (3.5 mm, line level, non-isolated), AUX OUT (3.5 mm, line level, non-isolated).

The terminal numbers 1 to 8 are printed under the block; LINE IN/OUT and RELAY IN/OUT are printed above it. Which of 7 or 8 is the common is **not published** (a dry NO contact, so it does not matter for the wiring).

Note: the UG captions "Front View" and "Back View" sit above the wrong pictures; the text (AUX jacks on the front, XLR on the back) and the PS photos agree with the table above.

### Relay input

| Mode | Active | Idle | Tamper |
|---|---|---|---|
| Normally open | > 4 mA | < 4 mA | — |
| Normally open, supervised | > 20 mA | 4–20 mA | < 4 mA |
| Normally closed | < 4 mA | > 4 mA | — |
| Normally closed, supervised | 4–20 mA | > 20 mA | < 4 mA |

PS p2 prints a nominal 12 V source, 40 mA limit; UG says 13 V. Typical supervision resistor 1 kΩ (PS p2). Takes the 1202, 1203, 1204, 1205 accessories.

### Wiring to a Bogen TPU-35/60/100/250 (AIG)

| 8301 | Bogen TPU | Notes |
|---|---|---|
| Line Out 3, 4 | TEL BAL R, T (AIG draws 3 to R and 4 to T) | Dry page audio, not polarity sensitive (UG), so Plot's V11 lands 3 on T and 4 on R to keep the wires from crossing. Set Line Out Analog Output Level to 0 dBm 600 Ω (0.775 V rms) |
| Relay Out 7, 8 | MUSIC MUTE (AIG draws 7 to the right screw, 8 to the left) | Mutes background music during a page. A dry contact, so either screw works; V11 lands 7 left, 8 right |

Set the TPU DIP switches: CC down, P/P in the middle (AIG). The UG "Algo 8301 - Wiring Diagram" shows the same two pairs (Line Out 3, 4 as "Dry Page"; Relay Out 7, 8 as "Dry Contact") to a generic amplifier. Amplifier input impedance must be 600 Ω to 10 kΩ (UG). Line Out levels: 0, −10, −20 dBm into 600 Ω (UG Features).

Stencil: the PS front and back views are photos, and the LD is a raster perspective, so there is no vector view to lift. Plot draws the 8301 from its published size. No Algo Visio stencil was found on the product page.
