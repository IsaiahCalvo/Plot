# Cisco Meraki

EDC lists Cisco / Cisco Meraki as a partner. On a shop drawing Meraki shows up as wireless access points (MR / CW), switches in the IDF (MS), and sometimes MV cameras. All are cloud managed and PoE powered. None has low-voltage terminals: one Cat6 drop each.

Researched 2026-09-30. One current AP and one camera; switches are rack gear and not placed on floor plans.

## Products

| Model | What it is | Size | Mounting | Power | Ports |
|---|---|---|---|---|---|
| CW9172I | Indoor Wi-Fi 7 AP, 2.4/5/6 GHz | 7.8 × 7.8 × 2.1 in (20 × 20 × 5.3 cm), 1.9 lb (search excerpt of Meraki docs; the guide page itself omits it) | Low profile bracket AIR-AP-BRACKET-1 and T-rail clip AIR-AP-T-RAIL-R in the box. Drop ceiling T-rail 9/16, 15/16 or 1-1/2 in. Solid ceiling, drywall wall, or electrical junction box. Universal bracket AIR-AP-BRACKET-2 and flush clip AIR-AP-T-RAIL-F sold apart | **802.3at (PoE+) required for full operation, 25.5 W.** On 802.3af it runs 2.4 GHz 1×1 only. 802.3bt Class 5 also fine. Or 54 VDC adapter MA-PWR-50WAC | 1 × 100/1000/2.5G RJ45, USB 2.0, console |
| MV63 | Outdoor fixed camera (Meraki MV) | Not in the install guide | Small base plate (3 anchors) or large base plate (4 anchors), optional decorative cover. M4 stainless self-tapping screws, 25 mm min | **802.3at PoE+ minimum** | RJ45 |

Back box: the CW9172I guide says "electrical junction box" without naming the size. Not published which box.

Mounting height: **not published**. The AP guide only asks for clear line of sight to the coverage area, and max 100 m (300 ft) of cable to the switch.

Cable: Cat6 to a PoE+ port. For the 2.5G uplink, Cat6 or better (common practice; Meraki says only "300 ft max").

Sources: [CW9172I installation guide](https://documentation.meraki.com/Wireless/Install_and_Get_Started/Installation_Guides/CW9172I_Installation_Guide), [CW9172 deployment guide](https://www.cisco.com/c/en/us/td/docs/wireless/access_point/technical-reference/cw9172-dg.pdf), [MV63 installation guide](https://documentation.meraki.com/MV/Installation_Guides/MV63_Installation_Guide).
