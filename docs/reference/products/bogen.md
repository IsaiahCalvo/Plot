# Bogen (paging, intercom, bells)

EDC lists Bogen on its paging, bells and clocks page. Bogen has two families:

- **Nyquist** (IP). Each speaker is a PoE network device with its own amplifier. A Nyquist server (C4000 commercial or E7000 education) runs paging, bells and intercom. Call switches hang off a speaker by a short CAN bus.
- **Analog 25 V / 70 V** speakers wired in parallel to an amplifier. A Nyquist PoE module or amplifier can drive them.

Researched 2026-09-30.

## Products

| Model | What it is | Size | Mounting | Power | Rating |
|---|---|---|---|---|---|
| NQ-S1810CT-G3 / -T1 | Nyquist IP ceiling speaker, 8 in, talkback mic | 13 in W grille × 3.25 in deep | Lay-in or drywall ceiling. Back box **RE84** recessed enclosure, **TB8** tile bridge, **MR8** mounting ring when no RE84 | PoE 802.3af **Class 3**. 10 W amp | Not listed |
| NQ-S1810WT-G3 | Nyquist IP wall baffle speaker, talkback mic | 9.2 W × 10 H × 5.2 D in | Flush on a standard electrical **gang box** (screws supplied), flat wall, or angled wall | PoE 802.3af Class 3. 10 W amp | Max 35 °C |
| NQ-GA10P / NQ-GA10PV | Nyquist 10 W PoE amp module ("turns any analog speaker into an IP endpoint"); PV adds HDMI out | Not published on pages read | In-wall, in-ceiling, shelf, or device mount; slotted flanges | PoE 802.3af, or 48 VDC PS4815W. 10 W into 8 Ω | UL 2043 plenum |
| NQ-GAXMR1 | Transformer for NQ-GA amps, to drive 25 V or 70 V speakers | Not read | Next to the amp | 40 VA | — |
| NQ-E7020(-G2) | Nyquist digital call switch (capacitive button, LED ring) | 1.54 W × 4.2 H × 1.15 D in | **Single gang box**, decora plate supplied | 5 VDC, 15 mA, from the speaker's CAN bus | — |
| S86T725PG8W | Analog ceiling speaker, 8 in, 13 in grille | 13 in dia × 3-1/4 in D | Ceiling (back box and tile bridge sold apart) | 25 V or 70 V line. Taps 4, 2, 1, 1/2, 1/4, 1/8 W | — |
| S810T725PG8W | Same, 10 oz magnet | 13 in dia | Ceiling | Same taps | — |

BR suffix models (e.g. S86T725PG8WBR) have a rear screw terminal strip for the taps. VR = recessed volume control, VK = volume knob.

## Terminals

### Nyquist speakers (NQ-S1810CT, NQ-S1810WT)

- **Network:** RJ45, Cat5 or better, PoE.
- **Relay:** one Form C SPDT, 2 A @ 30 VDC. The A&E spec names the connections: `NC`, `Common`, `NO`, and `G` (ground). The install guide says `NO`/`COM` for a normally open device and `NC`/`COM` for normally closed. Use only on 12 V / 24 V circuits. Meant to mute the room's A/V.
- **CAN bus** (pluggable, for call switches): `CAN_H`, `CAN_L` on a Cat5 twisted pair, plus `5V` and ground. The module prints the block "CAN 2.0" as `5V`, `CANH`, `CANL`, `GND`, then the relay's `NC`, `COM`, `NO` (NQ-S1810CT-T1 installation guide, Figure 3).
- **Aux speaker out** (NQ-S1810CT-T1 only): feeds up to four passive 25 V or 70 V speakers. 4 W total (four at 1 W or two at 2 W). All aux speakers on the same tap voltage.

### NQ-E7020 digital call switch

- Four screw terminals on the back: `GND`, `CL`, `CH`, `5V`. Wire to the matching terminals on the speaker.
- CAN_H and CAN_L must be a twisted pair (Cat5). 5V and ground can be any pair.
- Switches can daisy-chain. **The last switch on the bus must have its termination switch ON.** This is the Bogen version of an end-of-line device: no resistor to install, just the switch.
- Length limits come from voltage drop on 24 AWG solid copper (chart in the application manual). Do not use copper-clad aluminum.

### Analog speakers

- Two wire leads (or BR screw terminals): the common and the tap for the chosen watts. Parallel on a 25 V or 70 V line.
- T725 primary: COM (Black) and nine taps. 25 V only: 4 W Brown, 2 W Red, 1 W Orange. Shared: Yellow 70 V 4 W / 25 V 1/2 W, Green 70 V 2 W / 25 V 1/4 W, Blue 70 V 1 W / 25 V 1/8 W. 70 V only: 1/2 W Violet, 1/4 W Gray, 1/8 W White. Bogen's NQ-S1810CT-T1 guide (Figure 5) prints "70V/4W yellow wire, 25V/4W brown wire, COM black wire" on the same transformer.
- Cable: common practice is 18/2 or 16/2 speaker cable, not given by Bogen on the sheets read.

## Mounting height and spacing

- Bogen gives **no mounting height** for the wall baffle or call switch.
- Wall baffle layout (install guide): aim all baffles the same way. In halls, one about every 20 ft. A classroom usually needs one, at the front of the room or near the entrance.

Sources: [NQ-S1810CT-T1 data sheet](https://fullcompass.com/common/files/90137-NQS1810CTT1DataSheet.pdf), [NQ-S1810WT-G3 install guide](https://www.bogen.com/sites/default/files/2023-06/740-00169A%20NQ-S1810WT-G3%20%20Installation%20and%20Use%20Guide%20%281%29.pdf), [NQ-S1810WT-G3 product page](https://www.bogen.com/product/education-e7000-commercial-c4000-standalone-ip-paging-devices/voip-wall-baffle-speaker-nq), [NQ-E7020 spec sheet](https://www.bogen.com/sites/default/files/2026-01/750-00027_NQ-E7020%20Spec%20Sheet_C4K.pdf), [NQ-E7020 application manual](https://www.bogen.com/sites/default/files/wp-content/uploads/bogen-ip/NQ_E7020-Digital-Call-Switch-Application.pdf), [S86/S810 ceiling speaker specs](https://www.fullcompass.com/common/files/19452-S810Specifications.pdf), [NQ-GA10P (reseller page)](https://www.thetelecomspot.com/products/bogen-nq-ga10p-nyquist-10w-poe-plenum-rated-intercom-module), [NQ-GAXMR1 (reseller page)](https://www.thetelecomspot.com/products/bogen-nq-gaxmr1-nyquist-ip-paging-system-distributed-audio-transformer-module-40w).
