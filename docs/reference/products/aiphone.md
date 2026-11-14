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
