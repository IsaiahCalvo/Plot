import type { Abbreviation, AbbreviationOrder, FrontMatter } from "./front-matter.ts";

/**
 * The company master list of abbreviations (front-of-set decision 11). The
 * Schneider rows are SE-011's Legend Page (SEC-A02) word for word; the EDC rows
 * cover the cameras, network and schools work Schneider's security sets lack.
 * A set prints only the codes it uses, plus his one-off codes for the job.
 */
export const MASTER_ABBREVIATIONS: readonly Abbreviation[] = [
  { code: "ACP", meaning: "Access Control Panel" },
  { code: "ACS", meaning: "Access Control System" },
  { code: "ADO", meaning: "Automatic Door Operator" },
  { code: "AEN", meaning: "Entrance ADA Push Plate / Actuator" },
  { code: "AEX", meaning: "Exit ADA Push Plate / Actuator" },
  { code: "AFF", meaning: "Above Finished Floor" },
  { code: "AP", meaning: "Wireless Access Point" },
  { code: "BATT", meaning: "Battery" },
  { code: "C", meaning: "Camera" },
  { code: "CAT6", meaning: "Category 6 Cable" },
  { code: "CAT6A", meaning: "Category 6A Cable" },
  { code: "CPS", meaning: "Controller Power Supply" },
  { code: "CR", meaning: "Card Reader" },
  { code: "D", meaning: "Access Control Door" },
  { code: "DC", meaning: "Door Contact (Door Position Switch)" },
  { code: "DEL", meaning: "Delayed Egress" },
  { code: "EML", meaning: "Electrified Mortise Lock" },
  { code: "EMAG", meaning: "Electromagnetic Lock" },
  { code: "ESL", meaning: "Electric Strike Lock" },
  { code: "FACP", meaning: "Fire Alarm Control Panel" },
  { code: "FSAF", meaning: "Fail Safe" },
  { code: "FSEC", meaning: "Fail Secure" },
  { code: "GB", meaning: "Glass Break Detector" },
  { code: "GND", meaning: "Earth Ground" },
  { code: "IC", meaning: "Intercom" },
  { code: "ICM", meaning: "Intercom Master Station" },
  { code: "IDF", meaning: "Intermediate Distribution Frame" },
  { code: "IN", meaning: "Input" },
  { code: "IP", meaning: "Internet Protocol" },
  { code: "JB", meaning: "Junction Box" },
  { code: "KS", meaning: "Keyswitch" },
  { code: "LA", meaning: "Local Alarm" },
  { code: "LAN", meaning: "Local Area Network" },
  { code: "LPR", meaning: "License Plate Recognition" },
  { code: "LPS", meaning: "Lock Power Supply" },
  { code: "MD", meaning: "Motion Detector" },
  { code: "MDF", meaning: "Main Distribution Frame" },
  { code: "NC", meaning: "Normally Closed Contact" },
  { code: "NO", meaning: "Normally Open Contact" },
  { code: "NTS", meaning: "Not to Scale" },
  { code: "NVR", meaning: "Network Video Recorder" },
  { code: "OSDP", meaning: "Open Supervised Device Protocol" },
  { code: "OUT", meaning: "Output" },
  { code: "PB", meaning: "Push Button" },
  { code: "PIR", meaning: "Passive Infrared Detector" },
  { code: "PoE", meaning: "Power over Ethernet" },
  { code: "PP", meaning: "Patch Panel" },
  { code: "PS", meaning: "Power Supply" },
  { code: "PTZ", meaning: "Pan, Tilt, Zoom Camera" },
  { code: "REX", meaning: "Request to Exit" },
  { code: "SW", meaning: "Network Switch" },
  { code: "TBD", meaning: "To Be Determined" },
  { code: "TMP", meaning: "Tamper Switch" },
  { code: "TS", meaning: "Turnstile" },
  { code: "TYP", meaning: "Typical" },
  { code: "UPS", meaning: "Uninterruptible Power Supply" },
  { code: "VLAN", meaning: "Virtual Local Area Network" },
  { code: "VMS", meaning: "Video Management System" },
  { code: "WAN", meaning: "Wide Area Network" },
  { code: "WAP", meaning: "Wireless Access Point" },
  { code: "WG", meaning: "Wireless Gateway" },
];

const byCode = new Map(MASTER_ABBREVIATIONS.map((item) => [item.code.toUpperCase(), item]));

/** The master meaning of a code, or "" when the list has none. Case does not matter. */
export function abbreviationMeaning(code: string): string {
  return byCode.get(code.trim().toUpperCase())?.meaning ?? "";
}

/**
 * Every code-like token in the set's text: words written in capitals, the way
 * codes are typed (C-1-01 gives C, "CAT 6A" gives CAT6A). Lower-case English
 * ("in", "no", "out") never counts, so a note does not pull in IN or NO.
 */
export function setTokens(texts: Iterable<string>): Set<string> {
  const tokens = new Set<string>();
  for (const text of texts) {
    const joined = joinCodes(text);
    for (const match of joined.matchAll(/\b[A-Z][A-Z0-9]*\b|(?<=[^A-Za-z]|^)[A-Z]+(?=\d)/g)) {
      // A single letter before a number (C3, M2, L6) is a Typical or a cable, not a code: "Types C3 and C4"
      // listed C Camera on a job with no camera (Avon gap 12). A tag's own letter (C-1-01) still counts.
      if (/^[A-Z]\d/.test(match[0])) continue;
      tokens.add(match[0]);
      // "PTZ1" also counts as PTZ.
      const letters = /^[A-Z]+/.exec(match[0])?.[0];
      if (letters) tokens.add(letters);
    }
  }
  return tokens;
}

/**
 * Capitals that are not the master list's codes: "AC/DC" is a power tap, not a Door Contact; "512 GB" is
 * storage, not a Glass Break Detector; "CR Camera" is Verkada's CR line, not a Card Reader. All three
 * listed on Cape May Public Works, a one-camera job (look pass 5).
 */
function notCodes(text: string): string {
  return text.replace(/\bAC\/DC\b/g, " ").replace(/(\d\s?)(?:GB|TB|MB)\b/g, "$1").replace(/\bCR(?=\d{2}|\s+(?:Series\s+)?Camera)/g, " ");
}

/** "CAT 6A" reads CAT6A; "PoE" reads POE, the one code written in mixed case. */
function joinCodes(text: string): string {
  return notCodes(text).replace(/\bCAT ?(5E|6A?)\b/gi, (_, kind: string) => `CAT${kind.toUpperCase()}`).replace(/\bPoE\b/g, "POE");
}

/**
 * The codes in the words the drawn pages print (set-printed-words.ts): whole
 * capital words, and the letters of a name like LPS1 or UPS-1. A single letter
 * before a number (D0, C6, A1) is a wire, port or Typical, not a code, and
 * a model number (AP-635, AP9562, SMX2000LVUS) is not one either.
 */
export function printedTokens(texts: Iterable<string>): Set<string> {
  const tokens = new Set<string>();
  for (const text of texts) {
    const words = joinCodes(text).replace(/\b[A-Z]+-?\d{3,}[A-Z0-9-]*/g, " ");
    for (const match of words.matchAll(/\b[A-Z][A-Z0-9]*\b/g)) {
      tokens.add(match[0]);
      const letters = /^[A-Z]+/.exec(match[0])![0];
      if (letters.length > 1) tokens.add(letters);
    }
  }
  return tokens;
}

/**
 * The kinds of Device a job has, as codes: a camera is C, a card reader CR, a door D, and every tag's own
 * letters (D-1-01 gives D). Built by the caller from the job's Devices (front-data.ts).
 */
export type DeviceKinds = ReadonlySet<string>;

/** Codes that name a kind of Device: listed only when the job has one, whatever the words say. */
const DEVICE_CODES = new Set(["C", "CR", "D"]);
/** Door hardware: listed only on a job with a door or card reader, the only Devices that carry it. */
const DOOR_CODES = new Set(["CR", "DC", "DEL", "EMAG", "EML", "ESL", "REX"]);

/**
 * A device code reads from the job's Devices, not from any capital word: Rahway (job 29 gap 10) listed C Camera,
 * CR Card Reader and ESL Electric Strike Lock with none of them, ESL from room "ESL 208"; Watchung (job 19 gap 8),
 * a paging job, listed C Camera and D Access Control Door from detail terminal letters.
 */
function kindAllows(code: string, kinds: DeviceKinds | undefined): boolean {
  if (!kinds) return true;
  const door = kinds.has("D") || kinds.has("CR");
  if (DEVICE_CODES.has(code) && kinds.has(code)) return true;
  if (DOOR_CODES.has(code)) return door;
  return !DEVICE_CODES.has(code);
}

/**
 * The abbreviations a set prints: master codes found in its text, less the
 * ones he hid, plus his own codes. Sorted by code, as Schneider's list is.
 * With `kinds`, a device code needs a Device of that kind (kindAllows).
 */
export function abbreviationsInSet(front: FrontMatter, texts: Iterable<string>, printed: Iterable<string> = [], kinds?: DeviceKinds): Abbreviation[] {
  const tokens = new Set([...setTokens(texts), ...printedTokens(printed)]);
  const hidden = new Set(front.abbreviationsHidden.map((code) => code.toUpperCase()));
  const own = new Set(front.abbreviations.map((item) => item.code.toUpperCase()));
  const used = MASTER_ABBREVIATIONS.filter((item) => {
    const code = item.code.toUpperCase();
    return tokens.has(code) && kindAllows(code, kinds) && !hidden.has(code) && !own.has(code);
  });
  // A code he took off stays off, his own meaning for it too.
  return [...used, ...front.abbreviations.filter((item) => !hidden.has(item.code.toUpperCase()))].sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * The list in the order he picked (Isaiah, 2026-10-21): A to Z unless he
 * picked Z to A or dragged codes into his own order. In his own order a code
 * he never placed (one the set picks up later) follows the placed ones, A to Z.
 */
export function orderAbbreviations(list: readonly Abbreviation[], order: AbbreviationOrder | undefined): Abbreviation[] {
  const az = [...list].sort((a, b) => a.code.localeCompare(b.code));
  if (!order) return az;
  if (order === "za") return az.reverse();
  const at = new Map(order.map((code, index) => [code.toUpperCase(), index]));
  const rank = (item: Abbreviation): number => at.get(item.code.toUpperCase()) ?? Infinity;
  // A stable sort keeps the unplaced ones A to Z.
  return az.sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}
