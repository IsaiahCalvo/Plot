# DSC PowerSeries Neo (wired intrusion alarm)

Plot's Types I18 to I23 (src/document/typical-gen/presets/dsc-alarm-parts.ts, dsc-alarm.ts). Pick them for a whole
job with `plot job alarm <job> dsc`. Each fact below names its source and page.

## Sources

- DSC HS2016/32/64/128 Installation Guide v1.13 (29010298R003). "Install guide" below.
- DSC HSM2108 8-Zone Expander Installation Manual. "HSM2108 manual" below.
- DSC HS2LCD Installation Guide v1.3 (29010298R001).
- Bosch ISC-PDL1-W18G Professional Series TriTech data sheet, p3.
- DSC SD-15W (SD-15WULF) siren listing at alarmgrid.com.
- DSC Power Supply/Four High-Current Output Modules installation instructions v1.1 (HSM2300, HSM2204); HSM2204 page at dsc.com.

## HS2128 panel (Type I18)

- Terminals: AC AC (16.5 VAC), BAT+ BAT−, BELL+ BELL−, Corbus RED BLK YEL GRN, AUX+ AUX−, PGM1 to PGM4, Z1 to Z8 with
  COM screws. Install guide p2.
- 8 zones on the board, up to 128 with HSM2108 expanders; up to 15 HSM2108 modules. Install guide p6.
- Up to 16 keypads on Corbus. Install guide p9.
- AUX 700 mA and Bell 700 mA, 10.4 to 12.5 VDC. Install guide p3 to p5.
- PGM1, PGM3 and PGM4 50 mA; PGM2 300 mA. Install guide p4.
- Corbus: RED and BLK carry 12 VDC, YEL and GRN carry data. A module sits at most 1,000 ft of wire from the panel.
  Install guide p2 to p3.
- Unused Bell output: a 1 kΩ resistor across BELL+ and BELL−. Install guide.
- Transformer: 16.5 VAC, 40 VA, PTD1640U. Install guide p4, p10.
- Battery: 12 V sealed lead-acid or gel. Install guide p4, p11. Plot draws a 7 Ah battery.
- Cabinet: PC5003C, 248 x 298 x 76 mm (HSM2108 manual's enclosure list).

## HSM2108 zone expander (Type I19)

- Corbus RED BLK YEL GRN in; Z1 to Z8 with COM screws; TAM; VAUX.
- Draws 30 mA from Corbus. VAUX gives 100 mA for detectors; their negative goes to BLK or any COM.
- End-of-line resistor: 5.6 kΩ, single or double.
- Plot puts each HSM2108 in its own PC5003C cabinet.

## HS2LCD keypad (Type I20)

- Terminals R B Y G (Corbus) and P/Z (a PGM output or a zone input). HS2LCD guide v1.3.
- Draws 55 to 105 mA. 168 x 122 x 20 mm.
- The guide gives no mount height. Plot uses 54 in to the center, as its other keypads.

## Bosch ISC-PDL1-W18G motion (Type I21)

- 5.25 x 2.75 x 2.25 in; 9 to 15 VDC; 13 mA standby, under 25 mA. Data sheet p3.
- Alarm output: solid-state NC relay, 125 mA at 25 VDC. NC tamper. Data sheet p3.
- Plot wires − and + to the expander's VAUX COM and VAUX, and the alarm pair to one zone with a 5.6 kΩ EOL in
  series. The tamper is not wired (see the owner's calls in docs/research/rule-evidence-audit.md).

## DSC SD-15W siren (Type I22)

- 15 W dual tone, 12 VDC, up to 404 mA, 90 dB at 3 m, 4.3 x 4.3 x 2.2 in. Red lead warble, black lead power.
  alarmgrid.com SD-15WULF listing.
- Plot puts sirens on the panel's Bell output while they fit in 700 mA, then on the outputs of the panel's HSM2204 modules
  (Type I24). With no module room left it adds a note (not a fault) that says how many HSM2204 modules to add.

## HSM2204 output module (Type I24)

- DSC "Installation Instructions, Power Supply/Four High-Current Output Modules" v1.1 (HSM2300 and HSM2204), and the HSM2204
  product page on dsc.com.
- Rides Corbus (RED BLK YEL GRN); draws 40 mA. Its own 16.5 VAC 40 VA transformer (PTD1640U) and a 12 VDC 4, 7 or 14 Ah battery.
- AUX+ 10.8 to 12.5 VDC, "not to exceed 1000 mA". Product page: "rated at 500mA @ 12vDC per PGM", up to 1 A in all.
- Each output switches its load's negative to O1 to O4; the positive goes on AUX+. O1 is "supervised in the same manner as the
  Bell Output": a 1000 Ω EOLR-1 when it drives a siren or has no load. Not for fire alarm signals.
- Cabinets it fits: PC500C, CMC-1, PC4050CAR, PC4050CR, Power UC1, PC5003C. Plot draws the PC5003C.
- With 404 mA sirens: one siren an output, two a module (808 mA of 1,000 mA). Plot draws O1 and O2.
- The HSM2300 is the same board with no outputs (1 A more AUX only); Plot does not draw it.

## Door contact (Type I23)

- GRI 4460A, as Verkada's I6, on one zone with a 5.6 kΩ EOL in series (L3).

## Not published

- PTD1640U size: Plot draws 2.5 x 3.5 x 2.5 in.
- Battery size: Plot draws a common 12 V 7 Ah case, 6 x 2.6 x 3.7 in.
