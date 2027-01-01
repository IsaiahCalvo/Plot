import type { PartSpec } from "./typical-gen/types.ts";

/**
 * HID card readers by part number: the words a typed swap gives them and the reader wire they ship talking (KAL-612
 * fixes 139, blind test 8 jobs 03 and 04).
 *
 * - Signo 20 and 20K are narrow mullion readers, 20K with a keypad; 40 and 40K are the wall switch size, 40K with a
 *   keypad. HID's order numbers lead with the model: 20KTKS-00-000000 is the Signo 20K ("Synercard SIGNO20K, Mullion W
 *   Keypad", distributor listing; HID Signo Reader Install Guide PLT-03704). Signo readers talk Wiegand or OSDP from the
 *   same reader, so Plot reads no wire from a Signo number.
 * - iCLASS SE and multiCLASS SE: R10/RP10 mullion, R15/RP15 narrow, R40/RP40 wall switch, RK40/RPK40 wall switch with
 *   keypad. Waterfowl's spec (17440 2.09, blind test 8 job 04) buys the RPK40 as a Wiegand reader, and the real set wires
 *   its RPK40 doors on Wiegand L5. These ship on Wiegand; OSDP needs HID's set-up card.
 *
 * Job 03 (Harrison): three swaps to "HID 20KTKS-00-000000" printed three different rows, one still "Multi-Technology
 * Mullion Card Reader" from the Schlage MT11 it replaced. Job 04 (Waterfowl): A1's OSDP reader swapped to an RPK40
 * gave no word that A1 still wires it on RS-485.
 */

export type ReaderWire = "osdp" | "wiegand";
export type ReaderModel = { readonly words: string; readonly wire: ReaderWire | null };

const SIGNO = /^(20|40)(K?)[A-Z]{0,2}KS(?:-[A-Z0-9]+)*$/i;
const ICLASS = /^(R|RP)(K?)(10|15|40)(?:-[A-Z0-9]+)*$/i;

/** The HID reader a typed name ("HID 20KTKS-00-000000", "HID RPK40", "Signo 40K") is, or null. */
export function hidReader(name: string): ReaderModel | null {
  const words = name.trim().split(/[\s,()]+/).filter(Boolean);
  if (!words.some((word) => /^(HID|Signo)$/i.test(word))) return null;
  for (let at = 0; at < words.length; at++) {
    const word = words[at]!;
    const signoNamed = /^Signo$/i.test(words[at - 1] ?? "") ? /^(20|40)K?$/i.exec(word) : null;
    const signo = signoNamed ?? SIGNO.exec(word);
    if (signo) {
      const keypad = /^\d\dK/i.test(signo[0]) ? " with Keypad" : "";
      const size = signo[0].slice(0, 2);
      const model = `Signo ${size}${keypad ? "K" : ""}`;
      return { words: size === "20" ? `${model} Mullion Card Reader${keypad}` : `${model} Card Reader${keypad}`, wire: null };
    }
    const se = ICLASS.exec(word);
    if (se) {
      const line = se[1]!.toUpperCase() === "RP" ? "Multiclass" : "iCLASS SE";
      const form = se[3] === "10" ? " Mullion" : se[3] === "15" ? " Narrow" : "";
      return { words: `${line}${form} Card Reader${se[2] ? " with Keypad" : ""}, Wiegand`, wire: "wiegand" };
    }
  }
  return null;
}

/**
 * The power words a typed HID reader brings from its maker, or null: HID's Signo reader family datasheet (PLT-04831)
 * gives "Operating Voltage 12V DC" for the Signo 20, 20K, 40 and 40K. A Signo swapped over a row that named "+24 VDC"
 * (SE-011's reader label) printed no voltage at all, and Issue failed "No voltage" on every A1 door (blind test set 10
 * job 01, round 4). iCLASS SE readers keep their row's words, so they bring none here.
 */
export function readerVolts(name: string): string | null {
  const known = hidReader(name);
  return known && known.words.startsWith("Signo ") ? "12 VDC" : null;
}

/** The wire a reader's own words name: "OSDP" or "Wiegand" typed in its row wins over its model; else its model's. */
export function namedReaderWire(text: string): ReaderWire | null {
  const osdp = /\bOSDP\b|\bRS-?485\b/i.test(text);
  const wiegand = /\bWiegand\b/i.test(text);
  if (osdp !== wiegand) return osdp ? "osdp" : "wiegand";
  if (osdp && wiegand) return null;
  return hidReader(text)?.wire ?? null;
}

/** The wire a drawn reader is landed for: RS-485 A and B, or Wiegand Data 0 and Data 1. */
export function drawnReaderWire(part: PartSpec): ReaderWire | null {
  const names = part.terminals.map((t) => `${t.name} ${t.text ?? ""}`).join(" ");
  if (/RS-?485/i.test(names)) return "osdp";
  if (/Data ?0\b/i.test(names) && /Data ?1\b/i.test(names)) return "wiegand";
  return null;
}

const WIRE_WORDS: Record<ReaderWire, string> = { osdp: "OSDP on RS-485", wiegand: "Wiegand" };

/**
 * The warning for a card reader named as a product that talks another wire than the drawing lands: null when they agree
 * or either is unknown. `code` is the Typical's code.
 */
export function readerWireMismatch(code: string, part: PartSpec, rowWords = ""): string | null {
  if (part.kind !== "cardReader") return null;
  const drawn = drawnReaderWire(part);
  const named = namedReaderWire(`${rowWords} ${part.keyText ?? ""} ${part.productId ?? ""}`.replace(/\(e\.g\.[^)]*\)/gi, ""));
  if (!drawn || !named || drawn === named) return null;
  const product = (part.productId ?? "the reader").replace(/\s*\(by others\)\s*$/i, "").trim();
  return `${code} wires its reader for ${WIRE_WORDS[drawn]}, but the ${product} talks ${WIRE_WORDS[named]}. Use a door Typical wired for ${WIRE_WORDS[named]}, or type the wire the reader is set to in its row.`;
}
