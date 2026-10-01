# Bosch DS160 request-to-exit motion sensor: DIP switches and settings

Researched 2026-10-01 for Isaiah's comment on Door Type B4: every switch on the part we use, the right setting for each way Plot wires it, and how the typical should say so.

**Part.** Bosch DS160 (light grey; DS161 is the same in black). Plot's `rexMotion()` in `src/document/typical-gen/presets/hardware-devices.ts`.

**Source.** Bosch, *DS160/DS161 Installation Guide*, F01U252567-01, 9/11 (8 pages). Bosch's own link (`cdn.commerce.boschsecurity.com/.../Installation_manual_Installation_Manual_enUS_91122114699.pdf`) now returns 404 after the move to boschbuildingtechnologies.com, so the copy read is the same Bosch PDF hosted by a distributor: <https://copiax.se/images/doc/10015535_ins.pdf>. An older 2001 Detection Systems edition (<https://absupply.net/images/ds160_2011.pdf>) has the same switch table. Both are saved in the session scratchpad (`ds160/`), not in the repo. Page numbers below are the 2011 guide's.

**Who uses it in Plot** (`grep -rn rexMotion src/`):

| Typical | File | Wiring | DIP drawn |
|---|---|---|---|
| G1 (SE-011 SEC-L07, strike) | `presets/door-se011-g1.ts` | Relay 1 C + NO to panel REX input (L2 Green, White). Relay 2, R, D unused | 1, 3, 7 ON |
| B4 (SE-011 SEC-L03, maglock) | `presets/door-separate.ts` | Relay 1 C + NO to panel REX input (L2). Relay 2 C + NC in series with maglock power (E1). R, D unused | 1, 3, 7 ON |
| A5 (Plot's own strike door) | `presets/door-strike.ts` | Not `rexMotion()`; a four-terminal "DS160 class" PIR, relay 1 C + NO to panel REX | none |

## Every switch and setting on the board

The board has one 10-position DIP switch, a sounder volume knob, a cover tamper switch, an LED, the lens, three masking wedges and a lock-down screw (2001 edition, page 2, section 3.6). There are no jumpers. The manual prints a factory default only for the relay time (0.5 s, all three timer switches OFF). It prints no default for the other seven switches.

| Switch | What it does | ON | OFF | Page |
|---|---|---|---|---|
| 1 | LED | LED lights on motion (and flashes at power-up until ready) | LED never lights | p. 5, §4.1 |
| 2 | Timer reset | Timer restarts on every new motion; relays hold until no motion and timer runs out | Relays drop when the timer runs out even if motion continues, then fire again | p. 5, §4.2 |
| 3 | Relay mode (both relays) | Fail safe: relays energized when idle, drop on motion **and on loss of power** | Fail secure: relays energized only on motion; Bosch says the AHJ must approve this mode | p. 5, §4.3; contact states p. 2, Fig. 8 |
| 4, 5, 6 | Relay time | See the table below | | p. 5, §4.4, Table 2 |
| 7 | Sensitivity | High (REX mode) | Low (security sensor) | p. 5, §4.5 |
| 8 | Door secure mode (with 9 and 10) | 8, 9, 10 all ON: relays drop 10 s after motion if the door never opens, or 2 s after it opens and closes. Needs relay time 16 s or more | All OFF: off | p. 5, §4.6; wiring p. 4, §3.3.7 |
| 9, 10 | What the R input does (with 2) | See the table below | | p. 6, §4.7, Table 3 |

**Relay time, switches 4, 5, 6** (p. 5, Table 2): 0.5 s OFF OFF OFF (factory default); 1 s OFF OFF ON; 2 s OFF ON OFF; 4 s OFF ON ON; 8 s ON OFF OFF; 16 s ON OFF ON; 32 s ON ON OFF; 64 s ON ON ON. One time for both relays.

**R input function, switches 9 and 10** (p. 6, Table 3):

| 9 | 10 | Function | What R does |
|---|---|---|---|
| OFF | OFF | Keycard input | Closing R fires the relays as if motion were seen (Bosch's example: a card reader's NO contact). Open R does nothing |
| OFF | ON | Direct sounder | Sounder on while R is open. No effect on the relays |
| ON | OFF | Sequential logic | The sensor only responds while R is open, or for 10 s after R closes |
| ON | ON | Monitor door contacts | Uses D: sounder if the door is held open with 10 s left on the timer, or opened without motion first. Needs relay time 16 s or more |

**Terminals** (p. 2, Table 1): `-`, `+` power 12-30 V AC or DC; `R` remote input, a normally closed contact; `D` door contact input, a normally closed contact, **"Do not share these contacts with any alarm systems"**; `T T` cover tamper, normally closed.

**Relay contacts** (p. 2, Fig. 8; p. 8 specs): two form C sets, 1 A at 30 V, resistive. With switch 3 ON, idle C-NC is closed and C-NO open; on motion **or with no power** C-NO closes and C-NC opens. With switch 3 OFF the idle and motion states swap, so the printed NO and NC names are only true with switch 3 ON. Bosch's guide marks the first relay set on the strip as the **EMF spike-protected relay** and puts the maglock on it (p. 2, Fig. 9; p. 3, §3.3.2). The other set is for non-inductive loads, or needs a diode or bridge rectifier on the lock, unless the lock already has suppression (most UL listed maglocks do).

**Strip order.** The 2011 guide prints the relay strip `NO C NC NO C NC` (p. 2, Fig. 8). The 2001 edition and SE-011 print `NC C NO NC C NO`. Plot copies SE-011. The terminals are named, so the wiring is right either way, but the drawn order may not match the board an installer opens.

## What Schneider prints

- **SE-011** names the part: legend REX(T2) "Request-to-exit Device, Motion Sensor, DS160, Bosch" (PDF page 55). B4 (SEC-L03, PDF page 83) and both G1 views (SEC-L07, PDF page 87) draw the same 10-way DIP graphic under the detector box. Read from the PDF's vector fills, not by eye: **1, 3 and 7 ON; 2, 4, 5, 6, 8, 9 and 10 OFF** on all three. Switch 9 is OFF (its slider is at the bottom like 8 and 10). Plot's `dipSwitch: [1, 3, 7]` matches.
- **Galaxy** names the DS160 in its legend, REX(T3) "Glass Door PIR, Bosch DS160" (Core and Shell, PDF page 89), but its G7 typical (PDF page 133) draws a different, leaded single-relay sensor, with a small graphic of its own switches under it (sensitivity at H, Fail Safe). Outdoor doors get an Optex OP-08CBL (same page and plan pages 26-35). No DS160 DIP graphic.
- **Columbia Site O** A4 (PDF page 61) draws another leaded REX with EMF and non-EMF relays and a 6-way DIP graphic; no model is named. **550 Madison** draws a 2-relay REX with no switch graphic.
- No Schneider sheet writes the DS160 settings as text. The settings are always the switch graphic under the device.

**What 1, 3, 7 means:** LED on; timer does not restart while motion continues; fail-safe relays; 0.5 s relay time (the factory default); high sensitivity; door secure off; R as keycard input, which does nothing with R left open; D ignored.

## The right setting for each way Plot wires it

| Configuration | Switches ON (rest OFF) | Why |
|---|---|---|
| **REX signal only**: relay 1 C + NO to the panel REX input (G1, A5) | **1, 3, 7** (SE-011 as drawn) | Switch 3 must be ON or C-NO is closed at idle and the panel sees a constant REX. 0.5 s is a pulse; the panel's own REX time sets the shunt. Right for G1 as wired |
| **Maglock**: relay 1 to the panel REX input, relay 2 C + NC breaking lock power (B4) | **1, 2, 3, 5, 6, 7** (recommended); SE-011 prints 1, 3, 7 | Switch 3 ON is required: C-NC opens on motion and on loss of sensor power, so the lock drops either way (IBC 1010.2.11, sensor release). Switch 2 ON keeps the lock released while someone is still in view; at 0.5 s with switch 2 OFF the lock re-energizes every half second during a slow exit. 4 s gives time to push the door |
| **Maglock with D to a door contact, door secure** | **1, 2, 3, 4, 6, 7, 8, 9, 10** | Lock relocks 2 s after the door shuts, or 10 s after motion if nobody opens it. Bosch requires 16 s relay time (4 and 6 ON) and switch 2 ON |
| **Any door with D to a door contact, propped-door sounder** | **1, 2, 3, 4, 6, 7, 9, 10** | Sounder if the door stays open into the last 10 s, or opens with no motion first. 16 s minimum. Set the volume knob. A card entry from outside chirps until the person walks under the sensor |
| **Without D** (all current presets) | 8, 9, 10 OFF | Leave D and R empty; nothing needs a jumper. Bosch says to tighten unused terminals for sounder quality (p. 3) |

The R input (keycard, sequential logic, direct sounder) is not used by any preset, so there is no R configuration to set.

## Problems in the current wiring

1. **D cannot share the maglock's door contact.** B4's door contact is the maglock's built-in single form C (White NO, Black C, Red NC), and L3 takes it to the panel. Bosch forbids sharing D's contact with another system (p. 2, Table 1). The D configurations above need a separate contact or a double-pole door contact. As drawn now, D is unused, so nothing is wrong today.
2. **Maglock on the relay Bosch does not protect.** B4 breaks lock power on relay 2. If relay 2 is the second set on the board, it is the non-spike-protected one. Either note that the maglock must have built-in suppression (most UL listed ones do), or move the lock to the protected relay and the panel REX to the other. Needs a look at a real board to confirm which set SE-011 calls relay 1.
3. **Strip order** differs from the current guide, as above. Cosmetic.
4. **0.5 s non-resettable on a maglock** (B4 as SE-011 draws it) works but can bounce the lock during a slow exit. Not a wiring error; a setting choice for Isaiah.

The relay is rated 1 A at 30 V. Maglock current must stay under 1 A, and lock voltage at or under 30 V.

## Proposed way to show it on the typical

**Every typical that uses the DS160 prints the DIP graphic under the device, set for that typical's wiring** (B4, G1, and A5 once A5 uses `rexMotion()`). That is Schneider's way: a switch graphic under the device, no text (SE-011 B4 and G1; Galaxy G7 does the same for its sensor). Plot already draws it from `dipSwitch`.

Add one line of text under the graphic so an installer does not have to decode the sliders. Proposed exact wording, 7 pt Calibri like the device name, centred under the graphic:

- G1 and A5: `DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity`
- B4 (if Isaiah takes the recommendation): `DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity`
- B4 with door secure: `DIP 1, 2, 3, 4, 6, 7, 8, 9, 10 ON: fail safe, 16 sec, door secure mode`

And one sentence in the Door Operation notes of the maglock typical only, after the Egress paragraph:

> Motion Sensor Settings: Set the DIP switches as shown. Relay 2 is fail safe and removes lock power on motion or on loss of sensor power.

Not added to the drawings yet; Isaiah approves text formatting first.
