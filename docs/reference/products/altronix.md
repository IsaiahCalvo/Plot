# Altronix ACM series lock power supply

EDC powers maglocks and strikes from an Altronix supply on AMAG, Lenel and Genetec jobs (Mercury or AMAG boards); the lock home run goes "To Lock Power Supply" (`docs/agents/plot-for-agents.md`). This file covers the ACM series, which pairs a power supply board with an ACM8 access power controller, and the Securitron M62D maglock used in the first Altronix typical.

Researched 2026-10-02. Page numbers are the PDF's own printed page numbers.

## Why the AL600ULACM

- One box powers and switches eight doors: eight fused outputs, each fail safe or fail secure, each triggered by the access panel's relay (install guide p. 2, p. 4).
- Fire alarm disconnect per output, latching or not, from a dry contact or a polarity-reversal signal circuit (p. 3, p. 4).
- 12 or 24 VDC at 6 A in total, set by one switch (p. 2). The AL400ULACM gives only 3 A at 24 VDC; the AL1012ULACM and AL1024ULACM are fixed voltage.
- UL 294 listed for access control (p. 2).
- Class 2 jobs need the CB models instead (AL600ULACMCB), because the AL600ULACM outputs are not power-limited (p. 8).

## Models

| Model | Output | Total current | Outputs | Each output | Enclosure (H x W x D) | Weight | Source |
|---|---|---|---|---|---|---|---|
| AL400ULACM | 12 VDC or 24 VDC | 4 A at 12 V, 3 A at 24 V | 8, power-limited | 3.5 A fuse (guide); 2.5 A (datasheet chart) | 15.5 x 12.23 x 4.5 in | 10.7 lb | Guide p. 2, datasheet p. 1-2 |
| **AL600ULACM** | 12 VDC or 24 VDC | 6 A | 8, not power-limited | 3.5 A fuse | 15.5 x 12.23 x 4.5 in | 10.3 lb | Guide p. 2, datasheet p. 1-2 |
| AL1012ULACM | 12 VDC | 10 A | 8 | 3.5 A fuse | 15.5 x 12.23 x 4.5 in | 10.7 lb | Guide p. 2 |
| AL1024ULACM | 24 VDC | 10 A | 8 | 3.5 A fuse | 15.5 x 12.23 x 4.5 in | 11.75 lb | Guide p. 2 |
| "J" models | as above | as above | 8 | 3.5 A fuse | 18 x 14.5 x 4.625 in, takes two 18 AH batteries | 14-14.9 lb | Datasheet p. 2, p. 4 |

The two Altronix documents disagree on the AL400ULACM output rating (3.5 A in the guide, 2.5 A in the datasheet chart). Plot uses the AL600ULACM, where both say 3.5 A.

- **Input:** 115 VAC, 60 Hz, 3.5 A (AL600ULACM). Input fuse 5 A / 250 V. ACM8 main fuse 10 A / 250 V (guide p. 2, p. 3).
- **Voltage switch:** power supply board SW1 ON = 12 VDC, OFF = 24 VDC (guide p. 2, p. 3).
- **Standby (AL600ULACM, 40 AH):** 4 hr standby: 5.5 A at 12 V, 5.75 A at 24 V. 24 hr standby: 0.5 A at 12 V, 0.75 A at 24 V (guide p. 2). AL600ULACM has no battery fuse (datasheet p. 2).
- **Mounting:** wall, two upper keyholes and two lower screws; ground the enclosure to earth (guide p. 3). Mounting height: **not published**.
- **Drawing:** vector dimension drawing on datasheet p. 3 (front, sides, top, bottom); the same drawing is on guide p. 12. Altronix also posts a `.dwg` per model on the product page.

## Terminals as printed (install guide p. 6, p. 7 Fig. 1, p. 8 Fig. 2)

**Power supply board**

| Printed | What it does | Plot role |
|---|---|---|
| `L`, `G`, `N` | 115 VAC in. Do not use `G`; the green flying lead goes to earth | `mains`, `ground`, `mains` |
| `+ DC –` | DC out to the ACM8 board (factory wired) | `source+`, `source-` |
| `+ BAT –` | Standby battery, 0.7 A charge | `source+`, `source-` (Plot has no battery role) |
| `AC FAIL NC C NO` | Form C, 1 A at 28 VDC; energized while AC is present | relay set "AC FAIL" |
| `BAT FAIL NC C NO` | Form C, 1 A at 28 VDC; energized while the battery is good | relay set "BAT FAIL" |

**ACM8 access power controller**

| Printed | What it does | Plot role |
|---|---|---|
| `– Power +` | 12 or 24 VDC in from the supply board (factory wired) | `power-`, `power+` |
| `– Control +` | Separate supply for the ACM8; only when jumpers J1 and J2 are cut | `power-`, `power+` |
| `TRIGGER INPUT 1-8`: `IN`, `GND` | Normally open dry contact or open collector sink from the access panel, keypad, REX | `signal` |
| `OUTPUT 1-8`: `NC`, `C`, `NO`, `COM` | `NC` + and `COM` − = fail safe; `NO` + and `COM` − = fail secure; `C` + and `COM` − = unswitched aux. Shown untriggered. With the fuse out, `NC C NO` become a dry form C, 5 A at 24 VAC/VDC | `source+` (NC, C, NO), `source-` (COM) |
| `FACP INTERFACE`: `+ INP –`, `T`, `+ RET –` | Fire alarm input: dry NO or NC, or a signal circuit (polarity reversal). Hook-ups Fig. 4-8, pp. 9-10 | `signal` |
| `FACP NO C NC` | Form C alarm report, 1 A at 28 VDC, not evaluated by UL | relay set "FACP" |

**Settings on the ACM8** (guide p. 4, p. 7):

- `SW1-SW8`: one per output. **OFF = fire alarm disconnect on**, ON = off. Note that the supply board's voltage switch is also called SW1.
- `FACP` jumper: intact = dry input, cut = wet input.
- `J1`, `J2`: intact = one supply for the ACM8 and the locks; cut = two supplies.
- `J3`: intact = DC input, cut = AC input.
- `LED1-LED8` red: output relay energized. `TRG` green: fire alarm input triggered.

**Wiring diagram:** "Typical Application Diagram", guide p. 7 (Fig. 1). The access panel's relay `C`/`NO` goes to `IN`/`GND`; a mag lock lands on an output's `NC` and `COM`; an electric strike on `NO` and `COM`.

## Securitron M62D maglock (lock in the proof typical)

| Item | Value | Source |
|---|---|---|
| Holding force | 1,200 lb | Securitron PN 500-10420 Rev. F, p. 1 |
| Size | 8 L x 3 H x 1.75 D in | p. 1 |
| Power | 12 or 24 VDC, auto sensing; 250 mA at 12 V, 150 mA at 24 V | p. 1 |
| Mounting | Door frame header, corner away from the hinges, secure side of an outswing door | p. 2 |
| DPS rating | 30 VDC, 125 mA max | p. 1 |
| Leads ("D" version, Fig. 14) | `+` Red, `−` Black; DPS `C` Yellow, `NC` Blue, `NO` Brown | p. 8 |
| DPS states | Blue and Yellow connect with the door closed; Brown and Yellow with the door open | p. 9 |
| Release | Full-wave rectified DC only; reversed polarity does not lock. No inductive kick, so no diode across it | p. 7 |

Plot lands L3 on Yellow (`C`) and Blue (`NC`), as Securitron's Fig. 14 sends `C` to REF and `NC` to DOOR STATUS.

## Sources

- [Altronix AL600ULACM product page](https://www.altronix.com/products/AL600ULACM) and [AL400ULACM product page](https://www.altronix.com/products/AL400ULACM)
- [ACM Series datasheet, Rev. 06222023](https://www.altronix.com/library/pdf/data_sheets/DS_ACMseries.pdf) (4 pages)
- [ACM Series installation guide, Rev. 050819](https://www.altronix.com/library/pdf/installation_instructions/ACMseries_DIP.pdf) (12 pages)
- [Securitron M32/M62/M82B installation instructions, PN 500-10420 Rev. F](https://static-mpc-spear-production.assaabloy.com/asfe//Fetchfile.aspx?id=45247)
