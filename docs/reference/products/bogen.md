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
| TPU60B | Telephone paging amplifier, 60 W RMS (TPU35B 35 W, TPU100B 100 W, same box and manual) | 14-1/4 W × 8-3/8 H × 3-5/8 D in, 15 lb (TPU p. 11) | Wall (four #8 × 5/8 in screws supplied) or 19 in rack on the RPK82 kit. Nothing above it, or 12 in open; 2 in open below (TPU p. 5) | 120 VAC 60 Hz, 1.5 A; 1.6 A breaker; no power switch (TPU p. 6, p. 11) | Input strip: MUSIC MUTE, TEL BAL, and more; output strip 70V, COM, GND. See the TPU section |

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

### TPU60B telephone paging amplifier (TPU35B, TPU60B, TPU100B)

Source: **TPU**, Bogen "Telephone Paging Amplifier Models TPU35B, TPU60B, TPU100B, TPU250, Installation and Use Manual", 54-5900-01E ([PDF](https://www.bogen.com/sites/default/files/2021-01/tpu250-100b-60b-35b_manual.pdf)). Page numbers are the manual's printed ones.

Input strip, left to right, under the left access cover, as printed (TPU p. 6, Fig. 4):

| Printed | Screws | What it does | Role in Plot |
|---|---|---|---|
| MUSIC MUTE | 2, **unmarked** under one bracket | Mutes the music while shorted. Needs a normally open dry contact (p. 6, p. 11) | signal (both), `text: ""` so the screws print nothing |
| MIC BAL | – , + | Lo-Z balanced dynamic microphone (p. 6) | signal |
| GND | 1 | Microphone shield (p. 6) | ground |
| TEL BAL | T, R | 600-ohm, dry-loop, balanced, transformer-isolated telephone page input; a page here mutes the music by voice (VOX) (p. 6, p. 11) | signal |
| MUSIC IN | 1 | Background music, Hi-Z, mono, unbalanced (p. 6, p. 11) | signal |
| GND | 1 | Music ground | ground |
| CONTACT RING | 1 | Night ringer from a dry contact closed across CONTACT RING and GND (p. 7) | signal |
| TEL RING | T, R | Night ringer from a 90 V ring signal (p. 7) | signal |

Output strip, under the right access cover (TPU p. 8): 16 Ω, 25V, 25VCT, 70V, COM, GND. 70 V speakers go between 70V and COM. A factory shorting clip joins COM and GND (unbalanced output); take it off for a balanced output.

Other facts: TEL sensitivity −20 dBm (77 mV); the amplifier has no power switch, so unplug it to turn it off (p. 6, p. 11). Mounting height: **not published** (only the clearances above). Fig. 4 draws the TPU250's strip; the manual uses it for every model.

Plot's part: `AMP` in `src/document/typical-gen/presets/av-head-parts.ts` (MUSIC MUTE 1, MUSIC MUTE 2, TEL T, TEL R, 70V, COM, GND, line cord).

## Mounting height and spacing

- Bogen gives **no mounting height** for the wall baffle or call switch.
- Wall baffle layout (install guide): aim all baffles the same way. In halls, one about every 20 ft. A classroom usually needs one, at the front of the room or near the entrance.

Sources: [NQ-S1810CT-T1 data sheet](https://fullcompass.com/common/files/90137-NQS1810CTT1DataSheet.pdf), [NQ-S1810WT-G3 install guide](https://www.bogen.com/sites/default/files/2023-06/740-00169A%20NQ-S1810WT-G3%20%20Installation%20and%20Use%20Guide%20%281%29.pdf), [NQ-S1810WT-G3 product page](https://www.bogen.com/product/education-e7000-commercial-c4000-standalone-ip-paging-devices/voip-wall-baffle-speaker-nq), [NQ-E7020 spec sheet](https://www.bogen.com/sites/default/files/2026-01/750-00027_NQ-E7020%20Spec%20Sheet_C4K.pdf), [NQ-E7020 application manual](https://www.bogen.com/sites/default/files/wp-content/uploads/bogen-ip/NQ_E7020-Digital-Call-Switch-Application.pdf), [S86/S810 ceiling speaker specs](https://www.fullcompass.com/common/files/19452-S810Specifications.pdf), [NQ-GA10P (reseller page)](https://www.thetelecomspot.com/products/bogen-nq-ga10p-nyquist-10w-poe-plenum-rated-intercom-module), [NQ-GAXMR1 (reseller page)](https://www.thetelecomspot.com/products/bogen-nq-gaxmr1-nyquist-ip-paging-system-distributed-audio-transformer-module-40w).

## S5T foreground speaker (NEAR)

From the S5/S5T owner's guide, Technical Specifications (read 2026-11-10). Library Typical V27.

| Fact | Value |
|---|---|
| Models | S5TW white, S5TB black; S5 is the 8 ohm only version |
| Size | 9-3/4 H × 6-7/8 W × 6-1/8 D in; 8-1/8 in deep on its bracket |
| Weight | 9 lb |
| Drivers | 5-1/4 in metal-composite cone, 1 in titanium horn-loaded tweeter |
| 70 V taps | 32, 16, 8, 4, 2, 1 W |
| Terminals | Pressure clamp (the guide prints no terminal names; Plot draws + and −) |
| Mount | Its aluminum bracket, in the box; safety cable CK10 is an option |
| Mounting height, weather rating | **not published** |

