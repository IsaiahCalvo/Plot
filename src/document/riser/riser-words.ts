import { namedFloor } from "../floor-label.ts";
import type { CableType } from "../cable-types.ts";
import { findCableType } from "../cable-types.ts";
import type { CableItem, CableSpec } from "../device-links.ts";

/** The riser's words: device kinds, tag ranges and cable counts, Schneider's way. */

const PLURALS: Readonly<Record<string, string>> = {
  C: "Cameras",
  D: "Doors",
  CR: "Card Readers",
  DC: "Door Contacts",
  MD: "Motion Detectors",
  PB: "Push Buttons",
  IC: "Intercoms",
  WAP: "Wireless Access Points",
  AP: "Wireless Access Points",
  SP: "Speakers",
  SPK: "Speakers",
  HS: "Horn Speakers",
  HRN: "Horn Speakers",
  IPS: "IP Speakers",
  CS: "Call Switches",
  ACP: "Access Control Panels",
  SW: "Switches",
  DO: "Data Outlets",
  LPR: "Plate Readers",
  // An IR illuminator on its own PoE run (KAL-612 fixes 173): "To IR Illuminators", never "To Cameras".
  IR: "IR Illuminators",
  // LENS (bughunt 2, finding 12): the buttons are not the LENS IP cabinet.
  LDB: "Lockdown Buttons",
  LDS: "Lockdown Buttons",
  "ST-E": "Exterior Strobes",
  "ST-I": "Interior Strobes",
  // The Verkada alarm (Mountainside gap 13): "To Alarm Expanders (Typ. of 14)", not "To Intrusion".
  BP: "Alarm Panels",
  BE: "Alarm Expanders",
  KP: "Alarm Keypads",
  SS: "Siren Strobes",
  DPC: "Door Contacts",
  MS: "Motion Sensors",
  WH: "Wireless Hubs",
  DB: "Panic Buttons",
};

/**
 * One of a kind reads singular, as Schneider's "To AOR Intercom (Typ. of 1):"
 * does: "Card Readers" gives "Card Reader", "Switches" gives "Switch",
 * "Doors with PIM" gives "Door with PIM" (UI audit 28).
 */
export function singularWord(plural: string): string {
  const [kind = "", rest = ""] = plural.split(/(?= with )/);
  return `${kind.replace(/(ch|sh|ss|x)es$/, "$1").replace(/([^s])s$/, "$1")}${rest}`;
}

/** "Cameras" for series C; else the Category's name, which is already plural. */
export function groupWord(seriesPrefix: string, categoryName: string): string {
  return PLURALS[seriesPrefix.toUpperCase()] ?? (categoryName.trim() || seriesPrefix || "Blocks");
}

export type TaggedDevice = { readonly name: string; readonly sequence: number };

/**
 * "C-4-01 thru C-4-04, C-4-08" (decision 6): runs of three or more collapse
 * to "thru"; gaps are listed.
 */
export function tagRange(devices: readonly TaggedDevice[]): string {
  const sorted = [...devices].sort((a, b) => a.sequence - b.sequence || a.name.localeCompare(b.name));
  const parts: string[] = [];
  let start = 0;
  for (let at = 1; at <= sorted.length; at += 1) {
    const run = at < sorted.length && sorted[at]!.sequence === sorted[at - 1]!.sequence + 1;
    if (run) continue;
    const first = sorted[start]!;
    const last = sorted[at - 1]!;
    const length = at - start;
    if (length >= 3) parts.push(`${first.name} thru ${last.name}`);
    else parts.push(...sorted.slice(start, at).map((item) => item.name));
    start = at;
  }
  return parts.join(", ");
}

/** A Device's own cable runs, one item per code. Empty for none, TBD and blank. */
export function specItems(spec: CableSpec | null | undefined): readonly CableItem[] {
  return spec?.kind === "list" ? spec.items : [];
}

/** "(4) A1", "(8) L, (8) D1": the runs on one branch line. */
export function cableCountText(items: readonly CableItem[], types: readonly CableType[]): string {
  return items.map((item) => `(${item.count}) ${findCableType(types, item.cableTypeId)?.code ?? "?"}`).join(", ");
}

/** What a branch says when its Devices have no cable code. */
export function missingCableText(kind: CableSpec["kind"] | undefined): string {
  if (kind === "none") return "No cable";
  if (kind === "tbd") return "Cable TBD";
  return "Cable not set";
}

/** Where the raised "st" or "th" sits in floorName's words ([0, 0] below grade: "Level P1" has none). */
export function floorSup(floor: number): [number, number] {
  const digits = String(floor).length;
  return floor < 0 || namedFloor(floor) ? [0, 0] : [digits, digits + 2];
}

/** Sum cable items by code, in first-seen order. */
export function addCables(into: CableItem[], items: readonly CableItem[], times = 1): CableItem[] {
  for (const item of items) {
    const at = into.findIndex((one) => one.cableTypeId === item.cableTypeId);
    if (at >= 0) into[at] = { cableTypeId: item.cableTypeId, count: into[at]!.count + item.count * times };
    else into.push({ cableTypeId: item.cableTypeId, count: item.count * times });
  }
  return into;
}

/** Floor names read off the job's plan Sheets, by `floorKey`: only the floors a plan names another way than Plot would. */
export type FloorNames = Readonly<Record<string, string>>;

export function floorKey(building: string, floor: number): string {
  return `${building.trim().toLowerCase()}|${floor}`;
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const NAMED: readonly [RegExp, string][] = [
  [/\bsub[- ]?cellar\b/i, "Sub Cellar"],
  // "Sub-Basement Plan" read "Basement" at the hyphen, so P2 and P1 both printed "Basement" (blind test set 8, job 02 bug B2).
  [/\bsub[- ]?basement\b/i, "Sub-Basement"],
  [/\bcellar\b/i, "Cellar"],
  [/\bbasement\b/i, "Basement"],
  [/\bground\b/i, "Ground Floor"],
  [/\blower level\b/i, "Lower Level"],
  [/\bupper level\b/i, "Upper Level"],
  [/\bmezzanine\b/i, "Mezzanine"],
  [/\bpenthouse\b/i, "Penthouse"],
  [/\broof\b/i, "Roof"],
];

/** A title over a Sheet of several floors: "Chandler Basement and Levels 1 and 2", "Basement & First Floor". */
const SEVERAL_FLOORS = /\b(?:floors|levels)\b|\b(?:cellar|basement|ground|mezzanine|penthouse|roof|floor|level)\b(?:\s+(?:floor|level))?\s*(?:,|\/|&|\+|and|thru|through|to)\s+(?:the\s+)?(?:\w+\s+(?:floor|level)|cellar|basement|ground|mezzanine|penthouse|roof)\b/i;

/** The floor a plan Sheet's title names ("First Floor Plan" is "1st Floor", "Ground Floor Plan" is "Ground Floor"), or null. */
export function planFloorName(title: string): string | null {
  // A Sheet of several floors names none of them: floor 1 of "Basement and Levels 1 and 2" printed "Basement" (KAL-973).
  if (SEVERAL_FLOORS.test(title)) return null;
  for (const [pattern, name] of NAMED) if (pattern.test(title)) return name;
  const word = new RegExp(`\\b(${ORDINALS.join("|")})\\s+(floor|level)\\b`, "i").exec(title);
  if (word) return floorName(ORDINALS.indexOf(word[1]!.toLowerCase()) + 1);
  const digit = /\b(\d{1,2})(st|nd|rd|th)\s+(floor|level)\b/i.exec(title);
  return digit ? floorName(Number(digit[1])) : null;
}

/**
 * Each floor's name as the job's plans print it (Avon's plans say Ground, First and Second where Plot counted
 * 1st, 2nd and 3rd): the name every plan Sheet of that building and floor agrees on, kept only where it differs
 * from Plot's own.
 */
export function planFloorNames(sheets: readonly { readonly name: string; readonly building?: string; readonly buildingFloor: number }[]): FloorNames {
  const found = new Map<string, Set<string>>();
  const plain = new Map<string, string>();
  for (const sheet of sheets) {
    const name = planFloorName(sheet.name);
    if (!name) continue;
    const key = floorKey(sheet.building ?? "", sheet.buildingFloor);
    found.set(key, (found.get(key) ?? new Set()).add(name));
    plain.set(key, floorName(sheet.buildingFloor));
  }
  const out: Record<string, string> = {};
  for (const [key, names] of found) if (names.size === 1 && !names.has(plain.get(key)!)) out[key] = [...names][0]!;
  // Two floors of one building never share a name: where the plans' words would give two floors one name, both keep Plot's.
  const building = (key: string): string => key.slice(0, key.lastIndexOf("|"));
  const taken = new Map<string, number>();
  for (const [key, name] of Object.entries(out)) taken.set(`${building(key)}|${name}`, (taken.get(`${building(key)}|${name}`) ?? 0) + 1);
  for (const [key, name] of Object.entries(out)) if ((taken.get(`${building(key)}|${name}`) ?? 0) > 1) delete out[key];
  return out;
}

/** A floor's name on the riser: the plans' own where they name it, else Plot's. */
export function floorNameIn(names: FloorNames | undefined, building: string, floor: number): string {
  return names?.[floorKey(building, floor)] ?? floorName(floor);
}

/** Where the raised "st" or "th" sits in a floor's name ([0, 0] when it has none). */
export function supOf(name: string): [number, number] {
  const hit = /^(\d+)(st|nd|rd|th)\b/.exec(name);
  return hit ? [hit[1]!.length, hit[1]!.length + 2] : [0, 0];
}

/** "4th Floor", "1st Floor", "Building B, 2nd Floor"; "Level P1" below grade. */
export function floorName(floor: number, building = ""): string {
  const named = namedFloor(floor);
  if (named) return building ? `${building}, ${named}` : named;
  if (floor < 0) return building ? `${building}, Level P${-floor}` : `Level P${-floor}`;
  const tens = floor % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[floor % 10] ?? "th";
  const name = `${floor}${suffix} Floor`;
  return building ? `${building}, ${name}` : name;
}
