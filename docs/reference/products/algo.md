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
| 8301 | IP paging adapter and scheduler (older sibling of 8305) | 6.75 × 4.3 × 1.18 in | Bracket | PoE 802.3af | XLR and terminal block balanced audio out to an amplifier | Indoor |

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

Sources: [8186 sheet](https://www.algosolutions.com/resources/product-sheets/8186), [8128 sheet](https://www.algosolutions.com/resources/product-sheets/8128), [8201 sheet](https://www.algosolutions.com/resources/product-sheets/8201), [8305 sheet](https://www.algosolutions.com/resources/product-sheets/8305), [8301 (reseller summary)](https://deploydepot.ca/products/8301).
