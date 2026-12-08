# NAPCO Gemini C-Series (wired intrusion alarm)

Plot's Types I43 to I52 (src/document/typical-gen/presets/napco-alarm-parts.ts, napco-alarm.ts, napco-alarm-points.ts).
Pick them for a whole job with `plot job alarm <job> napco`. Each fact names its source. Added for KAL-612 fixes 161:
the engineers drew a NAPCO Gemini C-Series panel on every intrusion job in blind test sets 9 and 10 (set 9 job 03
E401 p12; set 10 job 03 E505; set 10 job 04 E401).

## Sources

- GEMC-255 data sheet WI1886. "WI1886" below.
  https://parcelsfolder.portlandmaine.gov/Files/063/063%20%20H004/Building/2016-02803-%20Fire%20Alarm%20System/2.%20Documents/GEMC-255_WI1886.03_DATA.pdf
- Gemini C-Series commercial specification A593B. https://napcosecurity.com/media/pdfs/A593B_GEMCCommercialSpec.pdf
- GEMC-BSLC installation instructions WI1648, GEMC-BSLC-1PT instructions WI1718 (NAPCO tech library, tags gemc_bslc and
  gemc_bslc_1pt). https://tech.napcosecurity.com/techlibrary/tagresults/tag/gemc_bslc_1pt
- GEMC-BK1 spec sheet. https://firealarm.com/wp-content/uploads/2023/01/GEMC-BK1_specsheet.pdf
- Gemini C-Series installation instructions, volume 3 (RM3008, EZM8, burg bus wire runs).
  https://manualshive.com/en/manual/napco/gemini-c-series/3288042
- NAPCO tech FAQ 850 (no arming PGM on the GEMC; use a GEMC-RM3008). https://tech.napcosecurity.com/faq/details/id/850
- GEMC-NAC extender installation instructions (maximum available standby current chart, enclosure battery room). https://s3.amazonaws.com/sdepot.com/lit/NAP001/GEMCNAC7S_IM.pdf
- NAPCO tech FAQ 460 (Gemini C-Series wire runs: keypad bus, fire SLC, burglary SLC). https://tech.napcosecurity.com/index.php/faq/details/id/460

## GEMC-BURG256KT panel kit (Type I43)

| Fact | Value | Source |
|---|---|---|
| Zones | 255 in all; 7 burglary areas; 15 keypads | WI1886 |
| Dialer | built-in dual-line communicator, two RJ-45 TELCO jacks (to the RJ31X) | WI1886 |
| Network | GEMC-NL-MOD on the panel's RJ-25 serial jack | WI1886 |
| Aux power | 12 V aux 750 mA and remote bus 750 mA, 1.4 A combined standby | WI1886 |
| Supply | GEMC-PS24V4A, 24 V 4 A, on 120 VAC, a dedicated 15 A branch circuit | WI1886, A593B |
| Enclosure | GEMC-HSKIT1416, 14.25 x 16 x 6 in | WI1886 |
| Batteries | 12 V 7, 7.5 or 8 Ah sealed lead acid or gel in pairs, no NAPCO part (Plot buys the Altronix BT126); two 12 V 7 Ah carry 254 mA of 24 V standby for 24 hours, four 505 mA (10% de-rating); the kit enclosure holds two pairs | GEMC-PS24V4A-R data sheet; GEMC-NAC installation instructions (standby chart); A593B |
| Burg bus | isolated 4-wire bus for keypads, up to 31 GEMC-EZM8 and 11 GEMC-RM3008 | A593B |
| Burg bus wire | 750 ft of 22 AWG, 1,000 ft of 18 AWG | vol. 3 |
| Added supply | GEMC-12V2APS-R, 16.5 V 50 VA transformer supplied, two 12 V 7 Ah batteries, 1.75 A (owner's call, see rule-evidence-audit.md) | A593B |

## Cellular communicator (Type I57)

| Fact | Value | Source |
|---|---|---|
| StarLink | works with GEMC panels; captures the panel's dialer; 4 wires: 12 V and ground from the panel, panel tip and ring; 11-15 VDC, 71 mA, 200 mA peak; 5-3/8 x 7-7/8 x 1-7/8 in | StarLink intrusion LTE data sheet A737 |
| Model | SLE-LTEV-CB, Verizon LTE, mercantile (commercial burglary), metal enclosure; SLE-LTEA for AT&T | A737 |

Ravenwood (set 10 job 03) E505 draws a cellular communicator, note 9; Ptarmigan and Begich keep the dialer on the phone
line, so I43 stays the default panel and I57 is picked when the set shows one.
https://napcosecurity.com/media/pdfs/A737-StarLink-Instrusion-LTE-LR.pdf

## BSLC loop and single-point modules (Types I46 to I51)

| Fact | Value | Source |
|---|---|---|
| GEMC-BSLC | one class B SLC OUT loop, 126 points a module, two modules a panel | WI1648, A593B |
| Loop wire | a run from the panel: 22 AWG 750 ft with up to 42 devices on the loop, 500 ft with 84, 250 ft with 126; 18 AWG 2,000, 1,250 and 625 ft; 16 or 14 AWG 3,000, 2,000 and 1,000 ft; class A counts the wire back to the panel too | WI1648; tech FAQ 460 |
| GEMC-BSLC-1PT terminals | 1 zone input, 2 ground, 3 and 4 the SLC loop (not polarized) | WI1718 |
| End-of-line resistor | 2.2 kΩ on the module's zone | WI1718 Fig. 4, BK1 spec sheet |
| Draw | 2 mA from the loop (the BSLC module's supply, not the 12 V aux) | WI1718 |
| Zone lead | under 300 Ω; each module has its own factory ID | WI1718 |

The real designs put each non-addressable device on its own single-point zone module on the BSLC bus (set 10 job 04
E401 notes 4 and 5; set 10 job 03 E505 note 7). The motion and glass break detectors take 12 V from the panel's aux too. The modules share the BSLC pair, module to module (set 10 job 04 E401 A1, "TO ADDITIONAL DEVICES"; set 9 job 03 E401 p12), so Plot chains them nearest first, a new run from the panel where a module is nearer the closet than the last one (KAL-612 fixes 167).

## Keypads, expanders, fire input

| Part | Fact | Source |
|---|---|---|
| GEMC-BK1 keypad (I45) | 110 mA (120 mA with its 4-zone EZM), 5-7/8 x 4-3/8 x 1 in, 22 AWG 1,000 ft divided by the keypads | BK1 spec sheet |
| GEMC-EZM8 expander (I44) | 8 zones, 60 mA, on the burg bus | vol. 3 |
| GEMC-F8ZCPIM, GEMC-FK1 (I52) | fire alarm input module and fire keypad, shown on every NAPCO design read | set 10 job 04 E401 note 1 |
| GEMC-RM3008 relay module (I54) | 8 relays, 22 mA + 12 mA a relay, contacts 2 A at 30 V; armed and alarm to the building controls | vol. 3, FAQ 850; set 10 job 04 E401 note 6 |
