# Bosch B Series / G Series (wired intrusion alarm)

Plot's Types I26 to I31 (src/document/typical-gen/presets/bosch-alarm-parts.ts, bosch-alarm.ts), with the Potter panic
button and GRI tamper switch in alarm-field-parts.ts. Pick them for a whole job with `plot job alarm <job> bosch`.
Each fact names its source. Added for KAL-612 fixes 128 (blind test set 8 job 02: the spec extends an existing B9512G
with B208 expanders).

## Sources

- B9512G/B8512G Quick Installation Guide, Bosch 18617903499. "QIG" below.
  https://cdn.commerce.boschsecurity.com/public/documents/B9512G_B8512G_Quick_Installation_Guide_enUS_18617903499.pdf
- B9512G data sheet, Bosch 18617768075.
  https://cdn.commerce.boschsecurity.com/public/documents/B9512G_Data_sheet_enUS_18617768075.pdf
- B9512G/B8512G Installation Manual, Bosch 18617908491.
- B208 data sheet (18014401046469643) and B208 Installation Manual (9007203929316619).
- B942 Installation Manual, Bosch 14786405387.
- Potter HUSD-15BL/BM data sheet 8880126 Rev B. https://www.pottersignal.com/product/datasheet/8880126_HUSD15BLBM.pdf
- GRI TS-20 series product manual (ADI GI-TS20). https://cdn.adiglobaldistribution.us/adina/Upload_GI-TS20_ProductManual.pdf

## B9512G control panel (Type I26)

| Fact | Value | Source |
|---|---|---|
| Points | 599 in all, 8 on the board | data sheet |
| Keypads | up to 32 | data sheet |
| Buses | two SDI2 buses | data sheet |
| Board terminals | 16.5 VAC (Class 2 transformer), BATTERY + and −, +AUX POWER and COMMON, OUTPUT A (1) and B (2), ON-BOARD POINTS 1 to 8 with COM, SDI2 PWR+/R, A/Y, B/G, COM/B | QIG panel label |
| AUX power | 12 VDC, 1.4 A | QIG |
| Outputs A and B | up to 1 A each at 12 VDC | QIG step 6 |
| End-of-line resistor | 1 kΩ, P/N 15093130-004 | QIG on-board points diagram |
| Transformer | D1640, 16.5 VAC 40 VA plug-in | data sheet, QIG |
| Battery | D126, 12 V 7 Ah (D1218 18 Ah also listed) | data sheet, QIG |
| Enclosure | B8103, 16 x 16 x 3.5 in (D8103, D8108A, D8109 also listed) | data sheet, QIG |
| Board | 10.625 x 7.75 x 1.875 in | data sheet |
| B208 limit | 59 on a B9512G (addresses 01 to 59), 9 on a B8512G | B208 manual |

D1640 size: **not published**; Plot draws 2.5 x 3.5 x 2.5 in. D126 size: Plot draws 6 x 2.6 x 3.7 in, a common 7 Ah size.

## B208 octo-input module (Type I27)

| Fact | Value | Source |
|---|---|---|
| Terminals | SDI2 PWR, A, B, COM; 8 inputs, each "Point" and "COM" | data sheet, manual |
| End-of-line | 1 kΩ single EOL by default (2 kΩ, none or dual 1 kΩ settable) | manual |
| Draw | 35 mA | data sheet |
| Size | 2.5 x 3.8 x 0.6 in | data sheet |
| SDI2 wire | up to 1,000 ft of unshielded 22 or 18 AWG | manual |
| Point numbers | address x 10 + 1 to 8 (address 01 is points 11 to 18) | manual |

## B942 touch screen keypad (Type I28)

| Fact | Value | Source |
|---|---|---|
| Terminals | R, Y, G, B on SDI2 | manual |
| Draw | 200 mA standby, 300 mA alarm | manual |
| Size | 6.2 x 4.7 x 0.6 in | manual |
| SDI2 wire | up to 520 ft of 18 AWG | manual |

## Field parts on a Bosch point (Types I29 to I31)

- Motion (I29): the Bosch ISC-PDL1-W18G TriTech already in dsc.md, powered from the panel's +AUX POWER and COMMON,
  its alarm pair to a point with the 1 kΩ resistor at the sensor.
- Contact (I30): the GRI 4460A of verkada-alarms.md, with the 1 kΩ resistor at the contact.
- Panic button (I31, and the DSC I32): Potter HUSD-15BL. Form C (SPDT) "transfer contact for supervised loop": COMM
  black, N.O. green, N.C. red. Alarms only when both buttons are pressed at once. The BL latches until reset with the
  tool supplied (the BM resets itself). Cover tamper microswitch. Contacts 5 A at 30 VDC. Outline 2.7 x 2.1 x 1.1 in
  (the sheet gives the numbers but not their axes). Data sheet 8880126 Rev B.

## GRI TS-20 tamper switch (Type E5)

- Recessed adjustable plunger, 1/4 to 1/2 in travel, 3/8 in round. "Closed loop, N/O": closed while the shut door holds
  the plunger in. 12 in #22 AWG leads. Box tamper use with a bracket. 0.5 A, 200 VDC, 10 W. Outline 1.81 x 0.87 x
  1.43 in (axes not given). GRI TS-20 product manual.

## What Plot does not have

- No Bosch siren Typical: a siren keeps its Typical and lands on Output A (1 A at 12 VDC, QIG step 6).
- No Bosch stencil art: the parts are drawn from their published sizes.
