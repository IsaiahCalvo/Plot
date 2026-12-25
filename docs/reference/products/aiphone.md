# Aiphone IX Series: door stations, master station and relay adapter

I researched these on 2026-11-14 for Covenant House (ClickUp hub job 70). That job has two IX door stations at rim-strike doors and an IX master station at the front desk, and no access control panel. A station's contact output switches a lock power supply's trigger input, and the supply powers the strike. I only read Aiphone's own published sheets, and I copied nothing else.

## IX-DV video door station (surface mount)

**Sources.**
- *IX-DV Technical Spec*: <https://www.aiphone.com/wp-content/uploads/IX-DV-Technical-Spec.pdf>
- *IX-DV Data Sheet*: <https://www.aiphone.com/wp-content/uploads/IX-DV-Data-Sheet.pdf>

| Fact | Value | Source |
|---|---|---|
| Power | PoE, IEEE 802.3af Class 0 (5.28 W), or 24 VDC from the PS-2420UL adapter | Data sheet; Tech spec |
| PoE current | 55 mA standby, 155 mA max | Tech spec |
| Contact outputs | Two Form C dry contacts, printed COM1 NO1 NC1 and COM2 NO2 NC2. Each is rated 24 VAC/VDC, 1 A, resistive (minimum 100 mV, 0.1 mA). Each can be programmed to switch on door release or on station status. | Tech spec; Data sheet |
| Contact inputs | Six programmable dry inputs, S1 to S6, used for call, answer, relay reset or API. Closed is 700 Ω or less; open is 3 kΩ or more. SE and S6E are printed but their use is **not published**. | Tech spec |
| Audio out | + and −, 300 mV rms into 600 Ω (a paging amplifier feed) | Tech spec |
| LAN | PoE/PD port, and a PoE/PSE pass-through port (that one needs 802.3at upstream) | Tech spec; Data sheet |
| Size | 8-1/16 in. H × 4-1/2 in. W × 2-1/16 in. D | Data sheet |
| Mounting | Surface mount. Aiphone's 30° angle box is the SBX-1XDV30 (Covenant House's calculator). | Data sheet; calculator |
| Rating | IP54, IK08, −40 to 140 °F | Data sheet |

## IX-DA video door station (surface mount, vandal resistant)

Researched 2026-11-26 for library B12 (blind test set 6, 550 Madison doors SC1-10B and C-13A, Schneider door type E1 with an IX-DA substation and an IX-MV master).

**Sources.**
- *IX-DA, IX-BA Spec Sheet* (code 0416): <https://www.aiphone.com/wp-content/uploads/IX-BA-IX-DA-Spec.pdf>
- *IX-DA Technical Specifications*: <https://www.aiphone.com/kb/ix-da-technical-specifications>

| Fact | Value | Source |
|---|---|---|
| Power | PoE, IEEE 802.3af. Class and watts are **not published**; Plot draws Class 0 (12.95 W), the most an 802.3af port gives. | Spec sheet; tech page |
| Contact output | One door release dry contact, printed N/O, COM, N/C. 24 V AC/DC, 500 mA (spec sheet); the tech page says form C, 1 A. Plot's notes give the lower 0.5 A. | Spec sheet; tech page |
| Contact input | One, for call-in. Rating and terminal names **not published**. | Spec sheet |
| Audio out | 600 Ω, 300 mV rms | Tech page |
| Wire | CAT5e or CAT6, 330 ft | Spec sheet |
| Size | 5-1/16 in. H × 3-13/16 in. W × 1-5/8 in. D (the tech page prints 5-1/8 in. H) | Spec sheet |
| Mounting | Surface mount. Mounting height **not published**; Plot keeps the top at 48 in. as EDC's other door stations. | Spec sheet |
| Rating | IP55, −40 to 140 °F. IK rating **not published**. | Spec sheet; tech page |

## IX-SS-2G audio door station (flush, 2-gang)

**Source.** *IX-SS-2G Data Sheet*: <https://www.aiphone.com/wp-content/uploads/IX-SS-2G-Data-Sheet.pdf>

| Fact | Value |
|---|---|
| Power | PoE, IEEE 802.3af Class 0, 3.36 W. No DC input is listed. |
| Contact output | One. Its form, rating and terminal names are **not published** on the data sheet. |
| Trigger input | One |
| Size | 4-3/4 in. H × 4-3/4 in. W. Depth is **not published**. |
| Mounting | Flush in a 2-gang box, weather resistant |
| Rating | IP65, IK10, −40 to 140 °F |

## RY-IP44 relay adapter (secure side)

**Source.** *RY-IP44 Spec*: <https://www.aiphone.com/wp-content/uploads/RY-IP44-Spec.pdf>

| Fact | Value |
|---|---|
| Power | 9 to 30 VDC from a dedicated supply (Aiphone suggests the PS-1225UL) |
| Outputs | 4 programmable relays. Their form, rating and terminal names are **not published** on the spec page. |
| Inputs | 4 programmable contact inputs and 2 grounds |
| Size | 4-1/8 in. W × 3-5/16 in. H × 1-1/4 in. D, on a DIN rail (W-DIN11) |
| Works with | IX Series, IS-IPMV / IS-IPDV(F), IPW-1A |

The IX-DV's own relay is on the unsecured side. With an RY-IP44 in the closet, the release moves to the secure side. Covenant House's bid has no RY-IP44, so library A23 and A24 keep the station's relay and note the RY-IP44 as the safer choice (`circuitExceptions`).

## IX-MV7 master station

The desk station staff answer from and release the door with. It has no wiring at the door, so the BOM buys it as a row, as Covenant House's calculator does.

## IXG multi-tenant series (OneKey Highland, hub job 133)

| Model | What | Power | Size (W x H x D in) | Source |
|---|---|---|---|---|
| IXG-DM7-HIDA | Video entrance station, 7 in screen, HID reader (iCLASS, SEOS, Prox, Bluetooth) | PoE 802.3af Class 0, 5.3 W standby, 11.6 W max | 7-3/16 x 13-11/16 x 2 | IXG-DM7-HID Technical Specifications (aiphone.com) |
| IXG-DM7 relays | Output 1 NO1 COM1 NC1, Form C, 24 VAC/VDC 3 A; output 2 NO2 COM2 NC2, 0.5 A; inputs 1 to 4 dry contact; reader D0/D1 to an access control unit | | | IXG Series Installation Manual p. 24 |
| SBX-IXGDM7 | Surface mount box for the IXG-DM7 | | not published here | SBX-IXGDM7 Installation Guide |
| IXG-2C7 | Tenant station, 7 in touchscreen | PoE 802.3af Class 0, 1.9 W standby, 5.9 W max | 8-15/16 x 5-13/16 x 1 | IXG-2C7 Technical Specifications |
| IXG-FMK-2C7 | Flush mount kit for the IXG-2C7 | | not published here | |
| IXGW-TGW | Mobile app and cellular (LTE) gateway, DIN rail, 1 LAN port, nano SIM | PoE 802.3af Class 0, 2.8 W standby, 5.8 W max | 8-1/4 x 4-1/4 x 2-3/8 | IXGW-TGW Spec Sheet |
