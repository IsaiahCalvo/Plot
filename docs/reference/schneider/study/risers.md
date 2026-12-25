# Risers and system diagrams in the Schneider sets

Research note for Section C (risers) and Section D (system diagrams). Source PDFs are the four Schneider jobs in the private reference folder. Page numbers are PDF pages, starting at 1.

Short version: every Schneider riser is the same drawing. Floors are horizontal bands, highest floor at the top. Closets are dashed boxes. Field devices are listed as tag ranges with a count, not drawn one by one. Cables are short labeled ticks by cable-type code. Almost all of it can come from Devices Plot already has, once each Device knows which closet it homes to and which cable type it uses.

## Inventory

All sheets are ANSI B (17 by 11) in the Schneider sets, drawing scale "None".

| Job | Sheet | Title | System | PDF page |
|---|---|---|---|---|
| Rock Center Hotel (SE-011) | SEC-C01 | Security System Riser | Access control, CCTV, intercom, wireless locks | 30 |
| Rock Center Hotel (SE-011) | SEC-C02 | Security System Riser | same | 31 |
| Rock Center Hotel (SE-011) | SEC-C03 | Security System Riser | same | 32 |
| Rock Center Hotel (SE-011) | SEC-C04 | Security System Riser | same | 33 |
| Rock Center Hotel (SE-011) | SEC-C05 | Security System Riser | same, plus elevator machine room | 34 |
| Rock Center Hotel (SE-011) | SEC-D01 | Security Systems Diagram | Whole system, network block diagram | 35 |
| Rock Center Hotel (SE-011) | SEC-K04 | Intercom System Details (AOR head-end distribution wiring) | Area of refuge intercom, port by port | 80 |
| Rock Center Hotel (intercom as-built) | SEC-K01A | Intercom Schedule (as-built) | Intercom termination board and port per station | 1 |
| Rock Center Hotel (intercom as-built) | SEC-K04 | Intercom System Details (as-built) | same head-end wiring, as-built | 2 |
| Rock Center Hotel (AV, by Elyon, not Schneider) | pages 14–16 | Hotel AV Schematic, F&B Lower Floors, F&B Upstairs | AV signal flow, rack by rack | 16–18 |
| 550 Madison (submittal Rev2) | SEC-C01 | Security Management System Riser Sheet 1 | Access control, CCTV, intercom, elevators | 17 |
| 550 Madison (submittal Rev2) | SEC-C02 | Security Management System Riser Sheet 2 | same | 18 |
| 550 Madison (submittal Rev2) | SEC-C03 | Security Management System Riser Sheet 3 | same, up to the roof | 19 |
| 550 Madison (submittal Rev2) | SEC-C04 | Server, Workstation, and Device Riser | Head-end: WAN, LAN, servers, workstations by room | 20 |
| 550 Madison (submittal Rev2) | SEC-D01 | Network Details | IP table grouped by closet | 21 |
| 550 Madison (review Rev2) | SEC-C01 to C04, D01 | same sheets as the submittal | same | 16–20 |
| Columbia Site O (Rev4) | SEC-C01 | Security System Riser | Access control, CCTV, intercom | 41 |
| Columbia Site O (Rev4) | SEC-C02 | Security System Riser | same | 42 |
| Columbia Site O (Rev4) | SEC-C03 | Security System Riser | same | 43 |
| Columbia Site O (Rev4) | SEC-C04 | Security System Riser | same, up to bulkhead and elevator | 44 |
| Galaxy Core and Shell (Rev3) | SEC-C01 to C05 | Security System Riser | Access control, CCTV, intercom, turnstiles, elevators; West and East wings side by side | 54–58 |
| Galaxy Fitout Package 1 | SEC-C01-P1 | Security System Riser (Levels C2 and C1) | same | 8 |
| Galaxy Fitout Package 2 | SEC-C01-P2 | Security System Riser | same | 12 |
| Galaxy Fitout Package 3A | SEC-C01-P3A | Security System Riser | same | 10 |
| Galaxy Fitout Package 4 | SEC-C01-P4 | Security System Riser | same | 10 |

What is missing: Columbia and Galaxy have no D section system diagram. No job has a separate CCTV-only, access-only, or network-only riser. Schneider draws one combined security riser per job. The RCH telecom set (T-200 series) is the telecom contractor's work, not a riser, and is left out.

## Anatomy of a Schneider riser

![RCH SEC-C01, 4th floor band with the MDF](img/risers/01-rch-c01-mdf-band.jpg)

**Floor bands.** The sheet is cut into full-width horizontal bands by thin lines. Each band is one floor. The floor name sits at the bottom right of its band, in italics: `4th Floor`, `Cellar`, `Sub Cellar`, `Roof Over Bulkhead`, `EMR`. RCH adds the marketing floor in brackets: `15th Floor (Marketing 16th Floor)`. Madison does the same: `5th Floor (9th Floor Lower Mechanical)`. Galaxy adds the wing: `Level 16 - West`.

**Order.** The highest floor is at the top of each sheet. The sheets run bottom up: C01 holds the sub-cellar and lowest floors, the last C sheet holds the roof. A tall building takes five sheets (RCH, about seven floors each). Where a trunk leaves the sheet, a note says `To 5th Floor (See SEC-C02 for Continuation)` at the top edge, and `To 12th Floor (See SEC-C01 for Continuation)` at the bottom edge.

**Band height.** Bands are not equal. A floor with a closet or many device groups gets a taller band. Empty floors are still drawn, as an empty band (Columbia 5th floor has only a closet box).

**Closets.** A closet is a dashed rectangle inside its floor band, labeled with its name and room number: `MDF (4-03)`, `IT/FA (15-11)`, `Tele. Room (F&B 2-11)`, `IT PoE Room 2 (SC1-39)`, `16-TRW`. Inside are small solid boxes: `PP` (patch panel, with `C6` for Cat 6), `SW (by others)`, `ACP`, `NVR`, `ACS (by others)`, `Network Switch (by others)`, `Elevator Controller (by others)`, `Turnstile Power Supply`, `AOR Intercom System Hardware`. Patch cords are a short labeled link between PP and SW.

**Head-end.** There is no single head-end at the bottom. The head-end is wherever the main closet is. At RCH the MDF is on the 4th floor, so it sits in the middle of C01. At Madison the servers sit in the 5th floor meet-me room. Madison moves servers and workstations onto their own sheet (SEC-C04, "Server, Workstation, and Device Riser").

![RCH SEC-C01, cellar IT room with patch panel, switch and ACP](img/risers/02-rch-c01-cellar-it-room.jpg)

**Two trunks.** Each riser has vertical backbone lines that run through every band. RCH and Columbia put network and IP devices on the left (cameras, wireless gateways, intercoms) and access control on the right (doors, card readers). Madison flips it: doors on the left, cameras on the right, closet in the middle. Galaxy puts the closet on the left and doors on the right, and draws the West wing on the left half and the East wing on the right half of the same sheet.

**Field device groups.** Devices are never drawn as symbols on the riser. Each group is one line of text at the end of a branch:
`To Cameras (Typ. of 4): C-4-01 thru C-4-04`
`To Doors (Typ. of 8): D-4-01 thru D-4-08`
`To AOR Intercom (Typ. of 1): IC-4-01`
One group is one device type, on one floor, homing to one closet. Ranges use `thru` (RCH, Galaxy) or `through` (Columbia). Gaps in the range are written out: `C-C-01 thru C-C-03, C-C-08 thru C-C-11`. Madison lists every tag, in up to three columns, under an underlined heading `To Cameras`. Columbia adds a second column with the architect's door number: `D-2-05 (E2-05)`.

**Cables.** A cable is a thin line with a small ellipse tick on it and a label next to the tick. The label is a cable-type code from the legend: `A1 (Typ.)`, `L (Typ.)`, `C1 (Typ.)`, `E1 (Typ.)`, `L, G4, D1 (Typ.)`. The count sits in brackets before the code where more than one run shares the line: `(47) A1` into a patch panel, `(2) E1`, `(5)L, (17)D1, (11)C1`. Madison writes the count as `Typical of 12` on the branch instead. Columbia writes `A1 (Typical of 15)`. Cables by others are named in words: `Travel Cable (By Others)`, `Fire Alarm Cable (By Others)`, `Fiber Optic Travel Cables (by others)`. There is no conduit on any Schneider riser.

![RCH SEC-A02 legend, Cable Types table](img/risers/04-rch-a02-cable-types.jpg)

**Cable legend.** The codes are defined once, on the legend sheet SEC-A02, in a Cable Types table: Type, Description (`23AWG – 4P`), Application (`Ethernet, Data (CAT 6)`), Installation (`Plenum, Indoor`), Manufacturer, Part No. The same legend shows the device bubble `XX-YY-ZZ` over `AA | BB`, where AA is the cable type and BB is the typical. So the riser label and the floor-plan bubble use the same code.

**Other text.** A `Note:` list sits at the top right, or in the title-block strip at RCH. Notes are job facts: "Each Access Control Panel (ACP) required 120VAC (by others)", "Per RFI-567 response, Floor 1st–4th access control devices terminate to the MDF", "Installer to field verify that network copper cabling does not exceed 290ft", "Pending change order approval (Bulletin #9)". Revision clouds and delta triangles are heavy on risers, because device lists change every revision.

![RCH SEC-C03, a closet every other floor, with the AOR intercom head-end](img/risers/03-rch-c03-closet-typical-floor.jpg)

**Closets do not sit on every floor.** At RCH an `IT/FA` closet sits on every second floor. The floors between run their cables to the closet above or below. That is why the device groups sit in bands with no closet and the branch lines drop across the band line into the next floor's closet. Galaxy does the same (`16-TRW` serves 16 and 17). A note can override it: at RCH, floors 1 to 4 home to the MDF.

### Other riser-like sheets

![RCH SEC-D01, Security Systems Diagram](img/risers/05-rch-d01-system-diagram.jpg)

**System diagram (RCH SEC-D01).** Not a riser. One LAN bar across the middle, labeled `Local Area Network (LAN) (By Others)`. Firewall and WAN cloud on the left. Servers and workstations above, with product names (`Genetec Security Center`, `Omnicast (VSS)`, `Braxos Steward`, `Visionline`). Device types below as one clip-art icon each, not counts: Access Control System Gateway, Security Cameras, Intercom Master Stations, Intercom Substations, Wireless Access Point, Online Wireless Lock. A line-type legend at top left: physical network, physical other cable, software integration, integration data flow, wireless, failover, virtual. This sheet has no tags and no counts. It is a picture of the product stack and is the same every job with different boxes.

![550 Madison SEC-C04, server, workstation and device riser](img/risers/07-mad-c04-server-workstation-riser.jpg)

**Head-end riser (Madison SEC-C04).** WAN and LAN as clouds. Each room with workstations is a dashed box with a room number. Inside are letter boxes: `WS` with a subscript role (A access, C CCTV, V visitor), `M` monitor, `IC` intercom master, `PR` badge printer, `BC`. Cable ticks read `A1(5)`, `HDMI`, `USB`.

![550 Madison SEC-D01, network details grouped by closet](img/risers/12-mad-d01-network-by-closet.jpg)

**Network details (Madison SEC-D01).** A table, not a drawing. Every IP Device, grouped under a black header bar per closet: `Sub-Cellar 2 IT/Security Closet (SC2-48)`, `IT PoE Room 2 (SC1-39)`. Columns: Device Name, Description, Location, IP, Subnet Mask, Gateway, VLAN. This is Plot's Patching Schedule, grouped by the closet each Device homes to. It proves Schneider keeps a closet on every IP Device.

![RCH SEC-K04, AOR intercom head-end wiring](img/risers/11-rch-k04-intercom-headend.jpg)

**Intercom head-end (RCH SEC-K04 and the as-built SEC-K01A).** The intercom is the one system Schneider draws port by port. The as-built schedule lists every station with its floor, termination location (`IT/FA 15-11`), board (`Supervisor 1`), port, cable (`E1`), type, maker, and model. The K04 detail then draws each supervisor board with its 20 ports and the station tag on each port. Same pattern as switch port on the Patching Schedule.

**AV schematic (RCH AV set, by Elyon Systems).** Not Schneider. A signal-flow drawing per rack: every box is a product with its I/O ports, colored lines for audio, HDMI, and LAN. It is out of scope for a riser generator.

## What is the same across jobs, and what varies

![Columbia SEC-C01, floors 1 and 2](img/risers/08-col-c01-floors-1-2.jpg)

![Galaxy SEC-C01, West and East wings on one sheet](img/risers/09-gal-c01-west-east.jpg)

![550 Madison SEC-C01, closet in the middle, every tag listed](img/risers/06-mad-c01-closet-typical-of.jpg)

![Galaxy Fitout Package 1, one-sheet riser for two levels](img/risers/10-gal-p1-fitout-riser.jpg)

Same in every job:

- Floors are horizontal bands, top floor at the top, floor name at the right end of the band.
- Sheets go bottom up, with "See SEC-C0x for Continuation" at the cut.
- Closets are dashed boxes with a name and room number, inside the floor band where the room is.
- Inside a closet: patch panel, switch (by others), ACP, sometimes NVR and servers. All small labeled boxes, no product art.
- Field devices are text groups at the end of a branch: type, count, tag list. Never a symbol per device.
- One group is one device type, one floor, one closet.
- Cables are labeled by the legend's cable-type code, with a count when bundled.
- By-others items are said in words: switch, fire alarm cable, travel cable, elevator controls.
- A Note list and heavy revision clouds.
- One combined security riser. Access control, CCTV, intercom, and wireless locks share the sheet.

Varies by job:

- Which side of the sheet each system takes (RCH IP left, doors right; Madison doors left, cameras right).
- Range text: `thru`, `through`, or every tag listed.
- Count text: `(Typ. of 4)`, `Typical of 4`, `(Typical of 2)`, or `(47) A1`.
- Wings: Galaxy splits each floor into West and East halves.
- Marketing floor names in brackets (RCH, Madison).
- Architect door numbers next to door tags (Columbia).
- Whether servers and workstations get their own sheet (Madison C04) or a D01 block diagram (RCH).
- Closet density: one per floor (Madison), every other floor (RCH, Galaxy), or a few for the whole building (Columbia).
- Tag grammar: `C-4-01` (RCH), `C-01-12` (Madison), `C16A-01` (Galaxy core), `310-B02-C19` (Galaxy fitout).

## What Plot can generate from the data it already has

Plot already knows, for every Device: its tag, its Category and Series (camera, door, card reader, intercom, wireless gateway), its building floor (from its Sheet), its Zone (room), and for IP Devices the Patch fields (switch, switch port, patch-panel port, VLAN, IP).

That is enough to draw most of a riser:

- **Floor bands.** One band per building floor that has a Sheet, sorted high to low. Floor name from the Sheet's building floor. Empty floors between them can be added as bands.
- **Sheet splits.** Cut the bands into C01, C02... bottom up, by a band-height budget. Write the "See SEC-C0x for Continuation" text at each cut.
- **Device groups.** Group Devices by floor, then by Series. Count them. Write the tag range: sort by counter, collapse runs into `thru`, list gaps. This is pure text and it is the bulk of every riser.
- **IP side versus access side.** The IP flag on the Category already splits cameras, intercoms, and gateways from doors, contacts, and push buttons. That matches the two trunks.
- **Closet grouping, partly.** The Patch `switch` field names a switch. If switch names carry the closet (`SW-15-11`), Plot can group IP Devices by closet today. It is free text, so this breaks as soon as names are inconsistent.
- **Madison-style Network Details.** The Patching Schedule, grouped by closet with a header bar, is a filtered view of rows Plot already has.
- **Intercom head-end table.** The same shape as the Patching Schedule, with board and port in place of switch and switch port.

What Plot cannot generate today:

- Which closet a door, card reader, or other non-IP Device homes to. There is no Patch on those Devices.
- Which ACP a door lands on.
- Closets themselves: their name, room number, floor, and what is inside (PP, SW, ACP, NVR, servers).
- Cable type per Device (`A1`, `L`, `E1`, `C1`) and the Cable Types legend. `Cable` is reserved on the Device and not filled.
- Backbone between closets (fiber or Cat 6 from IDF to MDF, and its count).
- By-others items: fire alarm cable, travel cable, elevator controls, turnstile controller.
- The system diagram's product stack (servers, software names, WAN, firewall). This is per-job text, not Device data.

## What new data Plot needs

The smallest set, in order of payoff:

1. **Closet.** A new named thing on the Project: name (`IT/FA 15-11`), building floor, and a short list of what it holds (patch panel, switch by others, ACP, NVR). Most closets are identical, so the contents list should default from a Template closet.
2. **Home closet on the Device.** One field, `Closet`, on every Device, IP or not. Default it by rule: a Device homes to the closet on its floor, or the nearest closet below if none. A per-floor override covers the RCH case ("floors 1 to 4 home to the MDF").
3. **Cable type on the Series.** One default code per Series (camera `A1`, door `L`, card reader `C1`, intercom `E1`), with a per-Device override. This fills the reserved Cable field and the `AA` half of the device bubble at the same time.
4. **Cable Types table on the Project.** Code, description, application, installation, maker, part number. It prints on the legend sheet and names the codes on the riser.
5. **Head-end closet flag.** Mark one Closet as the MDF so the riser draws the backbone from each IDF to it.

Not needed for a first riser: ACP-per-door assignment, backbone counts, conduit, and wings. Those can stay hand edits.

## The minimum Isaiah would type

1. Add closets: name, floor. About one line each, five to twenty per job.
2. Check the floor-to-closet table Plot fills in by rule, and fix the odd floor.
3. Check the default cable code per Series once per Template.

Then Plot draws the C sheets: bands, closet boxes with default contents, device groups with counts and tag ranges, cable ticks and codes, bundle counts into each closet, and continuation notes.

What he would still hand-edit on the generated sheet:

- By-others items (fire alarm cable, travel cable, elevator controller, turnstile power supply).
- Elevator and machine-room bands.
- Notes and revision clouds.
- Backbone between closets, if it is not a plain line to the MDF.
- The D01 system diagram, which is a one-off drawing and not worth generating.

The generated riser must stay editable. The Excel rule is the model: Plot owns the data, Isaiah can move a label or add a Shape on top, and a regenerate keeps his Shapes.

## Open questions for Isaiah

1. ❓ Do Eastern DataComm jobs need a riser in the set at all, or only on big buildings?
   ➡️ Recommended: yes, on any job with more than one closet. A one-closet job skips Section C.

2. ❓ Should the riser be generated from Devices, or drawn by hand like a floor plan?
   ➡️ Recommended: generated. Every Schneider riser is a text list of the same Devices already on the floor plans. Drawing it by hand means typing every tag twice.

3. ❓ Is a closet its own thing in Plot, with a name, floor, and room number?
   ➡️ Recommended: yes. Add Closet to the Project. The Patching Schedule, riser, wall layout, and rack elevation all hang off it.

4. ❓ How does a Device know its closet?
   ➡️ Recommended: by floor rule, with overrides. Each floor points at one closet. Each Device can override. Isaiah does not set it per Device unless the rule is wrong.

5. ❓ Should cable type be a default on the Series, with a per-Device override?
   ➡️ Recommended: yes. Cameras are almost always Cat 6, doors almost always the composite L cable. One default per Series covers nearly every Device.

6. ❓ Should device groups on the riser show a tag range (`C-4-01 thru C-4-04`) or every tag (Madison style)?
   ➡️ Recommended: the range, with gaps listed. It is shorter and it is what the newest set (RCH) does.

7. ❓ Which side of the riser gets IP devices and which gets access control?
   ➡️ Recommended: IP on the left, access control on the right, like RCH. Keep it fixed so every Plot riser looks the same.

8. ❓ Should one riser show all systems, or one riser per system?
   ➡️ Recommended: one combined riser, like every Schneider job. A filter by Category can hide a system if a job needs a CCTV-only riser.

9. ❓ Do we need the system diagram (D01) in version 2?
   ➡️ Recommended: no. Ship a D section Template sheet with a LAN bar and a few stencil boxes Isaiah arranges by hand. Do not generate it.

10. ❓ Should the Patching Schedule group rows by closet, like Madison's Network Details?
    ➡️ Recommended: yes, once Closet exists. Group headers per closet, same columns.

11. ❓ What paper size do risers print on?
    ➡️ Recommended: Arch D like every other Plot sheet. Schneider uses ANSI B, but the Plot rule is one paper size per set, and Arch D fits more floors per sheet.
