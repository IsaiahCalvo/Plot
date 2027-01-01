# EDC project types (from ClickUp)

What Eastern DataComm designs and installs, read from EDC's ClickUp on 2026-10-02 so Plot can pick its typicals, stencils and cable types. The gap list against Plot is in `edc-project-gaps.md`.

Privacy: system facts only. No customer names, addresses, people or prices. Jobs are described by kind and size.

## Where the data is

ClickUp has one space, **Sales Engineering**, with two lists:

| List | What it holds |
|---|---|
| Intake Form | One task per design request, made by a form (ClickBot). Most jobs live here |
| List | Older requests, internal work (calculator updates, checklists, one-pagers) and some multi-part jobs |

There are about **370 parent tasks** (May 2025 to October 2026) plus subtasks for job steps (survey, calculator, drawing, quote). Every request carries a **"Solution Type for Site Visit"** label field with eight values. Status runs: received forms, onsite survey stage, project assigned, design in progress, design complete, missing / awaiting detail, on hold. A second label field records what EDC already installed at the site.

## How often each system appears

Counted from the "Solution Type" label on parent tasks. A job can carry several labels. Rows marked "titles" are counted from task names inside the "Other" label and are approximate.

| System | Jobs | Share of ~370 | Notes |
|---|---|---|---|
| Video surveillance | 163 | 44 % | Almost always Verkada. i-PRO when price-led or named in an RFP, then Hanwha, Eagle Eye, Hikvision (named in a spec) |
| Access control | 120 | 32 % | Verkada controllers and readers; wireless locks on interior doors |
| Paging / PA | 52 | 14 % | Bogen Nyquist IP, replacing old Bogen Multicom and analog systems |
| LENS (lockdown) | 29 | 8 % | EDC's own; nearly always with paging at a school |
| Phones | 17 | 5 % | Mitel, some Avaya IP Office, Zoom |
| Intrusion alarms | 17 | 5 % | Verkada alarms (BP52/BP42); Honeywell ProSeries as the low-cost option |
| Cellular repeaters | 13 | 4 % | WilsonPro 1300 / 1330 |
| Intercom / visitor (titles) | ~11 | 3 % | Verkada TD53/TD63 at main entrances; ButterflyMX, Aiphone in multi-family |
| Fiber and cabling (titles) | ~10 | 3 % | Fiber between buildings, cable runs, aerial on trays |
| Wireless locks (titles) | ~8 | 2 % | Schlage LE/NDE (LEBMS series), Allegion AD-400 with PIM400 |
| Wi-Fi and network (titles) | ~5 | 1 % | APs, PoE switches, firewalls; UniFi, Aruba |
| Environmental / vape sensors (titles) | ~4 | 1 % | Verkada SV23 (SV25 only where audio is wanted); HALO as the alternate |
| Clocks and bells (titles) | ~4 | 1 % | Sapling bell controller, Bogen speaker-clocks |
| Other (titles) | few | | ATS LED sign boards, bus cameras with gateways, point-to-point wireless bridges, a stadium sound system |

Access control is under-counted by the label: most "access control" jobs also add a video intercom at the main entrance, and most school camera jobs later add doors.

## Who the customers are

- **K-12 public school districts**: about half of all jobs. Full-district camera or door programs, LENS plus paging, cellular repeaters, vape sensors.
- **Private and parochial schools, child care**: cameras, doors, paging.
- **Municipal**: township halls, police, DPW yards, parks, marinas, water towers, libraries, fire and rescue. Cameras first, often outdoor on poles with wireless backhaul.
- **Utilities and authorities**: water and wastewater plants, sewerage authorities. Multi-site, perimeter cameras, gates, alarms.
- **Commercial and industrial**: offices, manufacturing plants, warehouses, retail, gas stations. Cameras, doors, alarms.
- **Multi-family housing**: housing authorities and new apartment buildings. Cameras, entry intercom with tenant stations, fobs, APs.
- **Houses of worship and community centers**: cameras, doors, paging.

Geography: mostly New Jersey, with New York, Connecticut, Pennsylvania and a growing North Carolina school book.

## Sample jobs (generic)

| Kind | Size and parts |
|---|---|
| K-12 middle school, new construction | 79 doors in phase 1: 26 wired Verkada AD34 + 53 Allegion AD-400 wireless locks on 18 PIM400-485, 37 more doors later. Headend per IDF: AC62 (16 doors), AC42 (4 doors), AC12 as the PIM RS-485 host, AL600 lock power. Intercoms, visitor tablets. GC hangs hardware, EDC routes cable through frames |
| K-12 school, one-door add-on | Verkada AC12 in the MDF, AD34 reader, GRI 4460A door contact, Von Duprin QEL concealed-rod exit device, EPT-10 power transfer. ~300 ft composite ("banana") cable. No REX: mechanical free egress |
| K-12 elementary, PA replacement | Nyquist C4000 (one-way zoned PA, ~9 zones) or E7000 (two-way classroom intercom over existing station wiring, 80–96 stations, 24-port analog station bridges). Reuse existing speaker wire |
| Large high school, PA + LENS | ~480 speakers: 211 IP speaker-clocks (NQ-S1810WBC), 184 2x2 drop-ins, 31 wall baffles, 43 horns, 11 "armadillo" speakers; Nyquist controller, 6 amplifiers, I/O, preamp. New Cat6 to every IP speaker |
| K-12 school, LENS IP | Per school: headend, expansion, 13 strobes, 3 PoE lockdown buttons, ATS LED sign, Algo 8180, Nyquist I/O, VoIP lockdown extension, auto-call to 911 and dispatch |
| Six K-12 schools, vape sensors | One Verkada SV23 per marked restroom; one PoE+ port can feed two sensors through a PoE splitter (TPE-P521ES, ~4 W each). HALO priced as a separate option |
| K-12 elementary, cellular add-on | WilsonPro 1330 in a new IDF, 3 donor antennas on the roof, 4 indoor domes, 3 taps, ~500 ft coax (200 ft donor + 300 ft indoor). Survey heat maps per carrier |
| Manufacturing plant | 49 cameras (CM42, CD43-E, CY53-E 2-lens, CH53-E 4-lens), 12 doors (AC62, 11 AD34, TD53 intercom, iPad answer station), alarm (BP52 + 3 BE32, 28 contacts, 5 BR11, 5 BZ32, 2 BK22). 3 × 48-port PoE switches; 1,700 ft EMT |
| Retail store | 8 cameras (7 CM42 + 1 CD53), alarm: BP52, BK22, 5 recessed BR13 contacts on 3 doors. EDC furnishes 24-port PoE switch, patch panel, UPS in a GC wall rack |
| 32-zone alarm, three options | Honeywell ProSeries (PROA7PLUS, LTE, 32 wireless PIRs, 12 repeaters); Verkada Basic (BP42, 6 BE32, BK22, 32 QM11-R motions); Verkada Command Connector with camera-triggered alarms |
| Community center pool and pavilion | 10 outdoor cameras, pole PoE switches, point-to-multipoint wireless back to a closet, 6U cabinet, 2 outdoor UniFi APs, 5G uplink |
| Multi-family, 6 storeys | 36 turrets + 2 PTZ + elevator camera, NVR, 24- and 48-port PoE switches; 8 readers, 5 strikes, 3 maglocks, LPR, 2 entry stations + tenant stations, 100 fobs; 8 APs; fire-alarm and elevator phone lines |
| Commercial office entry | One ButterflyMX video intercom replacing an audio panel and keypad; dry contact into the existing door controller; 16/2 power + network |
| Football field sound | 6 outdoor speakers (JBL AWC), 4-channel amp, mixer, DSP, rack; new 16/2 speaker cable |
| Industrial campus fiber | Two 6-strand ("3 pair") fiber runs between buildings, aerial on existing trays |

## Typical sizes

- **Doors**: 1–2 door add-ons are common; full jobs run 12–16 doors per building; district programs reach 80–120 doors per school.
- **Cameras**: 8–15 for retail, libraries and parks; 30–50 for a plant or apartment building; full-district swaps in the hundreds.
- **Paging**: 50–100 stations per elementary school, several hundred speakers at a large high school.
- **LENS**: about a dozen strobes and three buttons per school.

Continued in `edc-project-types-2.md` (hardware, wiring, deliverables).
