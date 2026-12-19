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
  const words = otherLine(kept, old.model, typed).join(", ");
  if (VOLTS.test(words) || VOLTS.test(typed)) return words;
  // "Card reader, SE-011 terminal strip (OSDP, +24 VDC)": the bit that gives the volts, alone.
  const volts = oldName.replace(/[()]/g, ",").split(",").map((bit) => bit.trim()).filter((bit) => VOLTS.test(bit) && !namesModel(bit, old.model));
  return [words, ...new Set(volts)].filter(Boolean).join(", ");
}

/**
 * The words left when the typed model is another product line: "IX Series" names the old model's line (an IX-MV7-HB-L),
 * so on an Aiphone IS-IPMV it goes, and with it the old line's figures and features ("7 in Touchscreen, T-Coil Handset").
 * The kind of thing, its stand or mount, and its voltage stay (blind test 8 job 04: K3 read "IX Series Video Master
 * Station, 7 in Touchscreen, T-Coil Handset, Desk Stand, IS-IPMV"). Bits of a model in the same line (IX-DV to IX-DVF) stay.
 */
function otherLine(bits: readonly string[], oldModel: string, typed: string): string[] {
  const line = /^[A-Za-z]+/.exec(oldModel.trim())?.[0];
  const series = line ? new RegExp(`^${esc(line)} Series\\s+`, "i") : null;
  const newModel = typed.trim().split(/\s+/).find((word) => /\d|-/.test(word)) ?? typed.trim().split(/\s+/).pop() ?? "";
  if (!series || !bits.some((bit) => series.test(bit)) || newModel.toUpperCase().startsWith(`${line!.toUpperCase()}-`) || /^[A-Za-z]+/.exec(newModel)?.[0]?.toUpperCase() === line!.toUpperCase()) return [...bits];
  return bits.flatMap((bit, at) => {
    if (series.test(bit)) return [bit.replace(series, "")];
    return at === 0 || VOLTS.test(bit) || /\b(stand|mount(ed)?)\b/i.test(bit) ? [bit] : [];
  });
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
    // A numbered note whose first sentence goes keeps its number: "Aim it so ..." lost the "1." it stood under (set 9, job 03).
    else if (left.length && !/^\d+\.$/.test(left.join(" ").trim())) out.push(numbered(note, left.join(" ")));
  }
  return out.length === notes.length && out.every((note, at) => note === notes[at]) ? null : out;
}

/** "AT35A" as its letter and digit runs: ["AT", "35", "A"]. */
const runsOf = (model: string): string[] => model.trim().toUpperCase().match(/[A-Z]+|\d+/g) ?? [];

/**
 * The watts a model number gives, when the old and typed models differ only in that number: Bogen names its
 * attenuators and amplifiers by their watts (AT10A 10 W, AT35A 35 W, AT100A 100 W; TPU35B, TPU60B, TPU100B). V9's
 * AT35A swapped to an AT10A kept "35 W Speaker Line Attenuator" and "shall not exceed 35 W" (blind test 8 job 01).
 * Null when the two models are not one name with another number.
 */
export function modelWatts(oldModel: string, newModel: string): { from: string; to: string } | null {
  const a = runsOf(oldModel);
  const b = runsOf(newModel);
  if (a.length < 2 || a.length !== b.length) return null;
  const differ = a.flatMap((run, at) => (run === b[at] ? [] : [at]));
  if (differ.length !== 1 || !/^\d+$/.test(a[differ[0]!]!) || !/^\d+$/.test(b[differ[0]!]!)) return null;
  if (!a.some((run) => /^[A-Z]+$/.test(run))) return null;
  return { from: String(Number(a[differ[0]!])), to: String(Number(b[differ[0]!])) };
}

/** Words with the old model's watts ("35 W") as the typed model's ("10 W"); the same words when the models say none. */
export function withModelWatts(text: string, oldModel: string, newModel: string): string {
  const watts = modelWatts(oldModel, newModel);
  if (!watts) return text;
  return text.replace(new RegExp(`(?<![\\d./])${watts.from}(\\s?W)\\b`, "g"), `${watts.to}$1`);
}

/** `kept` under `note`'s own number ("1. "), when the note had one and `kept` lost it. */
function numbered(note: string, kept: string): string {
  const number = /^(\d+\.)\s/.exec(note.trim())?.[1];
  return number && !/^\d+\./.test(kept.trim()) ? `${number} ${kept.trim()}` : kept;
}
