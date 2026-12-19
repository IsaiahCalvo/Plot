# Verkada: wired intrusion alarm

The Verkada BP52 panel runs a wired burglar alarm and is managed in Verkada Command. Plot draws it as family I (Types I1 to I6), puts it on the closet wall and the riser, and prints the Intrusion Zone Schedule in S. First job: Davion, a manufacturing plant (2026-11-02).

Researched 2026-11-02. Each fact gives its source and page. "Not published" means the datasheet, install guide and help center did not say it. No maker PDF or art is kept in the repo.

## Sources

- BP52 install guide V1.4: https://docs.verkada.com/docs/BP52-alarm-panel-install-guide.pdf
- BP52 datasheet: https://docs.verkada.com/docs/BP52-alarm-panel-datasheet.pdf
- BE32 install guide: https://docs.verkada.com/docs/BE32-alarm-expander-install-guide.pdf
- BE32 datasheet: https://docs.verkada.com/docs/BE32-alarm-expander-datasheet.pdf
- BK22 install guide: https://docs.verkada.com/docs/BK22-alarm-keypad-install-guide.pdf
- BK22 datasheet: https://docs.verkada.com/docs/BK22-alarm-keypad-datasheet.pdf
- BK22 help page: https://help.verkada.com/new-alarms/installation/set-up-a-bk22
- BR11 instructions: https://docs.verkada.com/docs/BR11-install-guide.pdf
- BZ32 install guide: https://docs.verkada.com/docs/BZ32-siren-strobe-install-guide.pdf
- BZ32 datasheet: https://docs.verkada.com/docs/BZ32-siren-strobe-datasheet.pdf
- GRI 4460 series sheet: https://alarmax.com/customer/docs/skudocs/miniature-aluminum-commercial-switch-set-4460-series.pdf

## BP52-HW-NA alarm panel (Type I1)

- 32 wired zones. Each zone has 4 screws: `Zn`, `COM`, `+`, `−` (12 VDC aux) (install guide p.15).
- Zone wire 16 to 24 AWG. Max line 100 Ω, not counting the EOL (p.15).
- Supervision: single EOL 1 kΩ to 4.7 kΩ, or double EOL 1 kΩ to 2.2 kΩ (p.15). NO or NC is set per zone in Command (p.15).
- 32 × 1 kΩ EOL resistors come in the box (p.3). Plot draws a 1 kΩ single EOL at the device, never at the panel.
- Zone aux power: 0.95 A max across zones 1 to 16, and 0.95 A across zones 17 to 32 (datasheet p.4).
- 4 RS-485 outputs, each `+`, `−`, `A`, `B`, 36 VDC (p.16).
  - Wire 16 to 20 AWG (p.16).
  - Guide p.16: "up to 2A per port but no more than 2A combined". Datasheet p.4: 1.5 A max each, 2.0 A total. Plot does not check this load yet.
- 2 relay outputs, R1 and R2, switch-selectable 12 V, 24 V or dry (p.18).
- Power: 100 to 240 VAC, 0.2 to 1.75 A, 175 W max input (p.6). Plot lists 1.46 A at 120 VAC on the wall's current table.
- Size 21.93 × 12.72 × 4.58 in, 16.2 lb (p.6).
- Mounting: leave 2 in clear on the left for the door and 8 in above for the antennas (p.9).
- Fire inputs: the datasheet lists 2 IDC and 2 SLC (p.1, p.3). The guide says SLC and IDC ports are disabled on some product numbers (p.5). Plot does not wire them.
- ACC-VBX-200WH battery slides into the panel and clicks home, with no wires (p.21). Size: not published.
- ACC-CEL-LTE-2 cellular mounts in the door and plugs into USB (p.20). Size: not published.

## BE32-HW alarm expander (Type I2)

- RS-485 IN and OUT, each `+ − A B`. 8 zones, `Zn COM + −`. A relay/NAC output and an earth ground (install guide p.4).
- Power 10 to 36 VDC, 45 W max (p.6). It takes its power from the panel's RS-485 port.
- Size 6.04 × 6.04 × 1.98 in (p.6).
- Up to 4 BE32s daisy-chain on one panel RS-485 port (datasheet p.1, p.3).
- Wire table: 18 AWG carries 38 W at 100 m on 36 V (p.9). Zone wire 16 to 22 AWG (p.13).

## BK22-HW touchscreen keypad (Type I3)

- RS-485 `+ − A B` (install guide p.8). The help page prints them `+, -, 1A, 1B`. Plot uses the guide's words.
- Wire 16 to 22 AWG. 11.8 W, 0.33 A at 36 V (p.9). Datasheet p.3: 13 W max.
- Size 7.2 × 5.3 × 1.1 in (datasheet p.3). Mounts landscape only (guide).
- Verkada recommends wiring at least one keypad straight to the panel (datasheet p.3, note 2).
- Mounting height: not published. Plot uses 44 in AFF, EDC's keypad height.

## BR11 wired motion sensor (Type I4)

- Terminal block: `Free` (EOL), `Remote LED Enable`, `TAMPER` ×2, `ALARM` ×2, `POWER (−)(+)` (instructions p.1).
- Power 8 to 16 VDC, 15 mA at 12 V. Size 94 × 50 × 42 mm. Mount at 2.3 m or 3 m (p.1 to p.2).
- Alarm relay: solid state, 30 V 50 mA. Tamper: Form A.
- Whether the alarm relay is NC at rest: the instructions do not say it plainly. Plot draws it as NC.
- It needs 4 conductors (power and zone). Plot uses D4 (22/4), not the 22/2 on the Davion BOM.

## BZ32 siren strobe (Type I5)

- Smart wired, option 2: RS-485 `+ − A B` (install guide p.12).
- Power 10 to 36 VDC, 2.1 A to 0.58 A, 12 W max (p.5).
- Size 7.7 in across × 1.9 in. At least 105 dB at 1 m (datasheet p.3).

## GRI 4460A door contact (Type I6)

- Surface mount, aluminum, closed loop. Body 1.5 × 5/8 in. Leads 18 to 19 in. Rated 0.5 A, 200 VDC, 10 W.
- Gap: 1 in on the sheet. Depth and the gap's measuring point: not published clearly.

## Fire alarm tie-in (EDC-FPI)

- The fire alarm panel's common alarm relay (by others) lands on a panel zone, `Z1` and `COM`. Plot draws a parallel 1 kΩ EOL across the relay at the FACP end (Type I1).

## How Plot numbers zones (Plot's rule, not Verkada's)

- Each panel numbers its own zones. Panel zones are 1 to 32, Z1 kept for the fire alarm tie-in (Type I1). Each of that panel's expanders then adds 8 zones, in tag order: its first BE32 is 33 to 40.
- Command's own zone numbering for expanders: not published.
- A Device's panel: the one its Panel field names (or the panel of the expander it names), else the panel of the nearest panel or expander on its Sheet, else the first panel on its floor.
- A contact or motion lands on the nearest free board of its panel on its Sheet, expander before panel. A typed Panel ("BE-1-02") wins.
- Expanders fill RS-485 1, then 3, then 2, then 4, four to a chain: 16 per BP52. Past that, Issue says so (Mountainside gap 2). Keypads and strobes alternate on RS-485 2 and 4 of their panel.
- Cable Schedule: a contact or motion runs to its board's zone ("BE-1-03 Z4"); an expander to the expander before it on its chain ("BE-1-02 RS-485 OUT"), the first to the panel's port; a keypad or strobe to the panel's port. A run to a field board is an estimate square across on the plan (Mountainside gap 4).

## Wireless hub and panic button (Cape May, 2026-11-03)

- WH52 wireless hub (Type I7, Block WH): 6.1 in round, 2.6 in deep, 2 lb; PoE 802.3af, 14 W at most (4.4 W standby); its own battery for up to 12 hours; pairs up to 160 wireless devices; wall or ceiling on its mount plate. Source: B&H listing for WH52-HW (bhphotovideo.com, item 1952758) and Verkada's wireless alarms help page. Same network and subnet as the BP52. Its CAT6 lands on the closet switch by itself, as a camera's does.
- BR33 wireless panic button (Type I8, Block DB): 81 x 36 x 24 mm, 49 g, one CR123A for up to 5 years, 300 ft line of sight to its hub, on a 24-hour partition. Mount plate with a captive T10 security screw or VHB, above, beside or below a surface (BR33 install guide pp. 3, 5-6). Battery: no cable, no zone.
- A panic button pairs with the WH52 its Panel field names, else the nearest on its Sheet, else the first on its floor. The Intrusion Zone Schedule lists it under Wireless Devices ("WH-1-01, wireless"). No hub: Issue says so. A hub past 160: Issue says so.
- An older job that drew a BR33 as a PB with Model BR33: give it Type I8 (`device set <job> PB-1-01 --typical I8`); a WH, Type I7.

## Not modeled

- Camera analytics points (Davion has 15). They have no hardware and no wire.
- No Verkada wired glass break is in the catalog.
