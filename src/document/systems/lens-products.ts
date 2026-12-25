import type { SystemProduct } from "./products.ts";

/** LENS lockdown parts: docs/reference/lens-design.md (sections 5 and 8) and lens-demo-wall.md. */
export const LENS_PRODUCTS: readonly SystemProduct[] = [
  { id: "lens-ip", system: "lens", maker: "Eastern DataComm", model: "LENS IP", description: "LENS IP Head End Cabinet (Altronix-built, TED1 backplate)", source: "lens-design.md 5.1" },
  { id: "lens-2", system: "lens", maker: "Eastern DataComm", model: "LENS-2 Rev 3", description: "LENS-2 Controller Cabinet (LENS I, II, III packages)", source: "lens-design.md 2.1" },
  // LENS-3 (KAL-670, Amity Orange, blind test 04). EDC's LENS-3 quote (Amity Regional SD 5 Solution Summary, 2025-05-27)
  // sells these by EDC's number only; no maker, model, size or terminal is published for any of them (lens.md, LENS-3).
  // The LENS-3 controller is the LENS-2 board (EDC's flowcharts call it the "LENS3 CONTROLLER", lens-design.md 7).
  { id: "lens-3", system: "lens", maker: "Eastern DataComm", model: "LENS-3", edcPart: "LENSBASE3A", description: "LENS-3 Controller with Wireless Notification Base Station", source: "Amity LENS-3 quote 2025-05-27: LENSBASE3A, LENS 3 Bundle (controller, wireless notification base station, Stopper station, ATS signboard and integrator)" },
  { id: "lensantext", system: "lens", maker: "Eastern DataComm", model: "LENSANTEXT", edcPart: "LENSANTEXT", description: "LENS-3 Large Antenna Assembly", source: "Amity LENS-3 quote 2025-05-27; NWR7 notes 2025-06-11 (\"LENS-3 Large Antenna Assembly\")" },
  { id: "lenswri1", system: "lens", maker: "Eastern DataComm", model: "LENSWRI1", edcPart: "LENSWRI1", description: "LENS-3 Indoor RF Receiver", source: "Amity LENS-3 quote 2025-05-27" },
  { id: "lenswro1", system: "lens", maker: "Eastern DataComm", model: "LENSWRO1", edcPart: "LENSWRO1", description: "LENS-3 Outdoor RF Receiver", source: "Amity LENS-3 quote 2025-05-27; Amity Orange survey legend \"LENS 3 Wireless Receiver (Pole)\"" },
  { id: "lenswrpag", system: "lens", maker: "Eastern DataComm", model: "LENSWRPAG", edcPart: "LENSWRPAG", description: "LENS-3 Indoor RF Receiver for Paging Integration", source: "Amity LENS-3 quote 2025-05-27" },
  { id: "lenssp1", system: "lens", maker: "Eastern DataComm", model: "LENSSP1", edcPart: "LENSSP1", description: "LENS-3 Small Solar Panel Charger", source: "Amity LENS-3 quote 2025-05-27" },
  { id: "lenssp3", system: "lens", maker: "Eastern DataComm", model: "LENSSP3", edcPart: "LENSSP3", description: "LENS-3 Large Solar Panel Charger", source: "Amity LENS-3 quote 2025-05-27; Amity Orange survey legend \"LENS 3 Pole Solar Panel\"" },
  { id: "lenshorn1", system: "lens", maker: "Eastern DataComm", model: "LENSHORN1", edcPart: "LENSHORN1", description: "LENS-3 Wireless Horn Speaker (Indoor/Outdoor)", source: "Amity LENS-3 quote 2025-05-27; Amity Orange survey legend \"LENS 3 Wireless Horn\"" },
  { id: "lens-exp", system: "lens", maker: "Eastern DataComm", model: "LENSEXP-2", edcPart: "LENSEXP-2", description: "LENS Expansion: Altronix AL1012ULXB and ACM8 in a BC400 box", source: "lens-design.md 5.1" },
  { id: "al400", system: "lens", maker: "Altronix", model: "AL400ULXB2", description: "Power Supply/Charger, set to 12 VDC", rating: 4, source: "lens-design.md 5.1, 8" },
  { id: "al1012", system: "lens", maker: "Altronix", model: "AL1012ULXB", description: "Power Supply/Charger, 12 VDC 10 A", rating: 10, source: "lens-demo-wall.md 1.1" },
  { id: "acm8", system: "lens", maker: "Altronix", model: "ACM8", description: "Access Power Controller, 8 Fused Outputs", rating: 2.5, source: "lens-design.md 7 T6 (2.5 A each, 10 A total)" },
  { id: "d1384", system: "lens", maker: "CZH-LABS", model: "D-1384", description: "Fuse Block, 6 Outputs, 3 A Fuses", rating: 3, source: "lens-design.md 5.1" },
  { id: "fusion", system: "lens", maker: "Singlewire", model: "InformaCast Fusion Server", description: "InformaCast Fusion Server (Appliance, its own AC adapter on the UPS)", source: "Singlewire regulatory page: IPTA-IFS, Level 6 AC-DC adapter, non-PoE LAN" },
  { id: "ip1522", system: "lens", maker: "AtlasIED", model: "IP-1522LR", description: "IP Logic/Relay Module, 2 Inputs, 2 Form C Relays", steadyA: 0.233, rating: 3, poeW: 15.4, source: "AtlasIED IED1522LR data sheet ATS007164: PoE and/or 9-28 VDC, 233 mA max" },
  { id: "k202", system: "lens", maker: "Viking", model: "K-202-DVA", description: "Two Input Voice Dialer (Backup Police Call)", steadyA: 0.5, source: "Viking K-202-DVA manual: 12 VDC 500 mA adapter (Viking publishes no lower draw)" },
  { id: "dna510", system: "lens", maker: "Viking", model: "DNA-510", description: "Mass Notification Announcer (LENS-2 PA Message, own 13.8 VAC adapter)", source: "Viking DNA-510 manual" },
  { id: "battery-9", system: "lens", maker: "", model: "12 V 9 Ah SLA", description: "12 VDC 9 Ah Sealed Lead-Acid Battery", rating: 9, source: "lens-demo-wall.md 1.3" },
  { id: "rect37", system: "lens", maker: "Tomar", model: "RECT-37", edcPart: "LENSRECT37B", description: "LED Strobe, Blue, with Bezel", steadyA: 0.79, flashA: 0.79, peakA: 1.53, source: "Tomar R37 Revolution single-color warning light (the LED lamp in the RECT-37 housing): 0.79 A flashing, 1.53 A max at 12.8 VDC" },
  { id: "rect16", system: "lens", maker: "Tomar", model: "RECT-16", edcPart: "LENSRECT16B", description: "LED Strobe, Blue (Small Halls)", steadyA: 0.76, source: "Tomar RECT-16: 0.76 A steady burn at 12 VDC" },
  { id: "ldb-ip", system: "lens", maker: "CyberData", model: "011049", edcPart: "LENSLD1", description: "SIP/PoE Lockdown Button under an STI Stopper Cover", poeW: 15.4, source: "lens-design.md 0.8" },
  { id: "ldb-wired", system: "lens", maker: "STI", model: "SS2400LD-EN", edcPart: "LENSLD1", description: "Stopper Lockdown Station, Blue, Key Reset, LED", steadyA: 0.03, estimate: "Stopper LED 0.03 A is a family typical", source: "lens-design.md 8" },
  { id: "duress-desk", system: "lens", maker: "Eastern DataComm", model: "LENSLD2", edcPart: "LENSLD2", description: "Discreet Alarm Wired Push Button (Under Desk)", source: "EDC access control calculator, Cape May PD (2026): LENSLD2, Discreet Alarm Wired Push Buttons; maker and model not published" },
  { id: "bb2", system: "lens", maker: "Saginaw", model: "SCE-8N604LP", edcPart: "LENSBE1", description: "Button Box, 2 Buttons (Strobes On, Reset)", source: "lens-demo-wall.md 1.5; LENSBE1 by EDC's naming (LENSBE3 is 3 buttons plus Reset) and its use on jobs 131 and 163" },
  { id: "bb4", system: "lens", maker: "Saginaw", model: "SCE-10N804LP", edcPart: "LENSBE3", description: "Button Box, 4 Buttons (Evacuate, Shelter, Strobes On, Reset)", source: "lens-design.md 5.1" },
  { id: "rss", system: "lens", maker: "", model: "", description: "Remote Status and Reset Station (Green Lamp, Red Lamp, Reset Key)", source: "lens-design.md 3" },
  { id: "ats", system: "lens", maker: "American Time", model: "EverAlert 22 in Display", edcPart: "LENSEADV3", description: "ATS Signboard (Wi-Fi, 120 VAC)", source: "lens-design.md 0.4" },
  { id: "ats-int", system: "lens", maker: "American Time", model: "EverAlert Integrator", edcPart: "LENSEAIV3", description: "ATS EverAlert Integrator (Contact In, own 9 VDC Adapter)", rating: 1, source: "EverAlert Integrator quick start: 9 VDC wall plug; output relay 1 A" },
];

/**
 * The LENS-3 wireless Blocks and the EDC parts each can be (Amity LENS-3 quote, 2025-05-27). One part is the Block's
 * own; with more than one, the Device's Model picks it, as the quote sells indoor, outdoor and paging receivers.
 */
export const LENS3_BLOCK_PARTS: Readonly<Record<string, readonly string[]>> = {
  "block-lens3-wr": ["lenswri1", "lenswro1", "lenswrpag"],
  "block-lens3-horn": ["lenshorn1"],
  "block-lens3-solar": ["lenssp1", "lenssp3"],
  "block-lens3-ant": ["lensantext"],
};
