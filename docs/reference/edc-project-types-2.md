# EDC project types, part 2: hardware, wiring, deliverables

Second half of `edc-project-types.md`. Same source (EDC ClickUp, read 2026-10-02) and the same privacy rule.

## Hardware named in jobs

| System | Makers and models seen |
|---|---|
| Cameras | Verkada CM42 (mini dome, most common indoor), CD43 / CD43-E, CD53, CD63-512E, CY53-E (2-lens), CH53-E (4-lens), CB53-E bullet, CR63 / LPR, CM42-S split (elevator), PTZ; Command Connector CC500 for third-party ONVIF cameras. i-PRO (WV-S2x/S3x/S8x), Hanwha, Eagle Eye, Hikvision turrets + NVR when named in a spec. Bus cameras with Verkada gateways |
| Access control | Verkada AC12 (1 door, also the RS-485 host for PIMs), AC42 / AC43 (4 doors), AC62 (16 doors), AD34 mullion reader, AD64, TD53 / TD63 intercom, iPad answer station, Security Relay, EV3 / Bluetooth credentials, 5- and 10-year door licences. Brivo and i-PRO access as alternates. Replaced incumbents: LenelS2, Keyscan |
| Door hardware | GRI 4460A recessed door contact (standard DPI), Von Duprin QEL / EL exit devices incl. concealed vertical rod, EPT-10 power transfer, electric strikes, maglocks (garage, stair), Allegion AD-400 wireless + PIM400-485, Schlage LE / NDE (LEBMS series). Altronix AL600ULACM lock power. ADA operator doors get wired reader + strike, never a wireless lock |
| Intercom | Verkada TD53 / TD63 (keypad), ButterflyMX 8 in, Aiphone (multi-family), owner-specified tenant stations |
| Intrusion | Verkada BP52 / BP42 panel, BE32 zone expander, BK22 keypad, BR11 / BR13 contacts, BZ32, QM11-R motion, QT11-W, WH52 wireless hub. Honeywell PROA7PLUS, PROLTE-V2, PROSIXPIRV, PROSIXRPTR. Panic buttons |
| Paging | Bogen Nyquist: system controller, NQ-E7030 analog station bridge, NQ-A4060 / A4120 amps, I/O controller, preamp, NQ-T1100, NQ-S1810WBC speaker-clock, CSD2X2 drop-in, MB8 wall baffle, SPT15A horn, A6TW. Algo 8180 / 8186 for LENS audio. Old Bogen Multicom 2000 replaced |
| LENS | EDC LENS IP / InformaCast Fusion, PoE lockdown buttons, strobes, ATS dynamic LED sign boards, Nyquist I/O, VoIP lockdown extension, access-control handoff |
| Environmental | Verkada SV23 (schools), SV25 (audio), SV21; HALO 3C as alternate; Trendnet TPE-P521ES PoE splitter |
| Cellular | WilsonPro 1300 / 1330 wall kit, outdoor directional donors (700 / 850 / 1700–1900), indoor domes with reflectors, taps / splitters, surge, 1/2 in coax (heliax), UPS. CellLinq survey scans |
| Network | UniFi switches and outdoor APs, Ubiquiti USW-PRO-48-POE, Aruba, hardened outdoor PoE switches on poles with batteries, point-to-point / multipoint wireless bridges, 5G hotspots, firewalls, 24/48-port PoE switches, patch panels, wall racks 6–18 U, UPS |
| Phones | Mitel (incl. migrations), Avaya IP Office, Zoom; fire-alarm and elevator phone lines |
| Clocks and bells | Sapling bell controller, Bogen IP speaker-clocks, Viking bell parts |
| AV | JBL outdoor speakers, Crown amp, Shure mixer, Symetrix DSP, Middle Atlantic rack |

## Wiring seen in jobs

| Run | Cable | Where it came from |
|---|---|---|
| Every IP device (camera, reader controller link, speaker, AP, sensor, intercom, keypad, panel) | Cat6, home run to the IDF PoE switch | Every job; "new Cat6 to every camera" |
| Door: reader + contact + lock + REX | One composite "banana" cable from controller to door (EDC stocks 500 ft rolls) | Verkada door add-ons, GC jobs ("frame stub is composite") |
| Verkada reader to controller | RS-485, 4 conductors | AD34 to AC12 / AC62 |
| Door contact (alarm) | 22/2 | Retail alarm job |
| Alarm expander / keypad bus | 18/4 shielded | Verkada Basic alarm calculator |
| Wireless alarm repeater | 4-conductor, one per repeater | Honeywell calculator |
| Exit device (QEL) | 24 VDC lock power; voltage drop flagged at ~300 ft, local power supply suggested | One-door add-on |
| Intercom power | 16/2 | ButterflyMX job |
| Speaker line | 16/2 (field sound); existing 70 V paging wire reused | Sound and PA jobs |
| Cellular | 1/2 in coax (heliax), donor and indoor legs measured separately | Wilson jobs |
| Building to building | 6-strand fiber, aerial on trays or underground | Fiber jobs |
| Conduit | EMT, estimated per system (cameras, alarm, doors) | Plant job |

Recurring scope lines: cable by others vs EDC (often the GC or electrician pulls and EDC terminates); "EDC routes through door frames"; 120 VAC by the electrician; door hardware by others or by a locksmith; reuse existing wiring where it tests good; ceiling type (open, drop, hard) changes the pull; outdoor poles need PoE with battery backup.

## Deliverables EDC produces

- **Visio design** (.vsdx) and a **design PDF**: floor plans with devices, headend per IDF, door IDs, coverage. Revisions lettered (Rev A, Rev B). Older jobs used System Surveyor.
- **Calculators** (Excel macros), one per system: Verkada video, access control (door types by hardware, distance band, new or reuse wiring), alarms, LENS quote tool, paging tools, Wilson Pro calculator. They produce the **bill of materials** and labor.
- **Scope of work**: customer SOW plus an install SOW, and an **in-scope / out-of-scope** page.
- **Door schedule** (Excel) and a **GC coordination report**: each door's ID, wired or wireless, IDF, controller and port, PIM.
- **Survey reports**: cellular heat maps per carrier; camera and door photo surveys.
- **Budgetary one-pagers** and option comparisons (good / better / best).
- **As-builts and cable numbers**: asked for and often missing ("as-built cable numbers for PIMs and hardwired doors" left open); no patching schedule or riser was named in the tasks read. These are where Plot adds what EDC does not have today.

## What this means for Plot

- The bread-and-butter sheet is a **school or municipal floor plan with Verkada cameras, Verkada doors and a main-entrance intercom**, with a headend per IDF.
- The second most common sheet is **paging plus LENS** at a school: speakers, speaker-clocks, horns, strobes, buttons, signs.
- Most devices are **one Cat6 home run**. Only doors, alarm contacts, analog paging and coax carry other cable.
- Doors split three ways: **wired Verkada door** (composite cable, AD34, DPI, strike or electrified exit device, often no REX), **wireless lock** (AD-400 / LE / NDE on a PIM or gateway), and **intercom door** (TD53 / TD63 with a relay to the strike).
