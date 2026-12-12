import { builtinTypicalsLibrary } from "./typicals-builtin.ts";
import { compareTypicals, typicalCode, type Typical } from "./typicals.ts";

/**
 * Typical numbers on a job (ruling 2026-10-03). A library Typical keeps its
 * library number when it comes into a job (CD53 is N14 in the library and on
 * the job), and keeps `library.id`, its link back to the library entry.
 * So a job that uses N1 and N14 skips N2 to N13. Issue says so and offers
 * "Renumber Typicals": every family closes up in one undo step (N1, N14,
 * N15 become N1, N2, N3), each Typical keeping its order and its link.
 *
 * Devices and Blocks point at a Typical's id, never its code, so renumbering
 * moves no Device. The systems that know a Typical by its library code (a
 * LENS strobe is X5, a paging station V14) read `libraryCodeOf`, so a
 * renumbered job still powers its strobes. Existing jobs keep their numbers
 * until he renumbers.
 */

let codes: ReadonlyMap<string, string> | null = null;

/** Library id -> library code ("lib-camera-n14" -> "N14"), the shipped library's. */
function libraryCodes(): ReadonlyMap<string, string> {
  codes ??= new Map(builtinTypicalsLibrary().typicals.map((item) => [item.library?.id ?? item.id, typicalCode(item)]));
  return codes;
}

/** The code this Typical has in the library: "N14" for a job's N2 copied from N14. Its own code when it has no library entry. */
export function libraryCodeOf(typical: Pick<Typical, "family" | "number" | "library">): string {
  const id = typical.library?.id;
  return (id ? libraryCodes().get(id) : undefined) ?? typicalCode(typical);
}

/** "library:V2" names the EDC library's V2 even when the job has its own V2 (New Hanover, hub job 107 gap 10). */
export const LIBRARY_CODE = /^\s*library\s*:\s*/i;

let sources: ReadonlyMap<string, Typical> | null = null;

/**
 * A job copy patched into another product is that library Typical no more: none of the library entry's model part
 * numbers is left on it (OneKey Highland, hub job 133 gap 3: J4 patched into the IXG tenant station and recoded J9
 * kept answering for J4, so `device set --typical J4` landed on J9 and `--from-library J4` refused).
 */
export function libraryCopyDrifted(typical: Pick<Typical, "library"> & Partial<Pick<Typical, "parts">>): boolean {
  const id = typical.library?.id;
  if (!id || !typical.parts) return false;
  sources ??= new Map(builtinTypicalsLibrary().typicals.map((item) => [item.library?.id ?? item.id, item]));
  const source = sources.get(id);
  const models = (rows: readonly { readonly partNumber: string }[]): Set<string> => new Set(rows.map((row) => row.partNumber.trim().toUpperCase()).filter((n) => /\d/.test(n)));
  const theirs = source ? models(source.parts) : new Set<string>();
  if (theirs.size === 0) return false;
  const mine = models(typical.parts);
  return mine.size > 0 && ![...theirs].some((n) => mine.has(n));
}

/** One Typical's drawn parts and cables as words, to tell a job copy edited from its library entry. */
function wiringOf(typical: Partial<Pick<Typical, "wiring">>): string {
  return JSON.stringify(typical.wiring ? [...typical.wiring.parts.map((part) => `${part.id}:${part.productId ?? ""}`), ...typical.wiring.cables.map((cable) => `${cable.id}:${cable.conductors.length}`)] : []);
}

type Row = Typical["parts"][number];
/**
 * A job row is still the library's when they match, or when the job row left maker and part number blank and the
 * library has since named them (Frankford, hub job 140 gap 6: the Verkada door contact went from TBD to GRI
 * 4460A); filling a TBD in the library is no edit of the copy.
 */
function sameRow(mine: Row, theirs: Row): boolean {
  if (mine.description !== theirs.description || (mine.qty ?? 1) !== (theirs.qty ?? 1) || !!mine.byOthers !== !!theirs.byOthers) return false;
  if (!mine.maker.trim() && !mine.partNumber.trim()) return true;
  return mine.maker === theirs.maker && mine.partNumber === theirs.partNumber;
}

/**
 * A job copy edited away from its library entry: its rows (part, maker, number, count) or its drawn parts and cables
 * are not the library's (Our Lady Star of the Sea, hub job 138 gap 3: A8 copied as A2 and edited, then
 * `device set --typical library:A8` landed on the edited A2 and `--from-library A8` refused). A copy of another
 * library version (his own saved one) is never called edited.
 */
export function libraryCopyEdited(typical: Pick<Typical, "library"> & Partial<Pick<Typical, "parts" | "wiring">>): boolean {
  const id = typical.library?.id;
  if (!id || !typical.parts) return false;
  sources ??= new Map(builtinTypicalsLibrary().typicals.map((item) => [item.library?.id ?? item.id, item]));
  const source = sources.get(id);
  if (!source || (typical.library?.version ?? 1) !== (source.library?.version ?? 1)) return false;
  const mine = typical.parts;
  if (mine.length !== source.parts.length || mine.some((row, i) => !sameRow(row, source.parts[i]!))) return true;
  return wiringOf(typical) !== wiringOf(source);
}

/** The library Typical a code names ("library:A8" or "A8"), from the shipped library. */
export function builtinOfCode(code: string): Typical | undefined {
  const want = code.replace(LIBRARY_CODE, "").trim().toUpperCase();
  return builtinTypicalsLibrary().typicals.find((item) => typicalCode(item).toUpperCase() === want);
}

/** The job's copy of a library Typical, by its library code; only a Typical that came from the library and is still it, unedited. */
export function jobCopyOfLibrary<T extends Pick<Typical, "family" | "number" | "library">>(typicals: readonly T[], code: string): T | undefined {
  const want = code.replace(LIBRARY_CODE, "").trim().toUpperCase();
  return typicals.find((t) => t.library?.id && libraryCodes().get(t.library.id)?.toUpperCase() === want && !libraryCopyDrifted(t as never) && !libraryCopyEdited(t as never));
}

export type TypicalGap = {
  readonly family: string;
  /** The codes now, in order: ["N1", "N14", "N15"]. */
  readonly codes: readonly string[];
  /** What Renumber Typicals makes them: ["N1", "N2", "N3"]. */
  readonly renumbered: readonly string[];
};

/** Each family whose numbers skip: not 1, 2, 3 in order. */
export function typicalGaps(typicals: readonly Typical[]): TypicalGap[] {
  const families = [...new Set(typicals.map((item) => item.family))].sort();
  return families.flatMap((family) => {
    const list = typicals.filter((item) => item.family === family).sort(compareTypicals);
    if (list.every((item, index) => item.number === index + 1)) return [];
    return [{ family, codes: list.map(typicalCode), renumbered: list.map((_, index) => `${family}${index + 1}`) }];
  });
}

/** "N Typicals skip numbers: N1, N14, N15. Renumber Typicals makes them N1, N2, N3." */
export function typicalGapText(gap: TypicalGap): string {
  return `${gap.family} Typicals skip numbers: ${gap.codes.join(", ")}. Renumber Typicals makes them ${gap.renumbered.join(", ")}.`;
}

/** The actions Renumber Typicals runs, one per family with a gap; the desk runs them as one undo step. */
export function renumberTypicalActions(typicals: readonly Typical[]): { readonly type: "renumberTypicals"; readonly family: string }[] {
  return typicalGaps(typicals).map((gap) => ({ type: "renumberTypicals", family: gap.family }));
}

/** "Type V11": how one Typical's words name another (V18's "To Zone 1 Speakers (Type V11)", C1's "Schlage AD-400, Type M4"). */
const TYPE_REF = /\b(Type|Typical) ([A-Z]{1,3}\d{1,3})\b/g;
/** "Types C3 and C4": a plural before a list of codes joined by commas and "and". */
const CODE_IN_LIST = "[A-Z]{1,3}\\d{1,3}";
// "Types V18 to V20", "Type V18 through V20", "Types V18–V20": a range is a list too (Linwood, hub job 112 gap 8).
const TYPE_LIST = new RegExp(`\\b(?:Types?|Typicals?) ${CODE_IN_LIST}(?:(?:,\\s*(?:and\\s+|&\\s*)?|\\s+(?:and|&|to|through|thru)\\s+|\\s*[–—-]\\s*)${CODE_IN_LIST})+\\b`, "g");
const CODE = new RegExp(`\\b${CODE_IN_LIST}\\b`, "g");
/** A note's live reference to a Typical's detail page: {sheet:typical:M10}. */
const LIVE_REF = /\{sheet:typical:([A-Z]{1,3}\d{1,3})\}/g;

/**
 * Words with every "Type N17", "Typical N17" and {sheet:typical:N17} moved to the code that Typical has
 * now (Camden gap 8, River Edge gap 15: renumbering M10 to M1 left B01's {sheet:typical:M10} naming no Sheet).
 */
export function swapCodeRefs(text: string, codes: ReadonlyMap<string, string>): string {
  return text
    // "Types C3 and C4", "Typicals A1, A2 and A3": every code in the list (Avon gap 10).
    .replace(TYPE_LIST, (list: string) => list.replace(CODE, (code: string) => codes.get(code) ?? code))
    .replace(TYPE_REF, (whole, word: string, code: string) => (codes.has(code) ? `${word} ${codes.get(code)}` : whole))
    .replace(LIVE_REF, (whole, code: string) => (codes.has(code) ? `{sheet:typical:${codes.get(code)}}` : whole));
}

/** Old code to new for every Typical whose code changed between two lists (by id). */
export function changedCodes(before: readonly Typical[], after: readonly Typical[]): Map<string, string> {
  const was = new Map(before.map((item) => [item.id, typicalCode(item)]));
  const out = new Map<string, string>();
  for (const item of after) {
    const old = was.get(item.id);
    if (old && old !== typicalCode(item)) out.set(old, typicalCode(item));
  }
  return out;
}

/**
 * The job's Typicals with every "Type V11" in their words and wiring moved to
 * the code it now has, after a renumber or a new code (bughunt 27): V18's
 * "To Zone 1 Speakers (Type V11)" read V11 on the detail and the Cable
 * Schedule after Renumber Typicals made the speaker V1. `codes` is old code to
 * new; a Typical with nothing to change is the same object.
 */
export function withTypeRefs(typicals: readonly Typical[], codes: ReadonlyMap<string, string>): Typical[] {
  const swap = (text: string): string => swapCodeRefs(text, codes);
  return typicals.map((typical) => {
    // Its words: title, subtitle, notes, operation and every word of its wiring.
    const { title, subtitle, notes, operation, wiring } = typical;
    const before = JSON.stringify({ title, subtitle, notes, operation, wiring });
    const after = swap(before);
    return after === before ? typical : { ...typical, ...(JSON.parse(after) as Pick<Typical, "title" | "subtitle" | "notes" | "operation" | "wiring">) };
  });
}

/**
 * The toast after Delete on a Typical. Devices that took it from their Block
 * lose it with no question asked, so say how many (bughunt 5):
 * "A1 deleted. 12 Blocks that took it from their library symbol have no Typical now. Ctrl Z brings it back."
 */
export function typicalDeletedWords(
  document: { readonly devices: readonly { readonly blockId: string; readonly typical?: { readonly override?: boolean } | null }[]; readonly stencil: { readonly blocks: readonly { readonly id: string; readonly defaultTypicalId?: string }[] } } | null,
  typical: Pick<Typical, "id" | "family" | "number">,
): string {
  const code = `${typical.family}${typical.number}`;
  if (!document) return `${code} deleted`;
  const blocks = new Set(document.stencil.blocks.filter((block) => block.defaultTypicalId === typical.id).map((block) => block.id));
  const count = document.devices.filter((device) => blocks.has(device.blockId) && !device.typical?.override).length;
  if (count === 0) return `${code} deleted`;
  return `${code} deleted. ${count === 1 ? "1 Block that took it from its library symbol has" : `${count} Blocks that took it from their library symbol have`} no Typical now. Ctrl Z brings it back.`;
}

/** The Sections with every Sheet's notes swapped to the new codes; the same array when nothing changes. */
export function sectionsWithTypicalRefs<S extends { readonly sheets: readonly { readonly notes: unknown }[] }>(sections: readonly S[], codes: ReadonlyMap<string, string>): readonly S[] {
  let touched = false;
  const out = sections.map((section) => {
    let mine = false;
    const sheets = section.sheets.map((sheet) => {
      if (!sheet.notes) return sheet;
      const before = JSON.stringify(sheet.notes);
      const after = swapCodeRefs(before, codes);
      if (after === before) return sheet;
      mine = true;
      return { ...sheet, notes: JSON.parse(after) as typeof sheet.notes };
    });
    if (!mine) return section;
    touched = true;
    return { ...section, sheets };
  });
  return touched ? out : sections;
}
