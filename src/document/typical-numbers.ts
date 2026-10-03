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

/**
 * The toast after Delete on a Typical. Devices that took it from their Block
 * lose it with no question asked, so say how many (bughunt 5):
 * "A1 deleted. 12 Devices that took it from their Block have no Typical now. Ctrl Z brings it back."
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
  return `${code} deleted. ${count === 1 ? "1 Device that took it from its Block has" : `${count} Devices that took it from their Block have`} no Typical now. Ctrl Z brings it back.`;
}
