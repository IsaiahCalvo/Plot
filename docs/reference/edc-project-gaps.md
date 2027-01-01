# EDC work vs what Plot has

Compares the job mix in `edc-project-types.md` and `edc-project-types-2.md` (EDC ClickUp, read 2026-10-02) with Plot on branch `claude/gallant-brahmagupta-12ilw6`:

- typicals: `src/document/typical-gen/presets/*`, `src/document/typicals-builtin*.ts`
- stencils: `PRODUCT_STENCILS` / `PRODUCT_MODELS` (`src/document/typical-gen/symbols/products/`), listed in `products/stencil-library.md`
- cable types: `src/document/cable-types.ts` (seeded from Schneider's SE-011 legend)
- research: `docs/reference/products/*`, incl. `edc-stencil-coverage.md`

## What Plot already covers well

- **Cameras** (44 % of jobs): EDC camera typicals N1–N11, O1, P1–P2, Q1–Q2, R1–R4 for Verkada, i-PRO and Hanwha domes, minis, fisheye, bullet, multisensor, split. Verkada camera stencils are current.
- **Wired doors from Schneider sets**: A1, A2 (Wiegand), A3 (OSDP), A5 (strike + PIR REX), B3, B4, D1/D2, D5, G1, G5, T1 turnstile. Verkada AC12, AC43, AC62, AD34, AD64, AF64, AW33 stencils; Schlage AD-400, LE, NDE, XE360, L9000; Von Duprin 6211, 6300, 99EL, EPT-10; HES 1006, 9600; M62 maglock; DS160, 1078C, 2202A.
- **Paging typicals**: V1 speaker, V2 speaker, V3 horn, V4 siren, V5 strobe, V6 speaker-strobe, V7 IP speaker, V8 call switch, V9 attenuator, V10 head end, with cable codes U1–U4.
- **Product research**: Bogen, Algo, Valcom, Sapling, American Time, HALO, Wilson, LENS, Mitel / Zoom, Aruba, Meraki have files, several thin.

## Top 10 gaps, by how often EDC does the work

| # | Gap | Why it ranks here | What Plot lacks |
|---|---|---|---|
| 1 | **Verkada wired door**, EDC style | Access control is 32 % of jobs; almost every door is a Verkada AD34 on an AC12 / AC42 / AC62 | A typical built on AD34 + composite cable + GRI 4460A recessed contact + strike or electrified exit device (QEL / EL, concealed rod) + EPT-10, with a **no-REX, free-egress** variant. A1–A5 are Schneider doors (mortise lock, REX in the lock, HID readers). No GRI 4460A stencil; no QEL concealed-rod stencil |
| 2 | **Main-entrance video intercom door** | On most school and office access jobs, plus ~11 intercom-only jobs | No intercom typical at all. TD53 / TD63 / TK74 stencils exist. Needs intercom + relay to strike + reader, answer station (iPad), and the ButterflyMX / Aiphone entry panels used in multi-family |
| 3 | **Outdoor pole, PTZ and LPR cameras** | Parks, DPW, marinas, water plants, community centers: a large share of municipal camera jobs | N6 puts a dome on a pole, but nothing shows the pole cabinet, hardened PoE switch with battery, wireless bridge or 5G backhaul. No PTZ typical (CP52 stencil exists), no LPR typical (CR63 stencil exists) |
| 4 | **Bogen Nyquist paging devices** | Paging is 14 % of jobs; a big high school has hundreds of speakers | V-typicals are generic. No stencils for the NQ-S1810WBC speaker-clock, 2x2 drop-in, wall baffle, SPT15A horn, "armadillo", Nyquist controller, amplifiers or the E7030 analog station bridge. `edc-stencil-coverage.md` confirms no maker art exists, so these are `drawn` from datasheets |
| 5 | **LENS devices** | 8 % of jobs, nearly all schools; EDC's own product | Strobe (V5), speaker-strobe (V6) and siren (V4) exist. Missing: PoE lockdown button, ATS LED sign board, LENS headend / Nyquist I/O, Algo 8180 / 8186, and a LENS riser |
| 6 | **Intrusion alarm** | 17 alarm jobs plus alarms inside many camera + door jobs | No panel, expander, keypad, motion, glass-break, recessed contact or siren typical. No Verkada BP52 / BP42 / BE32 / BK22 / BR11 / BR13 / BZ32 / QM11 / WH52 stencils; no Honeywell ProSeries. Only FG-1625, DS160 and contacts exist |
| 7 | **Network: IDF rack, data outlet, AP** | Every job ends at an IDF PoE switch; phones (5 %) and Wi-Fi jobs need outlets and APs | No data-outlet or AP typical; no rack-elevation typical with PoE switch, patch panel, UPS. Only draw.io generic rack art. Aruba / UniFi / Meraki stencils not imported (see `edc-stencil-coverage.md`, "Bring in first") |
| 8 | **Wireless lock on a PIM** | ~8 wireless-lock jobs and the large district door jobs (53 of 79 doors on one school) | Built-ins show a wireless lockset and an ASSA Zigbee gateway. Missing: Allegion PIM400-485 stencil and a typical for AC12 as the RS-485 PIM host with its 12 V supply |
| 9 | **Cellular repeater** | 13 jobs (4 %) | No typical, no stencils (amplifier, donor antenna, dome, tap, surge), no coax cable type. `wilson.md` is a placeholder |
| 10 | **Vape / environmental sensor** | Few jobs so far but growing in schools | SV21/23/25 stencil exists; no ceiling-sensor typical (sensor, one Cat6, optional PoE splitter for two sensors); no HALO 3C stencil |

Gap 3, built 2026-10-02: N12 (dome on a pole, outdoor CAT6 A7), N13 (dome on a pole, fiber with a media converter and its power), Q3 (CB63-TE license plate camera on a pole), S1 and S2 (CP63-E PTZ on a pole and on a wall arm). Sources and open questions: `docs/ui/build-v3/typical-gen/pole-ptz-lpr.md`. The pole cabinet, hardened PoE switch with battery and wireless or 5G backhaul are still open.

Gap 7, built 2026-10-02: data outlets J1 to J3, HPE Aruba access points W1 to W4 (ceiling grid and hard lid, wall; CAT6 or CAT6A), IDF racks U1 (two-post) and U2 (four-post). Sources and open questions: `docs/ui/build-v3/typical-gen/network-typicals.md`.

Gaps 8 and 10, built 2026-10-02: C2 (Schlage AD-400 wireless lock on a PIM400-485, the PIM on a Verkada AC12 or AC42 over RS-485) and M5 (Verkada SV23 vape sensor, ceiling grid and hard lid, A1 PoE). Sources and open questions: `docs/ui/build-v3/typical-gen/wireless-lock-vape.md`. Schlage LE / NDE on an ENGAGE gateway, the PoE splitter and a HALO 3C typical are still open.

Gaps 6 and 9, built 2026-10-02: M6 (Honeywell VISTA-21iP intrusion alarm: keypad, door contact, motion, glass break on 2000 Ω end-of-line zones, siren on the 820 Ω bell output, battery, transformer, IP and LTE communicator) and M7 (WilsonPro Enterprise 1300 booster: donor on a roof mast, grounded surge protector, amplifier, tap, splitter, three domes on J2 coax). The circuit checker now checks end-of-line supervision and surge protection. Sources and open questions: `docs/ui/build-v3/typical-gen/intrusion-cellular.md`. Verkada BP52 / BP42 alarms and a split-mode booster are still open.

Next after these: fiber between buildings (riser or site plan typical), clocks and bell controllers (Sapling), bus cameras with gateways, ATS signs on their own, stadium speakers.

## Cable types EDC uses that Plot has no code for

Plot's list is Schneider's legend, all "Plenum, Indoor". EDC jobs also use:

- **Fiber**: 6-strand single-mode or multimode, indoor/outdoor, aerial or underground.
- **Coax**: 1/2 in heliax / 400-series for cellular donor and indoor legs.
- **Alarm bus**: 18/4 shielded (Verkada expanders, keypads).
- **16/2 power**: intercom power (U1 is speaker line only).
- **Outdoor / direct-burial Cat6** for poles and parking lots, and a non-plenum riser rating. The `installation` field exists but every seed says plenum.

## Conflicts with Isaiah's wiring rules

Fixed 2026-10-02 in `docs/spec/v2/cable-codes.md`: L4 is two conductors, the Wiegand reader cable is L5 (composite LW), CAT 6A is A4, and fiber, coax, shielded 18/4 and 16/2 have codes.

| Rule | Plot today | Conflict? |
|---|---|---|
| CAT6 is always A1 | A1 = 23AWG 4P Cat6, used by every camera and IP typical | No. One note: U2 (call-switch bus) is "24AWG 4P (Cat5e)"; if EDC pulls CAT6 everywhere, U2 should be A1 |
| REX has 4 conductors | L2 = 22AWG 4C | No |
| Door contact has 2 | L3 = 22AWG 2C | No |
| Lock has 2 | **L4 = 18AWG 4C** (Remee 725184, same as D1). The A1 drawing lands only red and black and leaves two unused | **Yes.** The Cable Types legend prints a 4-conductor lock cable |
| Card reader has 6, or 4 for RS-485 | **L1 = 22AWG 1P + 18AWG 2C** (4 conductors, OSDP). A2 reuses code L1 for a six-conductor Wiegand cable (`L1_WIEGAND`), but the legend row still describes 4 conductors. G4 is a second row with the same 4-conductor cable | **Yes, partly.** RS-485 is right; the Wiegand L1 has no 6-conductor row of its own |

Knock-on: the composite **L** row ("L1, L2, L3, L4") adds up to 14 conductors with a 4C lock. Under Isaiah's rules it is 12 (RS-485 reader) or 14 (Wiegand reader). EDC's field cable is a composite "banana" roll, so the composite row is the one EDC actually orders.

From the jobs, not a rule conflict but worth a variant: Verkada doors with a panic device are often **passive egress with no REX** (GC letters say "no REX"), while every A-family typical draws one.
