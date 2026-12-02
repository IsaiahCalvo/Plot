import { ISTAR_G2_16, ISTAR_G2_8, ISTAR_SE_16, ISTAR_SE_8, ISTAR_ULTRA_16, ISTAR_ULTRA_8 } from "./catalog.ts";
import {
  AMAG_CAB3A, AMAG_CAB4A, AMAG_CAB5, ALTRONIX_TROVE, ALTRONIX_TROVE1_KIT, BATTERY_12AH, BATTERY_14AH, BATTERY_18AH, BATTERY_4AH, BATTERY_6AH, BATTERY_7AH, BRIVO_CHASSIS, BRIVO_CHASSIS_LARGE, ALTRONIX_TROVE_VERTX,
  IPRO_TROVE1_KIT, IPRO_TROVE1_KIT_4, IPRO_TROVE2_KIT, LSP_E8M,
  HOFFMAN_A48H36,
  type Battery, type Enclosure, type PanelFamily,
} from "./catalog.ts";

/**
 * The enclosures a panel can take by hand (`plot panel set --enclosure`), the ones Plot already
 * builds with. Manchester Phase 3 (ClickUp job 32 gap 7): EDC's calc buys a Trove 1 kit
 * (MC-T1MK1F4SMC) for the upper panel and a Trove 2 for the lower, and Plot had no way to pick.
 * South Amboy's calcs buy the 4-door Trove 1 kit (MC-T1MK1F4SQMC) and the Trove 2 kit (MC-T2MK7F8MC);
 * 550 Madison hangs Mercury boards in a Trove2M2; a LifeSafety Model puts them in the E8M2;
 * Bethlehem Township (hub job 128) takes Brivo's two chassis.
 */
export function enclosureChoices(family: PanelFamily): readonly Enclosure[] {
  if (family === "mercury") return [ALTRONIX_TROVE, ALTRONIX_TROVE1_KIT, LSP_E8M, HOFFMAN_A48H36];
  if (family === "ipro") return [IPRO_TROVE2_KIT, IPRO_TROVE1_KIT, IPRO_TROVE1_KIT_4, LSP_E8M, HOFFMAN_A48H36];
  if (family === "brivo") return [BRIVO_CHASSIS, BRIVO_CHASSIS_LARGE];
  if (family === "vertx") return [ALTRONIX_TROVE_VERTX];
  // Software House sells the iSTAR as kits: enclosure, GCM, ACMs, and on the Ultra SE its supply.
  if (family === "istar") return [ISTAR_SE_8, ISTAR_SE_16, ISTAR_G2_8, ISTAR_G2_16, ISTAR_ULTRA_8, ISTAR_ULTRA_16];
  // AMAG's M2150 cabinets (AMAG datasheet Feb 2026 p. 6); 550 Madison hangs all three (SEC-G01 to G04, p. 22 to 25).
  if (family === "amag") return [AMAG_CAB3A, AMAG_CAB4A, AMAG_CAB5];
  return [];
}

/** The Trove1 kits: their own eFlow4NB powers the boards and up to four locks (catalog.ts TROVE1_SUPPLY). */
export function isTrove1Kit(enclosure: Enclosure | null | undefined): boolean {
  return enclosure === ALTRONIX_TROVE1_KIT || enclosure === IPRO_TROVE1_KIT || enclosure === IPRO_TROVE1_KIT_4;
}

const plain = (text: string): string => text.toUpperCase().replace(/^(ALTRONIX|LIFESAFETY POWER|LIFE SAFETY POWER|LSP|I-PRO|MERCURY|BRIVO|AMAG|SOFTWARE HOUSE|NVENT HOFFMAN|NVENT|HOFFMAN)\s+/, "").replace(/[\s_-]/g, "");

/** "Trove1", "Trove 1", "T1MK1F4", "MC-T1MK1F4SMC" and "trove2m2" each name one choice; null when none fits. */
export function enclosureByModel(family: PanelFamily, text: string): Enclosure | null {
  const want = plain(text);
  if (!want) return null;
  const choices = enclosureChoices(family);
  const hit = choices.find((one) => plain(one.model) === want || plain(one.model).replace(/^M[CN]/, "") === want);
  if (hit) return hit;
  // A Trove word alone names the family's plain kit: the one-board Trove 1 and the Trove 2.
  if (/^TROVE1(KIT)?$/.test(want)) return choices.find((one) => one === ALTRONIX_TROVE1_KIT || one === IPRO_TROVE1_KIT) ?? null;
  if (/^TROVE1(4|4DOOR)(KIT)?$/.test(want)) return choices.find((one) => one === IPRO_TROVE1_KIT_4) ?? null;
  if (/^TROVE2(KIT)?$/.test(want)) return choices.find((one) => one === ALTRONIX_TROVE || one === IPRO_TROVE2_KIT) ?? null;
  return null;
}

/** "MC-T1MK1F4SMC (Trove1 kit)": the words a choice is listed by. */
export function enclosureWords(enclosure: Enclosure): string {
  return `${enclosure.model} (${enclosure.description})`;
}

const KNOWN_BATTERIES: readonly Battery[] = [BATTERY_4AH, BATTERY_18AH, BATTERY_7AH, BATTERY_14AH];

/**
 * His battery words as a battery: a model Plot knows ("ACC-BAT-4AH", "BT126"), else the volts and amp hours he
 * typed with an optional maker and part ("12V 5Ah", "Power-Sonic PS-1250 12V 5Ah"). Alpine Learning (job 31 gap 11):
 * EDC buys its own 12 V 5 Ah for each AC42, not Verkada's ACC-BAT-4AH; Manchester Phase 3 (job 32 gap 8): the calc
 * buys three 12 V 6 Ah, maker to be confirmed. Null when the words give no volts and amp hours.
 */
export function batteryOf(text: string): Battery | null {
  const words = text.trim();
  if (!words) return null;
  const squash = words.toUpperCase().replace(/[\s_-]/g, "");
  const known = KNOWN_BATTERIES.find((one) => one.model.toUpperCase().replace(/[\s_-]/g, "") === squash);
  if (known) return { ...known };
  const volts = /(\d+(?:\.\d+)?)\s*V(?:DC)?\b/i.exec(words);
  const ah = /(\d+(?:\.\d+)?)\s*AH\b/i.exec(words);
  if (!volts || !ah) return null;
  const v = Number(volts[1]);
  const a = Number(ah[1]);
  if (!(v > 0) || !(a > 0)) return null;
  const rest = words.replace(volts[0], " ").replace(ah[0], " ").replace(/[,]/g, " ").trim().split(/\s+/).filter(Boolean);
  const maker = rest.length > 1 ? rest[0]! : "";
  const model = rest.length > 1 ? rest.slice(1).join(" ") : (rest[0] ?? "");
  const size = a <= 6 ? BATTERY_6AH : a <= 12 ? BATTERY_12AH : BATTERY_14AH;
  return { maker, description: `Battery, ${v} V ${a} Ah, sealed lead acid`, model, h: size.h, w: size.w, volts: v, ah: a };
}
