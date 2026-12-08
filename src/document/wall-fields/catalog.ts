/**
 * The closet gear Plot picks from (decision 7: NetBox-style facts plus EDC's
 * usual parts). Sizes are the makers' published H x W x D in inches; amps
 * are at 120 VAC from the makers' maximum input or power (watts / 120).
 * Sources are in docs/ui/build-v4/wall-fields/REPORT.md and
 * docs/reference/products/panel-layouts.md. Rack items reuse the U1 rack's
 * parts (presets/net-rack.ts) so the vendor art draws in their bars.
 */

import { boardEquipment, supplyEquipment } from "../gear-model/access.ts";
import { ALTRONIX_LOCK, VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62 } from "../panel-layout/catalog.ts";
export { PORTS_PER_PANEL, PORTS_PER_SWITCH } from "../gear-model/rules.ts";
import { PORTS_PER_SWITCH } from "../gear-model/rules.ts";

export type GearKind =
  | "controller" | "lockPower" | "unified" | "alarmPanel" | "pagingHead" | "lensHead" | "masterClock"
  | "rack" | "patchPanel" | "networkSwitch" | "cableManager" | "fiberEnclosure" | "pdu" | "ups" | "nvr" | "gateway" | "poeInjector"
  // A pole or outdoor enclosure's own gear (enclosure-gear.ts).
  | "outdoorEnclosure" | "surge" | "dcSupply"
  // A cellular booster's amplifier on the plywood (gear-model/booster-heads.ts).
  | "booster"
  // A door's security relay in the closet (gear-model/relay-boxes.ts).
  | "relay"
  // A head end's KVM switch, its rack LCD console and a video client workstation (KAL-612 set 6 fixes 95).
  | "kvm" | "console" | "workstation"
  | "avRackGear" | "bdaRackGear"
  // A closet's ground bar, ladder rack and fire-rated sleeves (KAL-612 fix 176).
  | "closetHardware";

export type Equipment = {
  readonly id: string;
  readonly kind: GearKind;
  /** Short words in the box or bar. */
  readonly label: string;
  readonly maker: string;
  readonly description: string;
  readonly partNumber: string;
  /** Inches: height, width, depth. */
  readonly size: { readonly h: number; readonly w: number; readonly d: number };
  /** Max amps at 120 VAC. Absent: draws no building power (PoE) or not published. */
  readonly amps?: number;
  /** Words in the amps column when there is no number. */
  readonly power?: string;
  /** Rack units for rack gear. */
  readonly units?: number;
  /** Doors a controller or enclosure runs; outputs a lock supply has. */
  readonly doors?: number;
  /** Vendor look for the rack bar (net-rack.ts). */
  readonly art?: string;
  readonly front?: string;
  readonly rear?: string;
  /** Network drops it needs itself. */
  readonly drops?: number;
  /** A UPS's output rating, VA, from the maker's sheet. Its load at 120 VAC stays under VA / 120 amps. */
  readonly outputVa?: number;
  /** A patch panel's ports, when not Plot's 24 (PORTS_PER_PANEL). */
  readonly ports?: number;
};

const U = 1.75;
const rackItem = (id: string, kind: GearKind, label: string, maker: string, description: string, partNumber: string, units: number, more: Partial<Equipment> = {}): Equipment => ({
  id, kind, label, maker, description, partNumber, units, size: { h: units * U, w: 19, d: 12 }, ...more,
});

export const GEAR: Readonly<Record<string, Equipment>> = {
  DSP: rackItem("DSP", "avRackGear", "DSP", "", "Digital signal processor", "", 1),
  AVCTRL: rackItem("AVCTRL", "avRackGear", "AV Control", "", "AV control processor", "", 1),
  AVAMP: rackItem("AVAMP", "avRackGear", "AV Amplifier", "", "AV amplifier", "", 1),
  BDA: rackItem("BDA", "bdaRackGear", "BDA", "", "BDA / ERRCS head end", "", 1),
  OPTMASTER: rackItem("OPTMASTER", "bdaRackGear", "Optical Master", "", "RF-over-fiber optical master", "", 1),
  OPTREMOTE: rackItem("OPTREMOTE", "bdaRackGear", "Optical Remote", "", "RF-over-fiber optical remote", "", 1),
  // Access gear is Section H's own products (panel-layout/catalog.ts): one record, two views.
  AC12: boardEquipment(VERKADA_AC12),
  AC41: boardEquipment(VERKADA_AC41),
  AC42: boardEquipment(VERKADA_AC42),
  AC43: boardEquipment(VERKADA_AC43),
  AC62: boardEquipment(VERKADA_AC62),
  AL600: { ...supplyEquipment(ALTRONIX_LOCK), id: "AL600" },
  BP52: { id: "BP52", kind: "alarmPanel", label: "BP52", maker: "Verkada", description: "Alarm Panel with Enclosure", partNumber: "BP52", size: { h: 21.9, w: 12.7, d: 4.6 }, amps: 1.46, drops: 1 },
  // EDC's wall rack (Isaiah, 2026-10-02; edc-standard-parts.md section 6): Middle Atlantic EWR, closed and lockable.
  // EWR-12-17SD: 28 x 23.4 x 17.3 in (Middle Atlantic EWR spec sheet). EDC's real jobs buy EWRs: EWR-12-17SD (Davion,
  // job 01), MA-EWR-10-17SD (CPC High Point 23, Rumson 145), EWR-16 (Elizabeth 39). The EWR comes in 8, 10, 12 and 16U only
  // (EWR spec sheet), so racks printed part TBD at 6U and 18U (Rocket, job 146 gap 5; Stepping Stone 152).
  // A 4-space vertical panel mount for one switch and a patch panel on a small wall (Ladacin, hub job 74 gap 5):
  // Middle Atlantic VPM-4, 4 RU, 19.3 W x 7 H x 6 in D, 200 lb (Middle Atlantic VPM spec, via Markertek, read 2026-11-15).
  // The 3-space one EDC's SOW hangs a lone 24-port switch on (Red Bank Marine Park, hub job 166 gap 3): Middle Atlantic
  // VPM-3, 3 RU, 19.3 W x 5.25 H x 6 in D, 200 lb (Middle Atlantic VPM-3 listings at Altex and CDW, read 2026-11-16).
  RACK3: { id: "RACK3", kind: "rack", label: "Wall Rack, 3U", maker: "Middle Atlantic", description: "Vertical Panel Mount Rack, 3 Space", partNumber: "VPM-3", size: { h: 5.25, w: 19.3, d: 6 }, units: 3 },
  RACK4: { id: "RACK4", kind: "rack", label: "Wall Rack, 4U", maker: "Middle Atlantic", description: "Vertical Panel Mount Rack, 4 Space", partNumber: "VPM-4", size: { h: 7, w: 19.3, d: 6 }, units: 4 },
  // The small pick: Middle Atlantic makes no 6U closed wall rack, so it is the smallest EWR, EWR-8-17SD (21 x 23.4 x 17.3 in).
  // A 6U rack was too small for EDC's closet stack anyway: 7U at Rocket (job 146 gap 2), 8U at Stepping Stone (job 152 gap 1).
  RACK6: { id: "RACK6", kind: "rack", label: "Wall Rack, 8U", maker: "Middle Atlantic", description: "EWR Closed Lockable Wall Rack, 8U, 17 in Deep, Solid Door", partNumber: "EWR-8-17SD", size: { h: 21, w: 23.4, d: 17.3 }, units: 8 },
  // The small wall rack EDC's camera calculators buy for one switch: "ECHOGEAR 6U, 6U Compact Wall Rack" with "EDC Install
  // Wall Rack" (Hillsdale Memorial Park, Verkada Calculator 3.7, Parts Calculator rows 46 and 47). Echogear's only 6U wall
  // rack: EGAV-PRE6U600D, enclosed, lockable front door, 600 mm deep, two 1U shelves, 132 lb, 23.6 x 23.6 x 14.6 in
  // (echogear.com product page, read 2026-11-24). Plot picks it for a camera closet's one switch (rack-fill.ts).
  RACK6E: { id: "RACK6E", kind: "rack", label: "Wall Rack, 6U", maker: "Echogear", description: "6U Enclosed Wall Mount Network Rack, 600 mm Deep, Lockable Door", partNumber: "EGAV-PRE6U600D", size: { h: 14.6, w: 23.6, d: 23.6 }, units: 6 },
  // The 10U EWR EDC's scopes name: MA-EWR-10-17SD (Linde Keasbey 7/31/25, legend "RACK MA-EWR-10-17SD 2"; CPC High Point 23,
  // Rumson 145). 24.5 H x 23.4 W x 17.3 D in, 10 RU, 15 in usable depth, 150 lb (Middle Atlantic EWR spec sheet, via
  // CableOrganizer; Markertek EWR-10-17SD listing, read 2026-11-25).
  RACK10: { id: "RACK10", kind: "rack", label: "Wall Rack, 10U", maker: "Middle Atlantic", description: "EWR Closed Lockable Wall Rack, 10U, 17 in Deep, Solid Door", partNumber: "EWR-10-17SD", size: { h: 24.5, w: 23.4, d: 17.3 }, units: 10 },
  RACK12: { id: "RACK12", kind: "rack", label: "Wall Rack, 12U", maker: "Middle Atlantic", description: "EWR Closed Lockable Wall Rack, 12U, 17 in Deep, Solid Door", partNumber: "EWR-12-17SD", size: { h: 28, w: 23.4, d: 17.3 }, units: 12 },
  // The same 12U EWR at 22 in deep, for a rack whose gear is deeper than the 17 in EWR takes (15 in): an i-PRO rack NVR
  // is 21.5 in. Del Campo (blind test 03) put its i-PRO rack NVR in an EWR-10-22SD. EWR-12-22SD: 28 H x 23.375 W x
  // 23.25 D in, fits 20 in deep gear, 150 lb (Middle Atlantic EWR listings at Markertek and Full Compass, read 2026-11-17).
  RACK12D: { id: "RACK12D", kind: "rack", label: "Wall Rack, 12U", maker: "Middle Atlantic", description: "EWR Closed Lockable Wall Rack, 12U, 22 in Deep, Solid Door", partNumber: "EWR-12-22SD", size: { h: 28, w: 23.375, d: 23.25 }, units: 12 },
  // 16U: Middle Atlantic's biggest EWR, at 17 in and 22 in deep (EWR-16-17SD, EWR-16-22SD): 35.0 H x 23.4 W, 17.3 or
  // 22.3 D in, 28 in of rack rails, 150 lb (Middle Atlantic EWR Series data sheet at CableOrganizer, read 2026-12-08: the EWR
  // comes in 8, 10, 12 and 16 spaces). Worcester's bid replaces Chandler's cabinet with an EWR-16-22SD (blind test set 11
  // job 02, parts list bid page 61; round 3 gap G6: --rack 16 was refused). KAL-612 fixes 182.
  RACK16: { id: "RACK16", kind: "rack", label: "Wall Rack, 16U", maker: "Middle Atlantic", description: "EWR Closed Lockable Wall Rack, 16U, 17 in Deep, Solid Door", partNumber: "EWR-16-17SD", size: { h: 35, w: 23.4, d: 17.3 }, units: 16 },
  RACK16D: { id: "RACK16D", kind: "rack", label: "Wall Rack, 16U", maker: "Middle Atlantic", description: "EWR Closed Lockable Wall Rack, 16U, 22 in Deep, Solid Door", partNumber: "EWR-16-22SD", size: { h: 35, w: 23.4, d: 22.3 }, units: 16 },
  // 18U: the rack Gamers Choice (hub job 76 gap 5) bought, Tripp Lite SRW18USDP SmartRack UPS-depth wall-mount
  // enclosure, lockable perforated front door, hinged back. 35.61 H x 23.5 W x 25.98 D in, 250 lb (Tripp Lite SRW18USDP
  // data sheet, read 2026-11-16). No EDC job bought Middle Atlantic's DWR-18. 18U wall racks on EDC jobs: Rocket 146,
  // Center Square 157, Gamers Choice 76.
  RACK18: { id: "RACK18", kind: "rack", label: "Wall Rack, 18U", maker: "Tripp Lite", description: "SmartRack Wall-Mount Rack, 18U, UPS Depth, Perforated Door", partNumber: "SRW18USDP", size: { h: 35.61, w: 23.5, d: 25.98 }, units: 18 },
  RACK40: { id: "RACK40", kind: "rack", label: "Wall Rack, 40U", maker: "Chatsworth", description: "Standard Swing Gate Wall Rack, 40U", partNumber: "11792-712", size: { h: 78.1, w: 21.7, d: 12.2 }, units: 40 },
  // Floor-standing cabinets for a closet whose gear wants a full enclosure (St John's gap 7: the design buys a
  // Tripp Lite SR25UB in each closet). Sizes from Tripp Lite's SmartRack data sheets, H x W x D in inches.
  // The design's "18U floor rack on wheels" (Rocket, job 146 gap 5), from the same SmartRack line as St John's SR25UB:
  // SR18UB, 35.6 H x 23.62 W x 33.5 D in, casters fitted, 1,000 lb rolling (Tripp Lite SR18UB data sheet, read 2026-11-16).
  RACK18F: { id: "RACK18F", kind: "rack", label: "Floor Rack, 18U, on Wheels", maker: "Tripp Lite", description: "SmartRack 18U Mid-Depth Half-Height Rack Enclosure Cabinet, on Casters", partNumber: "SR18UB", size: { h: 35.6, w: 23.62, d: 33.5 }, units: 18 },
  RACK25F: { id: "RACK25F", kind: "rack", label: "Floor Cabinet, 25U", maker: "Tripp Lite", description: "SmartRack 25U Standard-Depth Rack Enclosure Cabinet", partNumber: "SR25UB", size: { h: 47.75, w: 23.62, d: 43.12 }, units: 25 },
  RACK42F: { id: "RACK42F", kind: "rack", label: "Floor Cabinet, 42U", maker: "Tripp Lite", description: "SmartRack 42U Standard-Depth Rack Enclosure Cabinet", partNumber: "SR42UB", size: { h: 78.5, w: 23.62, d: 43.12 }, units: 42 },
  // The 45U cabinet the MTA garage's MDF takes: "EIA standard equipment cabinet ... 19"W x 36"D x 45 rack units ... lockable
  // louvered rear" (blind test set 6 job 01, drawings PDF p12 note 5; estimate item 8 line 9, 19"W x 36"D x 85"H, 45 racks).
  // Tripp Lite SR45UBMD SmartRack Mid-Depth: 45U, 90.3 H x 23.63 W x 36 D in, perforated locking front door, split
  // locking rear doors, 3000 lb (Tripp Lite SR45UBMD data sheet, read 2026-11-26).
  RACK45C: { id: "RACK45C", kind: "rack", label: "Floor Cabinet, 45U", maker: "Tripp Lite", description: "SmartRack 45U Mid-Depth Rack Enclosure Cabinet, 36 in Deep", partNumber: "SR45UBMD", size: { h: 90.3, w: 23.63, d: 36 }, units: 45 },
  RACK45: { id: "RACK45", kind: "rack", label: "Two-Post Rack", maker: "Panduit", description: "Two-Post Rack 45RU, 19\" EIA", partNumber: "R2P", size: { h: 84, w: 20.3, d: 3 }, units: 45 },
  PP6: rackItem("PP6", "patchPanel", "Patch Panel, 24P, CAT6", "Panduit", "Mini-Com Patch Panel 24-Port with CAT6 Jacks", "CPP24FMWBLY + CJ688TGBL", 1, { art: "vendor:panduit/CPP24FMWBLY:front" }),
  // The 48-port panel Gamers Choice (hub job 76 gap 5) bought: Leviton 69586-U48, "Cat 6 Flat Patch Panel, 48-Port, 2RU,
  // Black. Cable Management bar included." (leviton.com product page, read 2026-11-16). Typed on a panel, it lands 48 drops.
  PP48: rackItem("PP48", "patchPanel", "Patch Panel, 48P, CAT6", "Leviton", "Cat 6 Flat Patch Panel, 48-Port, 2RU, with Cable Management Bar", "69586-U48", 2, { ports: 48 }),
  PP6A: rackItem("PP6A", "patchPanel", "Patch Panel, 24P, CAT6A", "Panduit", "Mini-Com Patch Panel 24-Port with CAT6A Jacks", "CPP24FMWBLY + CJ6X88TGBL", 1, { art: "vendor:panduit/CPP24FMWBLY:front" }),
  // The 24-port of the same line (Noor-Ul-Iman gap 9: eight cameras got a 48-port). HPE's CX 6100 data sheet:
  // JL677A, 24 PoE Class 4 + 4 SFP+, 1U, the same 370 W PoE budget as the JL675A, so the same amps are drawn.
  SW24: rackItem("SW24", "networkSwitch", "PoE Switch, 24P", "HPE Aruba", "CX 6100 24G Class4 PoE 4SFP+ 370W Switch", "JL677A", 1, { amps: 3.5, art: "vendor:hpe-aruba/JL677A:front" }),
  // EDC's pick for a closet with a few PoE drops (Haven at Davidson, hub job 119 gap 2; Beaufort, job 111 gap 3): HPE
  // Aruba Instant On 1930 8G Class4 PoE 2SFP 124W, JL681A (EDC's video calculator). 124 W PoE budget; 1U on its rack kit.
  SW8: rackItem("SW8", "networkSwitch", "PoE Switch, 8P", "HPE Aruba", "Instant On 1930 8G Class4 PoE 2SFP 124W Switch", "JL681A", 1, { amps: 1.5 }),
  // HPE Instant On 1960 48G 40p Class4 8p Class6 PoE 2XGT 2SFP+ 600W, JL809A (Ladacin, hub job 74 gap 2: typed by hand,
  // and Plot hung a 90 W injector on every CH63-E). 600 W PoE, 480 W of it on the eight Class 6 (802.3bt) ports, so it
  // powers PoE++ cameras itself and the closet hangs no injector (gear.ts). 1U. HPE Networking Instant On Switch 1960
  // QuickSpecs (a50002593enw, read 2026-11-24): JL809A maximum power rating 790 W at 100-127 V (idle 60 W), input 7.9 A,
  // 402.75 D x 442.5 W x 43.95 H mm. Amps are its 790 W at 120 VAC, as the other switches' are (blind test 2 job 06 bug 2:
  // with none, G01's Current table totalled 0.00 A for a rack feeding 10 cameras).
  SW48BT: rackItem("SW48BT", "networkSwitch", "PoE++ Switch, 48P", "HPE Aruba", "Instant On 1960 48G 40p Class4 8p Class6 PoE 2XGT 2SFP+ 600W Switch", "JL809A", 1, { amps: 6.6 }),
  SW48: rackItem("SW48", "networkSwitch", "PoE Switch, 48P", "HPE Aruba", "CX 6100 48G Class4 PoE 4SFP+ 370W Switch", "JL675A", 1, { amps: 3.5, art: "vendor:hpe-aruba/JL675A:front" }),
  // Cisco Meraki, when he picks Meraki for a closet: the MS130 line, which replaced the MS120 and MS125 (end of sale
  // 2025-03-28). Meraki MS130 datasheet: 48P 1.73 x 17.32 x 13.4 in, 1U, 803 W max (6.7 A), 740 W PoE; 24P
  // 1.73 x 17.32 x 10 in, 406 W max (3.4 A), 370 W PoE. Meraki's own Visio set (vendor-art/meraki.json, 2019) has no
  // MS130 face, so the bar draws the MS120-48FP and MS120-24P faces: the same 1U 48 (or 24) RJ45 plus 4 SFP layout.
  SW48M: rackItem("SW48M", "networkSwitch", "PoE Switch, 48P", "Cisco Meraki", "MS130 48-Port PoE+ 4SFP 740W Cloud Managed Switch", "MS130-48P", 1, { amps: 6.7, art: "vendor:meraki/MS120-48FP:front" }),
  SW24M: rackItem("SW24M", "networkSwitch", "PoE Switch, 24P", "Cisco Meraki", "MS130 24-Port PoE+ 4SFP 370W Cloud Managed Switch", "MS130-24P", 1, { amps: 3.4, art: "vendor:meraki/MS120-24P:front" }),
  // Ubiquiti UniFi, a common pick on Verkada jobs (Davion's IDF: three of them). USW-Pro-48-PoE data sheet:
  // 442.4 x 399.6 x 43.7 mm (17.4 x 15.7 x 1.7 in), 60 W plus 600 W PoE, 660 W max, 5.5 A at 120 VAC.
  SW48U: rackItem("SW48U", "networkSwitch", "PoE Switch, 48P", "Ubiquiti", "UniFi Pro 48 PoE Layer 3 Switch, 600W PoE, 4SFP+", "USW-Pro-48-PoE", 1, { amps: 5.5 }),
  // Eagle Eye Networks, when the closet's switches are Eagle Eye's (Brandywine, hub job 160 gap 1; Beaufort, 111). Eagle Eye's
  // Gigabit PoE Switches data sheet (een.com, 2025-05): EN-SW28G-001 24 PoE+ and 4 uplinks, 370 W PoE; EN-SW20G-001 16 PoE+
  // and 4 uplinks, 250 W; EN-SW10G-001 8 PoE+ and 2 SFP, 125 W. 44 mm tall (1U); the 28G and 20G are 440 x 200 mm, the 10G
  // 270 x 180 mm. Built-in AC supply; amps follow the PoE budget as the Aruba lines do.
  SW28E: rackItem("SW28E", "networkSwitch", "PoE Switch, 24P", "Eagle Eye Networks", "24-Port PoE+ Gigabit Switch, 4 Uplinks, 370W", "EN-SW28G-001", 1, { amps: 3.5, size: { h: 1.73, w: 17.3, d: 7.9 } }),
  SW20E: rackItem("SW20E", "networkSwitch", "PoE Switch, 16P", "Eagle Eye Networks", "16-Port PoE+ Gigabit Switch, 4 Uplinks, 250W", "EN-SW20G-001", 1, { amps: 2.5, size: { h: 1.73, w: 17.3, d: 7.9 } }),
  SW10E: rackItem("SW10E", "networkSwitch", "PoE Switch, 8P", "Eagle Eye Networks", "8-Port PoE+ Gigabit Switch, 2 SFP, 125W", "EN-SW10G-001", 1, { amps: 1.5, size: { h: 1.73, w: 10.6, d: 7.1 } }),
  HCM: rackItem("HCM", "cableManager", "Cable Manager", "Panduit", "2RU Horizontal Cable Manager", "NM2", 2, { art: "vendor:panduit/NM2:front" }),
  FE: rackItem("FE", "fiberEnclosure", "Fiber Enclosure", "Leviton", "Opt-X UHDX 1RU Fiber Enclosure", "5R1UD-S12", 1, { art: "vendor:leviton/5R1UD-S12:front" }),
  PDU: rackItem("PDU", "pdu", "PDU", "APC", "Basic Rack PDU 1U, 120V 15A, (10) 5-15R", "AP9562", 1),
  UPS: rackItem("UPS", "ups", "UPS", "APC", "Smart-UPS X 2000VA Rack/Tower LCD 120V", "SMX2000LVUS", 2, { amps: 16, outputVa: 1920 }),
  NVR: rackItem("NVR", "nvr", "NVR", "", "Network Video Recorder (model per the camera schedule)", "", 2, { drops: 1, power: "Per model" }),
  // Swaps he can pick on a box (gear overrides, BUILD-PLAN slice 10). Plot never picks these itself. Sizes are
  // the makers' rack units; amps are left out where the rack's load, not the nameplate, is what prints (the UPS
  // row of the current table) or where the maker states none at 120 VAC.
  // Output ratings, APC data sheets: SMT1500RM2U 1440 VA / 1000 W, SMT3000RM2U 2880 VA / 2700 W, SMX2000LVUS 1920 VA / 1800 W.
  UPS1500: rackItem("UPS1500", "ups", "UPS", "APC", "Smart-UPS 1500VA LCD RM 2U 120V", "SMT1500RM2U", 2, { outputVa: 1440 }),
  // A tower UPS on a wall shelf, for a closet with no rack (Davion gap 7: the LENS head end's "UPS (1500a)" and
  // "Wall mount shelf for 1500a UPS"). APC's sheet: 8.62 H x 6.73 W x 17.28 D in, 1440 VA / 1000 W out. It stands
  // on the shelf with its narrow face out, and plugs in, so no conduit runs up from it.
  UPSW: { id: "UPSW", kind: "ups", label: "UPS on Shelf", maker: "APC", description: "Smart-UPS 1500VA LCD 120V Tower, on a Wall Shelf", partNumber: "SMT1500C", size: { h: 8.62, w: 6.73, d: 17.28 }, outputVa: 1440 },
  // EDC's own 1500 VA UPS on a wall shelf, as EDC sells it with a Nyquist head end: Amity's paging quote (2025-05-27)
  // buys two LENSUPS1500 "Battery Backup" a school for two NQ-A4120, and EDC's answer lists "UPS (Battery Backups),
  // Quantity 2 - LENSUPS1500" (blind test 04, PAGING Bethany p3). The head end's Typical buys the first; `gear add UPSE`
  // buys each one more. Drawn and rated as the head end's own (paging-check.ts: 1500 VA, about 10 A at 80%).
  UPSE: { id: "UPSE", kind: "ups", label: "UPS on Shelf", maker: "EDC", description: "1500 VA UPS on a Wall Shelf", partNumber: "LENSUPS1500", size: { h: 8.62, w: 6.73, d: 17.28 }, outputVa: 1500 },
  // The independent analog paging backup EDC adds when an RFP asks for "an analog microphone or equivalent independent
  // failover path" (OWNCS RFP section 5; EDC's OWNCS Nyquist PA, Rev G, p.1 and p.6). `closet backup` hangs the set.
  // Bogen TPU manual 54-5900-01E p.11: TPU250, 250 W RMS, 25 V and 70 V outputs, 5 A at 120 VAC, 19 W x 10-1/2 H x
  // 3-7/8 D in, wall or straight into a 19 in rack (p.5). EDC plans 200 W a TPU250 and runs one per line voltage.
  TPU250: { id: "TPU250", kind: "pagingHead", label: "Backup Amp", maker: "Bogen", description: "250 W Telephone Paging Amplifier, 25 V / 70 V, Analog Backup", partNumber: "TPU250", size: { h: 10.5, w: 19, d: 3.875 }, amps: 5 },
  // Altronix RB1224 data sheet: relay module, DPDT 5 A at 28 VDC, 12 or 24 VDC coil, 75 mA, 2.75 x 2 x 1 in. EDC switches
  // both conductors of each zone with one: NC the normal amp, NO the backup amp, COM the field circuit (OWNCS p.6).
  RB1224: { id: "RB1224", kind: "relay", label: "Transfer Relay", maker: "Altronix", description: "Relay Module, DPDT, 12/24 VDC, Two-Pole Zone Transfer to the Backup Amp", partNumber: "RB1224", size: { h: 2.75, w: 2, d: 1 } },
  // Altronix RBSNTTL: ultra-sensitive relay module, DPDT 2 A at 28 VDC, isolated 3 to 24 VDC trigger, 45 mA,
  // 1.9 x 2.75 x 1.1 in (altronix.com). EDC hangs one at the backup mic (in a BC100) and one master at MDF (OWNCS SOW).
  RBSNTTL: { id: "RBSNTTL", kind: "relay", label: "PTT Relay", maker: "Altronix", description: "Ultra-Sensitive Relay Module, DPDT, Isolated Trigger, Push-to-Talk Control", partNumber: "RBSNTTL", size: { h: 2.75, w: 1.9, d: 1.1 } },
  // The relays take no 120 VAC row: they run on the AL600's 24 V (the VAR1 on its PRS40C), as relay-boxes.ts draws Verkada's.
  // Altronix BC100 enclosure, 8.5 H x 7.5 W x 3.5 D in: holds the local push-to-talk relay within the DDU250's 10 ft lead.
  BC100: { id: "BC100", kind: "relay", label: "Relay Box", maker: "Altronix", description: "Enclosure for the Push-to-Talk Relay at the Backup Mic", partNumber: "BC100", size: { h: 8.5, w: 7.5, d: 3.5 } },
  // The backed 24 V for the relay coils (OWNCS p.1, "AL600ULACMCB 24V Supply"); CB for Class 2 outputs (altronix.md).
  AL600CB: { id: "AL600CB", kind: "dcSupply", label: "24 V Supply", maker: "Altronix", description: "24 VDC 6 A Power Supply, 8 Class 2 Fused Outputs, for the Transfer Relays", partNumber: "AL600ULACMCB", size: { h: 15.5, w: 12.23, d: 4.5 }, power: "120 VAC" },
  // Bogen VAR1 data sheet: voice activated relay, two form C 2 A at 30 VDC, 12 to 24 VDC 100 mA, 5-3/8 W x 3-7/8 H x
  // 1-3/8 D in. It mutes the gym's AV system before a page (OWNCS p.6, "GYM AV MUTE ... VAR1"), on Bogen's PRS40C supply,
  // a plug-in adapter whose size Bogen does not print on the pages read: drawn at a wall adapter's size.
  VAR1: { id: "VAR1", kind: "relay", label: "AV Mute Relay", maker: "Bogen", description: "Voice Activated Relay, Mutes the Gym AV System During a Page", partNumber: "VAR1", size: { h: 3.875, w: 5.375, d: 1.375 } },
  PRS40C: { id: "PRS40C", kind: "dcSupply", label: "VAR1 Supply", maker: "Bogen", description: "Plug-In Power Supply for the VAR1", partNumber: "PRS40C", size: { h: 3, w: 2, d: 2 }, power: "Plug-in, 120 VAC" },
  UPS3000: rackItem("UPS3000", "ups", "UPS", "APC", "Smart-UPS 3000VA LCD RM 2U 120V", "SMT3000RM2U", 2, { outputVa: 2880 }),
  // The site's gateway/router (Davion gap 12: a UniFi Gateway Lite had to go in as a switch typed over). Ubiquiti's
  // data sheet: 98 x 98 x 30 mm (3.9 x 3.9 x 1.2 in), 3.83 W max on a 5 V 3 A USB-C adapter, so 0.03 A at 120 VAC.
  // A desk box with no rack ears: it hangs on the plywood with the other wall gear.
  GW: { id: "GW", kind: "gateway", label: "Gateway", maker: "Ubiquiti", description: "UniFi Gateway Lite, 2 GbE, USB-C 5 V 3 A adapter", partNumber: "UXG-Lite", size: { h: 3.9, w: 3.9, d: 1.2 }, amps: 0.03, drops: 1 },
  // A gateway in the rack: the UniFi Dream Machine Pro EDC designs put in the MDF rack (Rocket, job 146 gap 4; Gamers Choice,
  // job 76 gap 5 bought its UDM-SE as a hand line). Ubiquiti's data sheet: 1U, 442.4 x 43.7 x 285.6 mm, 33 W max (0.28 A at 120 VAC).
  GWR: rackItem("GWR", "gateway", "Gateway, Rack", "Ubiquiti", "UniFi Dream Machine Pro, 1U Rack Gateway", "UDM-Pro", 1, { amps: 0.28, drops: 1 }),
  // The UniFi Dream Machine SE Gamers Choice (hub job 76 gap 5) bought as a hand BOM line. Ubiquiti tech specs (read
  // 2026-11-16): rack mount 1U, 442.4 x 43.7 x 285.6 mm, 50 W excluding PoE, 180 W PoE budget, internal 240 W supply (2.0 A at 120 VAC).
  GWRSE: rackItem("GWRSE", "gateway", "Gateway, Rack", "Ubiquiti", "UniFi Dream Machine SE, 1U Rack Gateway, 8 PoE Ports, 180W PoE", "UDM-SE", 1, { amps: 2, drops: 1, size: { h: 1.72, w: 17.42, d: 11.24 } }),
  // The internet provider's router or modem the site's network hangs off (Loki 3PL, hub job 60 gap 5: the design shows it in
  // the closet and Plot had no place for it). Always the ISP's, so added by others; drawn at a typical cable/fiber gateway's
  // size (about 10 x 7 x 2 in) since no model is known. Its one drop is the switch uplink.
  ISP: { id: "ISP", kind: "gateway", label: "ISP Router", maker: "", description: "Internet Service Provider Router / Modem", partNumber: "By ISP", size: { h: 10, w: 7, d: 2 }, power: "ISP", drops: 1 },
  // A modem on two phone (POTS) lines for the security panel's dial-out: the DEP waterfowl building set's SC1-101
  // riser "POT line with modem", its panel layout's MODEM and note 7 (connect one line to the modem, coil the second in
  // the cabinet as a spare); blind test 8 job 04. The set names no model, so it lands by others like the ISP's router;
  // `gear set ... --model` types the one a job's spec names.
  MODEM: { id: "MODEM", kind: "gateway", label: "Phone Modem", maker: "", description: "Phone Line Modem, 2 POTS Lines (1 Connected, 1 Spare)", partNumber: "By others", size: { h: 6, w: 4.5, d: 1.5 }, drops: 1 },
  // The phone company's telephone backboard the modem's POTS lines come in on: the DEP waterfowl building set's SC1-101 riser
  // draws "TELEPHONE BACKBOARD" beside the network rack, a CAT 6 cable in 3/4" conduit between them (blind test 8 job 04
  // gap 4: Plot had no item for it). The telco or the electrician furnishes it, so it lands by others, drawn as the common
  // 4 x 4 ft sheet of 3/4 in. plywood; `gear set --size` changes it.
  TBB: { id: "TBB", kind: "gateway", label: "Telephone Backboard", maker: "", description: "Telephone Backboard, Phone Company Lines In", partNumber: "By others", size: { h: 48, w: 48, d: 0.75 }, power: "None" },
  // A closet's grounding, ladder rack and sleeves: Worcester South Division's T-400 bonds each rack to a busbar at 84 in.
  // AFF (PBB and SBB), runs 18 and 24 in. ladder rack over the racks at 7 ft 6 in., and passes cable through 4 in. EZ-Path
  // sleeves (blind test set 11 job 03, gap 6: Plot had none of them, so the TMGB went in typed over the TBB as a
  // "Gateway"). Sizes are the makers': Harger's TIA-607 bars (12 x 4 x 1/4 in. TMGB, 12 x 2 x 1/4 in. TGB), CPI's
  // Universal Cable Runway (10 ft sections, 1-1/2 in. rails), drawn end on as the wall sees it, and STI's EZ-Path
  // Series 44+ (4 x 4-5/8 in.). None draws building power.
  TMGB: { id: "TMGB", kind: "closetHardware", label: "Main Ground Bar", maker: "Harger", description: "Telecommunications Main Grounding Busbar (TMGB), TIA-607, 12 x 4 x 1/4 in.", partNumber: "GBI14412TMGB", size: { h: 4, w: 12, d: 0.25 }, power: "None" },
  TGB: { id: "TGB", kind: "closetHardware", label: "Ground Bar", maker: "Harger", description: "Telecommunications Grounding Busbar (TGB), TIA-607, 12 x 2 x 1/4 in.", partNumber: "GBI14212TGB", size: { h: 2, w: 12, d: 0.25 }, power: "None" },
  LADDER12: { id: "LADDER12", kind: "closetHardware", label: "Ladder Rack", maker: "Chatsworth", description: "Universal Cable Runway (Ladder Rack), 12 in. Wide, 10 ft Section, Black", partNumber: "10250-712", size: { h: 1.5, w: 12, d: 120 }, power: "None" },
  LADDER18: { id: "LADDER18", kind: "closetHardware", label: "Ladder Rack", maker: "Chatsworth", description: "Universal Cable Runway (Ladder Rack), 18 in. Wide, 10 ft Section, Black", partNumber: "10250-718", size: { h: 1.5, w: 18, d: 120 }, power: "None" },
  LADDER24: { id: "LADDER24", kind: "closetHardware", label: "Ladder Rack", maker: "Chatsworth", description: "Universal Cable Runway (Ladder Rack), 24 in. Wide, 10 ft Section, Black", partNumber: "10250-724", size: { h: 1.5, w: 24, d: 120 }, power: "None" },
  SLEEVE: { id: "SLEEVE", kind: "closetHardware", label: "Sleeve", maker: "STI", description: "EZ-Path Series 44+ Fire Rated Pathway, 4 in., with Wall Plates", partNumber: "EZDP44S2", size: { h: 4.625, w: 4, d: 14 }, power: "None" },
  // i-PRO's tower recorder (Calvary Old Bridge, 2026-11-03: the i-PRO calculator buys an NVR-SFL-1-20TB-V8). i-PRO's
  // SFL-1 data sheet: tower, 13.4 H x 3.6 W x 11.7 D in, 12 lb, one 260 W fixed supply (2.2 A at 120 VAC at most),
  // 2 x 1 GbE, Windows 11 Pro, one 20 TB drive. It stands on a wall shelf, as the UPS on Shelf does.
  NVRSFL: { id: "NVRSFL", kind: "nvr", label: "NVR on Shelf", maker: "i-PRO", description: "Video Insight SFL-1 Tower NVR, 20 TB, on a Wall Shelf", partNumber: "NVR-SFL-1-20TB-V8", size: { h: 13.4, w: 3.6, d: 11.7 }, amps: 2.2, drops: 1 },
  // i-PRO's 1U rack recorder (North Plainfield DPW, hub job 102; OneKey Omega, job 85). NVR-RL-1 data sheet: 1U, 1.7 H x 17.1 W x
  // 21.5 D in, 20.1 lb, one 300 W fixed supply (2.5 A at 120 VAC at most), 2 x 1 GbE, 3 x 16 TB in RAID 5 (48 TB raw, 32 TB usable).
  NVRRL: rackItem("NVRRL", "nvr", "NVR", "i-PRO", "Video Insight RL-1 Rack NVR, 48 TB raw (32 TB usable, RAID 5)", "NVR-RL-1-48TB-V8", 1, { size: { h: 1.7, w: 19, d: 21.5 }, amps: 2.5, drops: 1 }),
  // Eagle Eye's on-site recorder for its cloud cameras, the CMVR 520 (Brandywine, hub job 160 gap 1: EDC's calc buys
  // "CMVR 520 (EN-BR520)"). CMVR 520/620/820 data sheet (een.com, 2023-12): 1U, 17.20 W x 1.70 H x 19.85 D in, up to 50
  // cameras at 4MP, 64 TB raw (48 TB usable, RAID 5), 160 W max at 100-240 VAC (1.4 A at 120 V).
  NVREE: rackItem("NVREE", "nvr", "CMVR", "Eagle Eye Networks", "CMVR 520 Cloud Managed Video Recorder, 64 TB raw (48 TB usable), up to 50 cameras", "EN-BR520", 1, { size: { h: 1.7, w: 17.2, d: 19.85 }, amps: 1.4, drops: 1 }),
  // Verkada's PoE++ injectors (poe-injectors.ts). ACC-POE-90W data sheet: 802.3bt Type 4, 90 W out, 100-240 VAC 2.5 A in,
  // 166 x 80 x 44 mm, wall mount only, one GbE PoE port; amps are its 90 W at 120 VAC. The 60 W high-surge one feeds the
  // AC12 (Verkada's listing): no size is published, so it is drawn at the 90 W one's. ACC-POE-60W is the older 60 W
  // one, 802.3bt Type 3, sold for the CH52-E and discontinued 2024-09-26 (CDW, Firefold listings); jobs like YMCA Camp
  // Mason still bought it, so `gear set --model POE60` swaps to it. No size published either.
  POE90: { id: "POE90", kind: "poeInjector", label: "PoE++ Injector", maker: "Verkada", description: "Indoor 90 W PoE++ Injector, 802.3bt", partNumber: "ACC-POE-90W-NA", size: { h: 6.54, w: 3.15, d: 1.73 }, amps: 0.75 },
  POE60: { id: "POE60", kind: "poeInjector", label: "PoE++ Injector", maker: "Verkada", description: "60 W PoE++ Injector, 802.3bt Type 3", partNumber: "ACC-POE-60W", size: { h: 6.54, w: 3.15, d: 1.73 }, amps: 0.5 },
  POE60HS: { id: "POE60HS", kind: "poeInjector", label: "PoE++ Injector", maker: "Verkada", description: "60 W PoE++ Injector, High Surge Protection, 802.3bt", partNumber: "ACC-POE-60WHS-NA", size: { h: 6.54, w: 3.15, d: 1.73 }, amps: 0.5 },
  // TRENDnet's 95 W 4-pair injector, 802.3af/at/bt, wall mount, metal case: 154 x 73 x 36 mm, 0.93 lb, 100 to 240 VAC
  // (TPE-119GI data sheet v1.0R; no input current given, so amps are its 95 W out at 120 VAC). EDC's Kuhl Corporation
  // scope buys three, one per multisensor, beside the owner's switch (blind test 4 job 03, SOW 2.1, 2.4). Plot's default
  // stays Verkada's 60 W (the CH53-E and CH63-E draw 51 W at most, inside 802.3bt Type 3); `gear set --model POE95` swaps.
  POE95: { id: "POE95", kind: "poeInjector", label: "PoE++ Injector", maker: "TRENDnet", description: "95 W Gigabit 4PPoE Injector, 802.3bt", partNumber: "TPE-119GI", size: { h: 6.06, w: 2.87, d: 1.42 }, amps: 0.8 },
  // i-PRO's own 60 W injector for its 802.3bt cameras (the WV-S66700-Z3 PTZ, Class 6, 37.8 W): 65 x 36 x 163 mm, 100 to
  // 240 VAC, 60 W (WJ-PU201P technical details, read 2026-11-15). EDC's System Surveyor BOMs buy it per i-PRO PTZ (Randolph, hub job 159 gap 4).
  POEIPRO: { id: "POEIPRO", kind: "poeInjector", label: "PoE++ Injector", maker: "i-PRO", description: "60 W PoE++ Camera Power Unit, 802.3bt", partNumber: "WJ-PU201P", size: { h: 6.42, w: 2.56, d: 1.42 }, amps: 0.5 },
  // An outdoor enclosure's hardened switches and box (enclosure-gear.ts), as EDC buys them. NetWaySP8WP: EDC's outdoor
  // PoE+ switch (Englewood Parks 13, Hopatcong 63, Senior 64, Modick 66 calculators buy NETWAYSP8WP); DS_NetWaySP8WP:
  // 8 ports 802.3af/at 30 W (two at 60 W Hi-PoE), 120 W in all, two SFP, its own NEMA 4/4X box 13.31 x 11.31 x 5.59 in,
  // 2.5 A at 115 VAC. NetWay5BTQ: the 802.3bt board EDC's Carteret calculator buys three of for its CH63-E poles
  // ("5-Port Managed Hardened 802.3bt 4PPoE Switch Board", ALT-NETWAY5BTQ); DS_NetWay5BTQ: four 802.3af/at/bt ports at
  // 90 W, 240 W in all, one uplink, 48 to 56 VDC from a POE360, 5.625 x 4 x 0.75 in. WP3: the NEMA box the same
  // calculator buys ("NEMA 4/IP 66 Rated Power Supply/Battery Outdoor Enclosure, 13.3"H x 11.3"W x 5.6"D", ALT-WP3).
  NETWAYSP8WP: { id: "NETWAYSP8WP", kind: "networkSwitch", label: "PoE Switch", maker: "Altronix", description: "Outdoor 8-Port Hardened PoE+ Switch, 2 SFP, NEMA 4/4X", partNumber: "NETWAYSP8WP", size: { h: 13.31, w: 11.31, d: 5.59 }, amps: 2.5 },
  NETWAY5BTQ: { id: "NETWAY5BTQ", kind: "networkSwitch", label: "PoE Switch", maker: "Altronix", description: "5-Port Managed Hardened 802.3bt 4PPoE Switch Board", partNumber: "ALT-NETWAY5BTQ", size: { h: 5.63, w: 4, d: 0.75 } },
  WP3: { id: "WP3", kind: "outdoorEnclosure", label: "NEMA 4", maker: "Altronix", description: "NEMA 4/IP 66 Rated Power Supply/Battery Outdoor Enclosure, 13.3\"H x 11.3\"W x 5.6\"D", partNumber: "ALT-WP3", size: { h: 13.3, w: 11.3, d: 5.6 } },
  // Altronix's larger NEMA 4 box (DS_WP5, read 2026-11-25): 19.31 H x 17.32 W x 9.58 D in, the WP3's backplane and board
  // list, up to four 12 V/12 Ah batteries. Plot picks it when an outdoor enclosure's boards don't fit a WP3 (enclosure-fit.ts).
  WP5: { id: "WP5", kind: "outdoorEnclosure", label: "NEMA 4", maker: "Altronix", description: "NEMA 4/IP 66 Rated Power Supply/Battery Outdoor Enclosure, 19.31\"H x 17.32\"W x 9.58\"D", partNumber: "ALT-WP5", size: { h: 19.31, w: 17.32, d: 9.58 } },
  PDU8S: rackItem("PDU8S", "pdu", "PDU", "APC", "Switched Rack PDU 1U, 120V 15A, (8) 5-15R", "AP7900B", 1),
  // Cisco's industrial DIN-rail switch, for an outdoor or garage enclosure: the MTA garage bid's riser names "Cisco IE-4000"
  // for its MDF cabinet and IDF details (blind test set 6 job 01, drawings PDF p12 and p13). Cisco IE 4000 data sheet (c78-733058, read
  // 2026-11-26): IE-4000-8GT8GP4G-E, 8 GE copper, 8 GE PoE/PoE+ with a 240 W budget, 4 GE combo uplinks; DIN rail;
  // 155.4 x 155.4 x 129.2 mm; 40 W itself; 9.6 to 60 VDC in, from a Cisco DIN-rail AC supply (PWR-IE240W-PCAC-L or
  // PWR-IE480W-PCAC-L). Amps are its 280 W at 120 VAC. Cisco has announced its end of sale; the IE3300 and IE3400 follow it.
  IE4000: { id: "IE4000", kind: "networkSwitch", label: "PoE Switch, 8P", maker: "Cisco", description: "Industrial Ethernet 4000, 8 GE + 8 GE PoE+ (240 W), 4 GE Combo Uplinks, DIN Rail", partNumber: "IE-4000-8GT8GP4G-E", size: { h: 6.12, w: 6.12, d: 5.09 }, amps: 2.3 },
  // Genetec's rack recorder, for a Genetec Security Center job: the MTA garage estimate buys a Streamvault directory server and
  // an archive server (job 01, Internal Estimate, VSS lines 4 and 5: "SV-4011EX-R4-D240-210"). Streamvault SV-4000E
  // data sheet: SV-4020E(X)-R4, 1U, 17.1 W x 29.83 D x 1.68 H in, 300 cameras at 465 Mbps, dual 550 W supplies
  // (4.6 A at 120 VAC); drives and size per Genetec's quote.
  NVRSV: rackItem("NVRSV", "nvr", "Streamvault", "Genetec", "Streamvault SV-4000 Rack Server, 1U, up to 300 cameras (drives per Genetec quote)", "SV-4020EX-R4", 1, { size: { h: 1.68, w: 17.1, d: 29.83 }, amps: 4.6, drops: 1 }),
  // The MDF's 48-port PoE switch "Cisco IE-4000" (job 01, drawings PDF p12 note 3; estimate item 8 line 12 "48 Port PoE
  // Network Switch"). Cisco makes no 48-port IE 4000: its rack model, the IE 4010, tops out at 24 PoE+ ports, so 48 drops
  // take two (owner's call, rule-evidence-audit.md). Cisco IE 4010 data sheet (c78-737279, read 2026-11-26):
  // IE-4010-4S24P, 24 GE PoE/PoE+, 4 GE SFP uplinks, 1RU, 385 W PoE on two 250 W supplies (PWR-RGD-AC-DC-250, 3.3 A each
  // at 100 to 240 VAC), 1.75 x 17.5 x 15.18 in.
  IE4010: rackItem("IE4010", "networkSwitch", "PoE Switch, 24P", "Cisco", "Industrial Ethernet 4010, 24 GE PoE+ (385 W), 4 GE SFP Uplinks, 1RU", "IE-4010-4S24P", 1, { size: { h: 1.75, w: 17.5, d: 15.18 }, amps: 6.6 }),
  // The MDF's "8-port KVM switch" and "19" EIA 1RU slide-out LCD monitor with keyboard" (job 01, drawings PDF p12 note 3;
  // estimate item 8 lines 13 and 14). Tripp Lite B022-U08 NetDirector 8-port 1U KVM, 100 to 240 VAC adapter, 7.67 W
  // (its size is not published; Plot draws 1U). Tripp Lite B021-000-19 1U console, 19 in LCD with keyboard and touchpad,
  // 1.71 x 17.69 x 28.44 in, 1.2 A at 120 V (Tripp Lite data sheets, read 2026-11-26).
  KVM8: rackItem("KVM8", "kvm", "KVM Switch, 8P", "Tripp Lite", "NetDirector 8-Port 1U Rack-Mount KVM Switch", "B022-U08", 1, { amps: 0.1 }),
  LCD19: rackItem("LCD19", "console", "LCD Console", "Tripp Lite", "1U Rack-Mount Console, 19 in LCD, Keyboard and Touchpad", "B021-000-19", 1, { size: { h: 1.71, w: 17.69, d: 28.44 }, amps: 1.2 }),
  // The video client the MTA garage puts in the manager's office (job 01, drawings PDF p2 and p3: "Workstation & VMS
  // Client"). Genetec Streamvault SVW-300E T1 tower: Security Center installed, up to 8 monitors, 6.1 W x 13.8 H x 10.8 D in,
  // 260 W supply (Streamvault SVW-300E data sheet). Configuration per Genetec's quote.
  WSSV: { id: "WSSV", kind: "workstation", label: "Workstation", maker: "Genetec", description: "Streamvault SVW-300E Security Workstation, Tower (configuration per Genetec quote)", partNumber: "SVW-300E", size: { h: 13.8, w: 6.1, d: 10.8 }, amps: 2.2, drops: 1 },
  // The client station a Genetec bid names (KAL-612 fixes 140, blind test set 8 job 03: Harrison's spec 28 00 00 item 9,
  // "Client stations – use Genetec SVW-305E series", three of them, each with two 27 in 4K monitors; the run typed them over
  // WSSV). The spec's own part line: "SVW-305E-T3-S2000-I7 Tower Workstation 1x NVIDIA Quadro 2000 Series GPU 1x Core
  // i7-12700k 16GB 1x 512GB M.2 SSD 1x 1TB SATA 1x 1GbE RJ45 1x 500W PSU". Amps are its 500 W supply at 120 VAC; no SVW-305E
  // size is published here, so Plot draws the SVW-300E tower's (6.1 W x 13.8 H x 10.8 D in, as WSSV).
  WSSV305: { id: "WSSV305", kind: "workstation", label: "Workstation", maker: "Genetec", description: "Streamvault SVW-305E Tower Workstation, Quadro 2000 Series GPU, Core i7, 16 GB, 500 W Supply", partNumber: "SVW-305E-T3-S2000-I7", size: { h: 13.8, w: 6.1, d: 10.8 }, amps: 4.2, drops: 1 },
  // Aiphone IXW-MA network relay adapter for an IX intercom, on a 3- or 4-gang box in the closet: the Harrison Rec
  // Center bid buys "Relay Module - IXW-MA" (spec p.27) and SE300 hangs "Aiphone IP relay module P/N: IXW-MA, to be
  // mounted on a JB" beside the panels with a CAT-6 drop; SE704 A06 lands relay output 1 on a 2-conductor cable to the
  // access panel (blind test set 8 job 03). IXW-MA Specification (aiphone.com, read 2026-12-01): PoE 802.3af Class 0,
  // 6.48 W; 7-1/2 H x 9-5/8 W x 13/16 D in; 10 relay outputs (1 to 4 Form C, 5 to 10 Form A, 24 V AC/DC 500 mA);
  // 4 contact inputs. PoE only, so no 120 VAC row; its one drop is its LAN.
  IXWMA: { id: "IXWMA", kind: "relay", label: "IX Relay Adapter", maker: "Aiphone", description: "IX Series Network Relay Adapter, 10 Relay Outputs, 4 Inputs, PoE", partNumber: "IXW-MA", size: { h: 7.5, w: 9.63, d: 0.81 }, drops: 1 },
  FE2U: rackItem("FE2U", "fiberEnclosure", "Fiber Enclosure", "Belden", "FiberExpress ECX 2RU Fiber Enclosure", "ECX-02U", 2),
  // The head end a Genetec bid names, so it is picked from the catalog, not typed over other boxes (KAL-612 fixes 136, blind
  // test set 8 job 03: Harrison's spec 28 00 00 pp. 25 to 27, and SE301's IDF-1 rack: Genetec archiver, Cisco switches,
  // IP KVM). Streamvault: the spec's own part lines ("SV-2040E-R12-96T-12-410 ... 2U 12-Bay Appliance 96TB Raw RAID 5
  // ... 2x 1100W PSU"; "SV-2030E-R6S-D480-336 ... 1U 6-Bay ... 2x 600W PSU"); Genetec's reseller pages (CDW, KPS) give the
  // SV-2040E-R12 as 2U, 12 hot-swap bays, up to 800 cameras at 2480 Mbps. Amps are one supply's watts at 120 VAC, as
  // NVRSV's are; their size is not published here, so Plot draws their rack units.
  NVRSV2040: rackItem("NVRSV2040", "nvr", "Streamvault", "Genetec", "Streamvault SV-2040E 2U 12-Bay Archiver, 96 TB Raw, RAID 5, up to 800 Cameras", "SV-2040E-R12-96T-12-410", 2, { amps: 9.2, drops: 1 }),
  NVRSV2030: rackItem("NVRSV2030", "nvr", "Streamvault", "Genetec", "Streamvault SV-2030E 1U 6-Bay Directory Server", "SV-2030E-R6S-D480-336", 1, { amps: 5, drops: 1 }),
  // Cisco Catalyst 9300 data sheet (nb-06-cat9300-ser-data-sheet, read 2026-12-02): C9300-24P and C9300-48P ship with
  // the PWR-C1-715WAC-P; 48 ports of PoE take two 715 W supplies (Table 10), as the spec asks ("dual 715W"). 1RU. Amps
  // are one 715 W supply at 120 VAC; the size is not read here, so Plot draws 1U.
  SW48C: rackItem("SW48C", "networkSwitch", "PoE Switch, 48P", "Cisco", "Catalyst 9300 48-Port PoE+ Switch, Dual 715 W AC Supplies", "C9300-48P", 1, { amps: 6 }),
  SW24C: rackItem("SW24C", "networkSwitch", "PoE Switch, 24P", "Cisco", "Catalyst 9300 24-Port PoE+ Switch, Dual 715 W AC Supplies", "C9300-24P", 1, { amps: 6 }),
  // Tripp Lite (Eaton) B020-U16-19-IP product page (read 2026-12-02): 16 ports, 19 in LCD console, 1U, 1.73 H x 17 W x
  // 27.1 D in, 0.8 A at 120 V. The spec's "IP KVM - use Tripp Lite B020-U16-19-IP"; one box is the KVM and its console.
  KVMIP16: rackItem("KVMIP16", "kvm", "IP KVM Console, 16P", "Tripp Lite", "NetDirector 16-Port 1U Rack-Mount Console IP KVM Switch, 19 in LCD", "B020-U16-19-IP", 1, { size: { h: 1.73, w: 17, d: 27.1 }, amps: 0.8 }),
};

/** Kinds Plot fills from the job: he can add another of these from the catalog (gear overrides). Panels and controllers come from ACPs on the plan. */
const ADDABLE_KINDS: ReadonlySet<GearKind> = new Set<GearKind>(["fiberEnclosure", "patchPanel", "networkSwitch", "cableManager", "pdu", "ups", "nvr", "gateway", "alarmPanel", "lockPower", "kvm", "console", "workstation", "avRackGear", "bdaRackGear", "closetHardware"]);

/**
 * The analog paging backup set (`closet backup`): its boxes are added by hand too, though Plot fills no box of their
 * kinds, since the head end's own amps and supplies come from the paging Typical.
 */
export const PAGING_BACKUP_IDS: ReadonlySet<string> = new Set(["TPU250", "RB1224", "RBSNTTL", "BC100", "AL600CB", "VAR1", "PRS40C"]);

/** The boxes he can add to a closet, in catalog order. */
/** Boxes added only by hand, one by one: an intercom's network relay adapter (Plot fills no box of their kind). */
const HAND_ONLY_IDS: ReadonlySet<string> = new Set(["IXWMA", "TBB"]);

export function addableGear(): Equipment[] {
  return Object.values(GEAR).filter((eq) => ADDABLE_KINDS.has(eq.kind) || PAGING_BACKUP_IDS.has(eq.id) || HAND_ONLY_IDS.has(eq.id));
}

/**
 * The catalog boxes a box can swap to, Plot's own picks first: its kind, and
 * in the rack or on the wall as it is. A rack UPS swaps to rack UPSs, not to
 * the tower on a wall shelf.
 */
export function swapsFor(box: Pick<Equipment, "kind" | "units">): Equipment[] {
  // The backup set's boxes are added by `closet backup`, never swapped in: a TPU250 is no Nyquist head end.
  return box.kind === "rack" ? [] : Object.values(GEAR).filter((eq) => fitsAs(eq, box) && !PAGING_BACKUP_IDS.has(eq.id) && !HAND_ONLY_IDS.has(eq.id));
}

/** The same kind of box, mounted the same way (rack units or none). */
export function fitsAs(eq: Pick<Equipment, "kind" | "units">, box: Pick<Equipment, "kind" | "units">): boolean {
  return eq.kind === box.kind && (eq.units === undefined) === (box.units === undefined);
}

/**
 * The box to add for `gear add ... --units`: a part typed by rack units goes in the rack, so a catalog box that hangs on
 * the plywood gives way to the catalog's rack box of its kind (UXG-Lite to the 1U GWR; Rocket, job 146 gap 4).
 * Undefined when the box is not in the catalog or its kind has no rack box.
 */
export function rackBoxFor(text: string): Equipment | undefined {
  const eq = findGear(text);
  if (!eq || eq.units !== undefined) return eq;
  return addableGear().find((one) => one.kind === eq.kind && one.units !== undefined);
}

/** A catalog box by its id ("UPS3000") or part number ("SMT3000RM2U"), any case. */
export function findGear(text: string): Equipment | undefined {
  const want = text.trim().toLowerCase();
  if (!want) return undefined;
  return Object.values(GEAR).find((eq) => eq.id.toLowerCase() === want) ?? Object.values(GEAR).find((eq) => eq.partNumber.toLowerCase() === want);
}

/**
 * The catalog box a typed part number stands in for when `gear add` is given a part
 * Plot's catalog doesn't know: a network switch by its family (Netgear GSM/XSM/M4250,
 * Aruba JL..A, Cisco C9x00/CBS/SG, Ubiquiti USW), sized by the port count the part
 * names (job 122 gap 2: `gear add GSM4212UX` said "no box"). Undefined when it can't tell.
 */
export function standInFor(text: string): Equipment | undefined {
  const part = text.trim().toUpperCase();
  const netgear = /^(?:GSM|XSM|MSM|GS|XS)\d{1,2}(\d{2})/.exec(part);
  // NVT Phybridge CLEER coax/UTP switches: NV-CLR-024-10G is 24 ports (job 135 gap 4).
  const cleer = /^NV-CLR-0*(\d{1,2})\b/.exec(part) ?? /^NV-?EC-?(\d{1,2})\b/.exec(part);
  const ports = netgear ? Number(netgear[1]) : cleer ? Number(cleer[1]) : Number(/(\d+)[- ]?PORT/.exec(part)?.[1] ?? NaN);
  const isSwitch = netgear || cleer || /^(?:JL\d{3}A|C9[23]\d{2}|CBS\d{3}|SG\d{3}|USW|M4[23]50|MS\d{3}|ICX\d{4}|EX\d{4})/.test(part) || /\bSWITCH\b/.test(part);
  if (!isSwitch) return undefined;
  if (Number.isFinite(ports) && ports > 0) return ports <= 8 ? GEAR.SW8! : ports <= 28 ? GEAR.SW24! : GEAR.SW48!;
  return GEAR.SW24!;
}

/**
 * The maker and words a typed switch part prints when he gave none: the BOM row read "PoE Switch, 24P | TBD" for
 * NV-CLR-024-10G (Collier, hub job 135 re-check). Empty when the prefix names no maker Plot knows.
 */
export function standInWords(text: string): { maker?: string; description?: string } {
  const part = text.trim().toUpperCase();
  const cleer = /^NV-CLR-0*(\d{1,2})/.exec(part);
  if (cleer) return { maker: "NVT Phybridge", description: `CLEER ${Number(cleer[1])}-Port EoC PoE+ Switch${/10G/.test(part) ? ", 10G Uplink" : ""}` };
  const ec = /^NV-?EC-?(\d{1,2})\b/.exec(part);
  if (ec) return { maker: "NVT Phybridge", description: `EC-Link ${Number(ec[1])}-Port Coax Head-End Switch` };
  const makers: [RegExp, string][] = [[/^NV-/, "NVT Phybridge"], [/^(?:GSM|XSM|MSM|GS|XS)\d/, "Netgear"], [/^JL\d{3}A/, "HPE Aruba"], [/^(?:C9[23]\d{2}|CBS\d{3}|SG\d{3})/, "Cisco"], [/^MS\d{3}/, "Cisco Meraki"], [/^USW/, "Ubiquiti"], [/^ICX\d{4}/, "Ruckus"], [/^EX\d{4}/, "Juniper"], [/^M4[23]50/, "Netgear"]];
  const maker = makers.find(([test]) => test.test(part))?.[1];
  return maker ? { maker } : {};
}

/** Wall racks by size, then the floor rack. */
export const RACKS = [GEAR.RACK12!, GEAR.RACK18!, GEAR.RACK40!, GEAR.RACK45!];

/**
 * The rack he picks for a closet: Plot sizes it (12U, else 18U), a set size, the existing rack, by others, or none:
 * a small closet whose switch hangs on the wall or sits on a shelf, with no rack, cable manager or PDU (job 63 gap 3).
 */
export type RackChoice = "auto" | "3" | "4" | "6" | "6e" | "10" | "12" | "16" | "18" | "18f" | "25" | "42" | "45" | "existing" | "none";

/** Who makes a closet's switches: HPE Aruba (EDC's default) or Cisco Meraki. */
export type SwitchMaker = "aruba" | "meraki" | "eagleeye";
export const SWITCH_MAKERS: readonly SwitchMaker[] = ["aruba", "meraki", "eagleeye"];

/**
 * The switch for one rack slot: the 48-port of the maker's line (Aruba JL675A, Meraki MS130-48P), or the
 * 24-port (JL677A, MS130-24P) when the switch lands 18 drops or fewer, a quarter of its ports kept spare, or
 * on Aruba the 8-port Instant On (JL681A) for four drops or fewer.
 * Aruba was always the 48-port; eight cameras then got 48 ports (Noor-Ul-Iman gap 9).
 */
/** PoE ports on the largest switch of a maker's line: how many drops one switch takes. */
export function portsPerSwitch(maker: SwitchMaker | undefined): number {
  return maker === "eagleeye" ? 24 : PORTS_PER_SWITCH;
}

export function switchFor(maker: SwitchMaker | undefined, drops: number): Equipment {
  // Four drops or fewer take EDC's 8-port Instant On: half its ports spare, and four Class 4 drops (30 W) inside its 124 W.
  // Eagle Eye's largest has 24 PoE ports, so its closets take one per 24 drops (rack-fill.ts): 24 + 16 for 38 cameras, as EDC's calc buys.
  if (maker === "eagleeye") return drops <= 8 ? GEAR.SW10E! : drops <= 16 ? GEAR.SW20E! : GEAR.SW28E!;
  if (maker !== "meraki") return drops <= 4 ? GEAR.SW8! : drops <= 18 ? GEAR.SW24! : GEAR.SW48!;
  return drops <= 18 ? GEAR.SW24M! : GEAR.SW48M!;
}

/**
 * The rack each sized choice buys. "6" is saved jobs' small pick, the 8U EWR-8-17SD (KAL-627: Middle Atlantic makes no 6U
 * closed rack); "6e" is a true 6U, Echogear's EGAV-PRE6U600D; "10" the 10U EWR-10-17SD.
 */
export const RACK_BY_CHOICE: Readonly<Record<SizedRack, Equipment>> = { "3": GEAR.RACK3!, "4": GEAR.RACK4!, "6": GEAR.RACK6!, "6e": GEAR.RACK6E!, "10": GEAR.RACK10!, "12": GEAR.RACK12!, "16": GEAR.RACK16!, "18": GEAR.RACK18!, "18f": GEAR.RACK18F!, "25": GEAR.RACK25F!, "42": GEAR.RACK42F!, "45": GEAR.RACK45C! };
export type SizedRack = Exclude<RackChoice, "auto" | "existing" | "none">;

/** The rack choice a typed part number buys ("EWR-10-17SD", "MA-EWR-10-17SD", "EGAV-PRE6U600D"), or null. */
export function rackChoiceOfModel(text: string): SizedRack | null {
  const want = text.trim().toUpperCase().replace(/^Q?MA-(?=EWR|VPM)/, "");
  const hit = (Object.entries(RACK_BY_CHOICE) as [SizedRack, Equipment][]).find(([, eq]) => eq.partNumber.toUpperCase() === want);
  return hit ? hit[0] : null;
}

/** Racks that stand on the floor, not hung on the plywood. */
export const FLOOR_RACKS: ReadonlySet<string> = new Set(["RACK45", "RACK18F", "RACK25F", "RACK42F", "RACK45C"]);

/** Rack gear: it takes rack units and snaps to a rack's U rows on a wall you draw yourself (BUILD-PLAN slice 18). */
export const RACK_GEAR_KINDS: ReadonlySet<GearKind> = new Set<GearKind>(["patchPanel", "networkSwitch", "cableManager", "fiberEnclosure", "pdu", "ups", "nvr", "kvm", "console"]);

/**
 * The plywood and the trough, which a wall you draw yourself places like any
 * box (wall-layouts.md "From scratch"). Plot's own wall layouts draw them
 * from the closet; these carry the same sizes and words.
 */
export const WALL_PARTS = {
  PLY: { id: "PLY", label: "Plywood, 4 x 8", description: "Fire-Rated Plywood, 8'x4' (HxW) (by others)", size: { h: 96, w: 48, d: 0.75 } },
  PLY44: { id: "PLY44", label: "Plywood, 4 x 4", description: "Fire-Rated Plywood, 4'x4' (HxW) (by others)", size: { h: 48, w: 48, d: 0.75 } },
  TROUGH: { id: "TROUGH", label: "Wiring Trough, 4 ft", description: "4\"x4\" Wiring Trough", size: { h: 4, w: 48, d: 4 } },
} as const;
