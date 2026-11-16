import type { SystemProduct } from "./products.ts";

/** LENS lockdown parts: docs/reference/lens-design.md (sections 5 and 8) and lens-demo-wall.md. */
export const LENS_PRODUCTS: readonly SystemProduct[] = [
  { id: "lens-ip", system: "lens", maker: "Eastern DataComm", model: "LENS IP", description: "LENS IP Head End Cabinet (Altronix-built, TED1 backplate)", source: "lens-design.md 5.1" },
  { id: "lens-2", system: "lens", maker: "Eastern DataComm", model: "LENS-2 Rev 3", description: "LENS-2 Controller Cabinet (LENS I, II, III packages)", source: "lens-design.md 2.1" },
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
