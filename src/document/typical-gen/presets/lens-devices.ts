import type { PartSpec, Terminal } from "../types.ts";
import { backBox } from "./av-parts.ts";

/**
 * LENS field devices (family X). Sources: docs/reference/lens-design.md 0, 4, 7
 * and lens-demo-wall.md 1.5, 2.6.
 * - Tomar RECT-37 / RECT-16 LED strobe, blue: flying leads red (+), black (−),
 *   yellow (sync), blue (alternate pattern). 12 to 24 VDC.
 * - STI Stopper lockdown station: push contact (C, NO) and an LED pair.
 * - CyberData 011049 SIP/PoE panic button, 4.53 in square, under an STI cover.
 * - Saginaw SCE-8N604LP (8 x 6 x 4 in) and SCE-10N804LP (10 x 8 x 4 in) button boxes.
 *   EDC's parts: LENSBE3 is "3 buttons plus Reset" (the 4-button box), so LENSBE1, one button plus
 *   Reset, is the 2-button box (Great Meadows legend, hub job 163 gap 1; Lavallette's calculator BE1, job 131).
 * Heights are Plot's defaults (no code sets them): buttons and boxes 48 in AFF
 * to center (the reach limit), interior strobes 8'-0", exterior strobes 10'-0"
 * over the entrance.
 */

const LEADS: Terminal[] = [
  { name: "+", text: "", lead: "Red (+)", role: "power+" },
  { name: "-", text: "", lead: "Black (−)", role: "power-" },
  { name: "SYNC", text: "", lead: "Yellow (Sync)", role: "signal" },
  { name: "PAT", text: "", lead: "Blue (Pattern)", role: "signal" },
];

/** A blue LED strobe. Exterior strobes carry a bezel and sit over the entrance. */
export function strobe(exterior: boolean, small = false): PartSpec {
  const model = small ? "RECT-16" : "RECT-37";
  return {
    id: "STB", kind: "strobe", label: exterior ? "Exterior Strobe" : "Interior Strobe",
    nameLines: [exterior ? "Exterior Strobe" : "Interior Strobe", `(Tomar ${model}, Blue)`],
    keyText: `Tomar, LED Strobe, Blue${small ? "" : ", with Bezel"}, ${small ? "LENSRECT16B" : "LENSRECT37B"}`,
    productId: `Tomar ${model}`,
    size: small ? { w: 6, h: 2, d: 1.5 } : { w: 7, h: 3, d: 1.5 },
    mount: { heightIn: exterior ? 120 : 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
    drawMa: small ? 800 : 1000,
    terminals: LEADS, within: "SBX",
  };
}

export const STROBE_BOX = (exterior: boolean) => backBox("SBX", exterior ? "Weatherproof Box" : "Single Gang Box", exterior ? 120 : 96, { w: 4, h: 4, d: 2.125 }, exterior ? "weatherBox" : "backBox");

/** STI Stopper lockdown station, blue, key reset, LED. Size not published here; drawn 5 x 7 in. */
export const STOPPER: PartSpec = {
  id: "LDS", kind: "pushButton", label: "Lockdown Station", nameLines: ["Lockdown Station", "(STI Stopper, Blue, Key Reset)"],
  keyText: "STI, Stopper Lockdown Station, Blue, Key Reset, LED, LENSLD1", productId: "STI SS2400LD-EN",
  size: { w: 5, h: 7, d: 2.5 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  drawMa: 30,
  terminals: [
    { name: "C", text: "C", role: "relayC", contact: "Push" }, { name: "NO", text: "NO", role: "relayNO", contact: "Push" },
    { name: "LED+", text: "LED +", role: "power+", blockStart: true }, { name: "LED-", text: "LED −", role: "power-" },
  ],
  within: "LBX",
};

/** CyberData 011049 SIP/PoE panic button under an STI Stopper cover. */
export const IP_BUTTON: PartSpec = {
  id: "LDB", kind: "pushButton", label: "IP Lockdown Button", nameLines: ["IP Lockdown Button", "(CyberData 011049, STI Cover)"],
  keyText: "CyberData, SIP/PoE Lockdown Button under STI Stopper Cover, 011049", productId: "CyberData 011049",
  size: { w: 4.53, h: 4.53, d: 1.5 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  poe: { class: 0, watts: 15.4 },
  terminals: [{ name: "ETHERNET", text: "RJ45 (PoE)", jack: "rj45", role: "data" }],
  within: "LBX",
};

export const BUTTON_BOX_BACK = backBox("LBX", "Double Gang Box", 48, { w: 4, h: 4, d: 2.5 });

type Button = { readonly key: string; readonly words: string };
const BUTTONS_2: readonly Button[] = [{ key: "SO", words: "Strobes On" }, { key: "RS", words: "Reset" }];
const BUTTONS_4: readonly Button[] = [{ key: "EV", words: "Evacuate" }, { key: "SH", words: "Shelter in Place" }, ...BUTTONS_2];

/** A Saginaw button box: one momentary contact per button, commons jumpered in the box. */
export function buttonBox(four: boolean): PartSpec {
  const buttons = four ? BUTTONS_4 : BUTTONS_2;
  return {
    id: "BB", kind: "pushButton", label: four ? "Button Box (4 Buttons)" : "Button Box (2 Buttons)",
    nameLines: [four ? "Button Box: Evacuate, Shelter in Place," : "Button Box: Strobes On, Reset", four ? "Strobes On, Reset (Saginaw SCE-10N804LP)" : "(Saginaw SCE-8N604LP)"],
    keyText: four ? "Saginaw, NEMA 1 Box with 4 Momentary Buttons, SCE-10N804LP (LENSBE3)" : "Saginaw, NEMA 1 Box with 2 Momentary Buttons, SCE-8N604LP (LENSBE1)",
    productId: four ? "Saginaw SCE-10N804LP" : "Saginaw SCE-8N604LP",
    size: four ? { w: 10, h: 8, d: 4 } : { w: 8, h: 6, d: 4 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
    terminals: buttons.flatMap((b, i): Terminal[] => [
      { name: `${b.key} C`, text: `${b.words} C`, role: "relayC", contact: b.words, ...(i ? { blockStart: true } : {}) },
      { name: `${b.key} NO`, text: `${b.words} NO`, role: "relayNO", contact: b.words },
    ]).concat([{ name: "SPARE", text: "Spare", role: "signal", blockStart: true }]),
  };
}
