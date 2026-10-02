import type { Abbreviation, FrontMatter } from "./front-matter.ts";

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
  { code: "POE", meaning: "Power over Ethernet" },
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

const byCode = new Map(MASTER_ABBREVIATIONS.map((item) => [item.code, item]));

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
    const joined = text.replace(/\bCAT ?(5E|6A?)\b/gi, (_, kind: string) => `CAT${kind.toUpperCase()}`);
    for (const match of joined.matchAll(/\b[A-Z][A-Z0-9]*\b|(?<=[^A-Za-z]|^)[A-Z]+(?=\d)/g)) {
      tokens.add(match[0]);
      // "PTZ1" also counts as PTZ.
      const letters = /^[A-Z]+/.exec(match[0])?.[0];
      if (letters) tokens.add(letters);
    }
  }
  return tokens;
}

/**
 * The abbreviations a set prints: master codes found in its text, less the
 * ones he hid, plus his own codes. Sorted by code, as Schneider's list is.
 */
export function abbreviationsInSet(front: FrontMatter, texts: Iterable<string>): Abbreviation[] {
  const tokens = setTokens(texts);
  const hidden = new Set(front.abbreviationsHidden.map((code) => code.toUpperCase()));
  const own = new Set(front.abbreviations.map((item) => item.code.toUpperCase()));
  const used = MASTER_ABBREVIATIONS.filter((item) => tokens.has(item.code) && !hidden.has(item.code) && !own.has(item.code));
  return [...used, ...front.abbreviations].sort((a, b) => a.code.localeCompare(b.code));
}
