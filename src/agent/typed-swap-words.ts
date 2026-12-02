/**
 * Words for `typical swap-part --as "<maker> <part number>"`: the drawn part keeps its art and terminals, so only the
 * words that named the old product change. Blind test set 8 found three ways the old product stayed:
 * - job 04: Q23 swapped to "Pelco IMM12027-1EP" printed "Pelco, PNM-9080VQ, Multi-Sensor Fixed Dome Network Camera,
 *   IMM12027-1EP" (the old Hanwha model inside the words);
 * - job 03: A41's IX-DV swapped to an IX-DVF printed "Aiphone IX-DV, surface mount" (the IX-DVF is the flush one:
 *   Aiphone's IX-DV and IX-DVF differ only in how they mount);
 * - job 02: K2's 2N master swapped to a Grandstream GSC3570 kept "2N" in its heading and the 2N Access Commander note;
 * - job 04: A1's reader swapped by name lost "+24 VDC", so Issue asked for its voltage.
 */

const esc = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const squash = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Same rule as spec-facts' VOLTS: words that give a voltage. */
const VOLTS = /\d+(\.\d+)? ?v(dc|ac)?\b|\bv(dc|ac)\b|\bpoe\b|802\.3|\bbatter(y|ies)\b/i;

/** How the old product mounts: another model number often differs only in this (IX-DV surface, IX-DVF flush). */
const MOUNT = /^(?:surface|flush|semi-flush|recess(?:ed)?)(?:[ -]mount(?:ed)?)?$/i;

export interface OldProduct {
  readonly maker: string;
  readonly model: string;
}

/** Whether `text` names the old model (as a whole word, case and dashes aside). */
export function namesModel(text: string, model: string): boolean {
  if (!model.trim()) return false;
  if (new RegExp(`(^|[^A-Za-z0-9-])${esc(model.trim())}(?![A-Za-z0-9-])`, "i").test(text)) return true;
  const want = squash(model);
  return want.length >= 4 && text.split(/[\s,()]+/).some((word) => squash(word) === want);
}

function namesMaker(text: string, maker: string): boolean {
  return !!maker.trim() && new RegExp(`(^|[^A-Za-z0-9])${esc(maker.trim())}(?![A-Za-z0-9])`, "i").test(text);
}

/**
 * The row's words for the typed product: the old description less any bit that names the old maker or model or how
 * the old product mounts, plus the old product's voltage words when the drawing still powers it the same way and the
 * typed name gives none.
 */
export function typedDescription(description: string, old: OldProduct, oldName: string, newMaker: string, typed: string): string {
  const makerChanged = !!old.maker && old.maker.toLowerCase() !== newMaker.toLowerCase();
  const bits = description.split(",").map((bit) => bit.trim()).filter(Boolean);
  const kept = bits.filter((bit) => !namesModel(bit, old.model) && !MOUNT.test(bit) && !(makerChanged && bit.toLowerCase() === old.maker.toLowerCase()));
  const words = kept.join(", ");
  if (VOLTS.test(words) || VOLTS.test(typed)) return words;
  // "Card reader, SE-011 terminal strip (OSDP, +24 VDC)": the bit that gives the volts, alone.
  const volts = oldName.replace(/[()]/g, ",").split(",").map((bit) => bit.trim()).filter((bit) => VOLTS.test(bit) && !namesModel(bit, old.model));
  return [words, ...volts].filter(Boolean).join(", ");
}

/** A heading that names the old maker just before the new model names the new maker: "2N GSC3570" reads "Grandstream GSC3570". */
export function headingMaker(text: string, old: OldProduct, newMaker: string, now: string): string {
  if (!old.maker || !newMaker || old.maker.toLowerCase() === newMaker.toLowerCase() || !now) return text;
  return text.replace(new RegExp(`(^|[^A-Za-z0-9])${esc(old.maker)}(\\s+)(?=${esc(now)}(?![A-Za-z0-9]))`, "g"), `$1${newMaker}$2`);
}

/**
 * A Typical's notes after a typed swap: each sentence that names the old model goes (its guide's pages, its size, its
 * watts), and so does one that names the old maker when the maker changed and no other row is that maker ("Pair it
 * ... in 2N Access Commander"). A note left with nothing goes. Null when nothing changes.
 */
export function notesAfterTypedSwap(notes: readonly string[], old: OldProduct, newMaker: string, otherMakers: readonly string[]): string[] | null {
  const makerGone = !!old.maker && old.maker.toLowerCase() !== newMaker.toLowerCase() && !otherMakers.some((maker) => maker.toLowerCase() === old.maker.toLowerCase());
  const stale = (sentence: string): boolean => namesModel(sentence, old.model) || (makerGone && namesMaker(sentence, old.maker));
  const out: string[] = [];
  for (const note of notes) {
    // A sentence ends at a full stop after two letters or digits ("in. Keep"), never "1." or "e.g.".
    const sentences = note.split(/(?<=[A-Za-z0-9)\]]{2}\.)\s+(?=[A-Z])/);
    const left = sentences.filter((sentence) => !stale(sentence));
    if (left.length === sentences.length) out.push(note);
    else if (left.length && !/^\d+\.$/.test(left.join(" ").trim())) out.push(left.join(" "));
  }
  return out.length === notes.length && out.every((note, at) => note === notes[at]) ? null : out;
}
