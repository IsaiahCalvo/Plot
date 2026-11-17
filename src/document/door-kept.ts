import { deviceField, type Device } from "./device.ts";
import type { TypicalPart } from "./typicals.ts";

/**
 * What of a door stays on a retrofit: its reader, lock, contact or REX is existing and kept, and the new controller lands
 * it (KAL-693). EDC's answer for Lopatcong MS (blind test 01, System Surveyor layout 6/17/2025): "AC42 installed above
 * drop ceiling. Replacing existing controllers", "AC12 for the gym reader. With existing wiring", and the 7th wing door
 * keeps its exit device and gets a new reader. The same split runs through EDC's access retrofits: Norwood (hub job 113:
 * 14 doors keep reader, contact, lock and wiring on a new panel), Our Lady Star of the Sea (138: new AD34, existing strike,
 * contact and wiring), Hardyston (129: AD34 on the existing BEST lock), Berje (136: AC-5 keeps its lock), Somers Point
 * (148: "Existing strike, reused"), Alpine Learning (31 gap 6: "no existing, reused state for a part").
 *
 * The cable is said apart, with the same `--reuse-cable` a camera swap uses: its cables become their existing twins.
 * The Device's own Status stays New or Replace: no Phase field (Isaiah, Nov 15).
 */
export const KEPT_PARTS = ["reader", "lock", "contact", "rex"] as const;
export type KeptPart = (typeof KEPT_PARTS)[number];

/** How each kept part prints. */
export const KEPT_WORDS: { readonly [Key in KeptPart]: string } = { reader: "Reader", lock: "Lock", contact: "Contact", rex: "REX" };

const PART_WORDS: { readonly [Key in KeptPart]: RegExp } = {
  reader: /^(readers?|card readers?|intercoms?)$/,
  lock: /^(locks?|strikes?|maglocks?|exit devices?|hardware|lock hardware)$/,
  contact: /^(contacts?|door contacts?|dps|dpi|door position)$/,
  rex: /^(rex|rexes|request to exit|request-to-exit|exit buttons?|push buttons?|motions?)$/,
};

/** One typed word as a kept part, or null when it names none. */
function partOf(word: string): KeptPart | null {
  const want = word.trim().toLowerCase();
  return KEPT_PARTS.find((part) => PART_WORDS[part].test(want)) ?? null;
}

/** The words typed, split on commas, "and" and spaces between known words. */
function wordsOf(text: string): string[] {
  return text
    .split(/,|;|\band\b|\+/i)
    .map((word) => word.trim())
    .filter(Boolean);
}

const CLEAR = /^(none|no|new|off|clear|blank)$/i;
const ALL = /^(all|everything|all field gear|field gear)$/i;

/** "lock, contact, rex" read as "Lock, Contact, REX" in reader, lock, contact, REX order; blank for none or a word it cannot read. */
export function keptValue(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || CLEAR.test(trimmed)) return "";
  const parts = ALL.test(trimmed) ? [...KEPT_PARTS] : wordsOf(trimmed).map(partOf);
  if (parts.some((part) => part === null)) return "";
  return KEPT_PARTS.filter((part) => parts.includes(part)).map((part) => KEPT_WORDS[part]).join(", ");
}

/** Why the typed words are not a kept list, or null. */
export function keptProblem(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || CLEAR.test(trimmed) || ALL.test(trimmed)) return null;
  const bad = wordsOf(trimmed).filter((word) => partOf(word) === null);
  return bad.length ? `Kept takes reader, lock, contact and REX, split by commas, or all, or none. "${bad[0]}" is none of them.` : null;
}

/** The parts of this door that stay, read off its Kept field. */
export function keptParts(device: Pick<Device, "fields">): ReadonlySet<KeptPart> {
  const value = keptValue(deviceField(device, "kept"));
  return new Set(KEPT_PARTS.filter((part) => value.split(", ").includes(KEPT_WORDS[part])));
}

/** The door keeps its own reader (or intercom): the Device's own unit is existing, and the BOM lists it without buying it. */
export function keepsReader(device: Pick<Device, "fields">): boolean {
  return keptParts(device).has("reader");
}

/** What a door Typical's parts row is, for what a door keeps: its lock, contact, REX or box; null for anything else. */
export function doorPartRole(part: Pick<TypicalPart, "description" | "partNumber">): Exclude<KeptPart, "reader"> | "box" | null {
  // The row's own name, before its first comma, "with" or bracket: "Electrified Mortise Lock with REX Switch" is a lock,
  // "Door Position Switch, lock option DPS" is a contact.
  const head = part.description.split(/,|\(|\bwith\b/i)[0]!.trim();
  if (/\b(junction box|back ?box|j-?box)\b/i.test(head)) return "box";
  if (/\b(request[- ]to[- ]exit|REX|push button|exit button|motion sensor)\b/i.test(head)) return "rex";
  if (/\b(contact|door position|position switch|position sensor|DPS|DPI)\b/i.test(head)) return "contact";
  if (/\b(lock|maglock|strike|exit device|panic|latch|mullion|power transfer|transfer hinge|electrified hinge|door loop|exit trim)\b/i.test(head) || /^EPT-\d/i.test(part.partNumber.trim())) return "lock";
  return null;
}

/**
 * This door keeps this row of its Typical: the row is a lock, contact or REX the door keeps, or its junction box when the
 * door keeps its lock, contact and REX alike (the old box stays with them: Pinelands, hub job 161 gap 1 bought 47 boxes
 * for doors that kept everything but the reader). The reader is the Device's own unit, never a row here.
 */
export function keepsRow(device: Pick<Device, "fields">, part: Pick<TypicalPart, "description" | "partNumber">): boolean {
  const kept = keptParts(device);
  if (kept.size === 0) return false;
  const role = doorPartRole(part);
  if (role === "box") return kept.has("lock") && kept.has("contact") && kept.has("rex");
  return role !== null && kept.has(role);
}

/** "Lock, contact and REX": the kept parts as a sentence names them. */
export function keptSentence(device: Pick<Device, "fields">): string {
  const words = KEPT_PARTS.filter((part) => keptParts(device).has(part)).map((part, index) => (index === 0 || part === "rex" ? KEPT_WORDS[part] : KEPT_WORDS[part].toLowerCase()));
  return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}
