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

## Added for fixes 141 (Types I34 to I40, the B444 and the B520)

- Glass break (I34 Bosch, I35 DSC): Bosch DS1101i. 6 to 15 VDC, 23 mA at 12 VDC. Form C reed relay, 125 mA at 28 VDC.
  NC cover tamper on its own terminals. 25 ft coverage, on the ceiling or the wall opposite or beside the window.
  0.83 in high, 3.4 in round. Plot lands power on + and −, and the relay's C and NC on the point.
  https://cdn.commerce.boschsecurity.com/public/documents/DS1101i_Series_Data_sheet_deDE_2636471179.pdf
- Monitor point (I36, I37): a dry contact another trade owns (fire alarm alarm, trouble, flow or supervisory relay; a
  boiler, generator or freeze alarm). By others. Plot lands C and NO with the end-of-line resistor across them.
- Key switch (I39, I40): Securitron KP1. Momentary tubular key, SPDT 7 A, 12/24 VDC bi-color LED (40 mA), stainless
  plate on a single gang box. Plot leaves the LED off the point.
  https://cdn11.bigcommerce.com/s-iqhkw55zf5/content/product-attachments/Securitron_KP1_Keyswitch_Catalog.pdf
- Single-point module (I38): Bosch D9127U POPIT. 0.8 mA. Screw terminals for the data loop and the sensor loop, 33 kΩ
  at the far end of the sensor loop (under 100 Ω of wire). 3.2 x 1.5 x 0.9 in, fits a standard outlet box.
  https://cdn.commerce.boschsecurity.com/public/documents/D9127_POPIT_Modules_Data_sheet_enUS_2538276107.pdf
- POPEX module: Bosch B299 on SDI2 (R Y G B), 35 mA plus its POPITs, six on a B9512G, one on a B8512G. Address 0 is
  points 9 to 99, then 100 more points for each module (guide 2.1). Up to 100 POPITs. A B208 at address N holds points
  N x 10 + 1 to 8 (B9512G manual, p258), so POPIT numbers skip those. All data loops on one B299 combined: 1,800 ft at
  22 AWG, 2,890 ft at 20, 4,600 ft at 18, 7,320 ft at 16, 11,650 ft at 14 (guide 3.4). SDI2 to the B299: 200 ft at
  22 AWG, 500 ft at 18. Plot hangs a B299 in each closet POPIT loops run to, splits a closet's loops over more B299s past
  the limit, and buys the B299s. The POPITs ride the loop one after the other, nearest first (fixes 162), as the
  engineer's riser draws single point modules on one multi-drop bus (Ptarmigan E401 A1, "TO ADDITIONAL DEVICES").
  A new powered glass break (I55, DS1101i) or motion sensor (I56, ISC-PDL1-W18G) on its own D9127U (fixes 162), as
  Ptarmigan E201 notes 4 and 6 put every non-addressable device on a single point zone module: one 22/4 (D4) runs the
  loop, Green and White the data, Red and Black the panel's +AUX POWER to the detector (the POPIT powers nothing). A D4
  loop and an old device's 22/2 (G1) loop keep apart but share the closet's B299s.
  https://cdn.commerce.boschsecurity.com/public/documents/B299_InGuide_Installation_Manual_enUS_18582742155.pdf
- Cellular: Bosch B444 plug-in LTE communicator (Verizon), straight into the B9512G. 40 mA standby, 150 mA in alarm.
  Magnetic antenna on an 8.2 ft lead. I26 now carries it, and the panel's Ethernet port gets a CAT6 run (A1).
  https://cdn.commerce.boschsecurity.com/public/documents/B444_V2_Data_sheet_enUS_98682199691.pdf
  DSC: TL880LE LTE and Internet dual-path communicator on the HS2128's PC-Link, 150 mA, 5.875 x 4.5 in, HS2128 v1.1
  and up. I18 now carries it. https://cdn.shopify.com/s/files/1/1659/9809/files/TL880LE-TL880LT_ds_lt_en_lr.pdf
- Panel power: the B9512G's +AUX POWER and SDI2 give 12 VDC at 1.4 A in all (quick installation guide).
  https://cdn.commerce.boschsecurity.com/public/documents/B9512G_B8512G_Quick_Installation_Guide_enUS_18617903499.pdf
  A B520 adds 2.0 A of SDI2 and AUX power and draws 15 mA from SDI2. 18 VAC 50 VA TR1850 transformer, one or two 12 V
  batteries, up to 8 on a B9512G. https://cdn.commerce.boschsecurity.com/public/documents/B520_Datasheet_Data_sheet_enUS_18014403159726987.pdf
  DSC: the HS2128's AUX gives 700 mA, shared with Corbus and the PGMs (install guide p3). An HSM2300 adds 1 A (DSC
  power supply and output module instructions v1.1). Plot sums each keypad, module and detector's draw (B942 300 mA,
  B208 35 mA, motion 25 mA, glass break 23 mA) and buys enough supplies, each with its transformer and battery.

## Added for fixes 155 (Types I41 and I42, wire guards)

- Fire alarm input module (I41 Bosch, I42 DSC). Blind test set 9 job 03's engineer lands the fire alarm panel's alarm,
  trouble, waterflow and supervisory relays on one input module (answer E401 p12 note 2: "Provide fire alarm input module
  F8ZCPIM. Reconnect fire alarm control panel to new security control panel"). Plot's pick for that module is the
  maker's own 8-input module mounted beside the fire alarm panel: a B208 on SDI2 (B208 manual: 8 supervised points,
  addresses 01 to 59, points address x 10 + 1 to 8, SDI2 up to 1,000 ft of 18 or 22 AWG), or an HSM2108 on Corbus
  (HSM2108 manual). The four relays take its first four points, each with the end-of-line resistor at the relay; Plot
  lands no other point on it. One D3 bus run goes back to the panel.
- Wire guards (`device set <job> MS-1-01 --wireGuard yes`). The same engineer marks "MS WG" (ceiling motion with wire
  guard) and "GB WG" (glass break with wire guard) in the gym, kitchen and stage (E001 legend, E203, E204). STI's
  Damage Stopper STI-9621 is a wall mount wire cage, 7 x 5.75 x 4.5 in, over the ISC-PDL1-W18G (5.25 x 2.75 x 2.25 in).
  STI's Steel Web Stopper STI-9604 is a mini flush mount cage, 6-13/16 in inside and 2-7/8 in deep, over the DS1101i
  (3.4 in round, 0.83 in high). https://www.sti-global.com/en-us/series/pir-guards and the STI-9604 listing.

## What Plot does not have

- No Bosch siren Typical: a siren keeps its Typical and lands on Output A (1 A at 12 VDC, QIG step 6).
- No Bosch stencil art: the parts are drawn from their published sizes.

## B308 octo-output module (Type I53, added for KAL-612 fixes 161)

| Fact | Value | Source |
|---|---|---|
| Relays | 8 Form C, 1.0 A at 5 to 24 VDC | B308 data sheet |
| Bus | SDI2: PWR, A, B, COM; up to 59 on a B9512G | B308 data sheet |
| Draw | 22 mA, plus 16 mA a relay; 150 mA with all on | B308 data sheet |
| Size and mounting | 2.9 x 5.0 x 0.6 in, in the panel's enclosure or a D203 | B308 data sheet |
| Wire | SDI2 up to 400 ft of 22 AWG, 1,000 ft of 18 AWG | B308 data sheet |

Source: Bosch B308 data sheet. https://cdn.shopify.com/s/files/1/0253/7553/9281/files/B308-Datasheet.pdf
