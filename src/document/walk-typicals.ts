import type { Block, Stencil } from "./device.ts";
import { builtinTypicalsLibrary } from "./typicals-builtin.ts";
import { CATEGORY_KINDS } from "./typical-kinds.ts";
import { libraryIdOf, type TypicalsLibrary } from "./typicals-library.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO, type Typical, type TypicalKind } from "./typicals.ts";
import type { PlotAction } from "./model.ts";

/**
 * The Typical picked for each Category of a walk (KAL-1011). A walk says "Card reader" 12 times and never which door
 * type it is: the designer says it once in the review, and all 12 Devices take it. With no pick a Device follows its
 * Block's Typical, as a dropped one does.
 */

export type WalkTypicalChoice = {
  /** The Typical's library id, the same in every job, so a pick holds in the next job too. The job's own Typical has its own id. */
  readonly id: string;
  readonly label: string;
  /** The job has it already; the others come in from the library when picked. */
  readonly inJob?: true;
};

export type WalkTypicalRow = {
  readonly category: string;
  /** How many Devices of this Category come in. */
  readonly total: number;
  /** The Block they come in as, as the Blocks panel names it. */
  readonly block: string;
  readonly blockId: string;
  readonly choices: readonly WalkTypicalChoice[];
  /** The Block's own Typical, which no pick keeps. None for a Block without one. */
  readonly own?: string;
  readonly ownId?: string;
  readonly typicalId?: string;
  readonly typical?: string;
  /** Plot filled it in from an earlier import: the user has not picked it in this review. */
  readonly auto?: boolean;
};

type Host = { readonly stencil: Stencil; readonly typicals: readonly Typical[] };

const label = (typical: Typical): string => `${typicalCode(typical)}, ${typical.subtitle || TYPICAL_KIND_INFO[typical.kind].label}`;

let builtin: TypicalsLibrary | null = null;

/** Works out each Category's Typical as its Devices come in, and the step that copies the picked ones into the job. */
export function walkTypicals(host: Host, input: { readonly picks: Readonly<Record<string, string>>; readonly remembered: Readonly<Record<string, string>>; readonly library?: TypicalsLibrary }) {
  const library = input.library ?? (builtin ??= builtinTypicalsLibrary());
  const rows = new Map<string, { row: WalkTypicalRow; total: number; jobId?: string; blockId: string }>();
  const copies = new Map<string, { typical: Typical; id: string }>();
  const find = (id: string | null | undefined): Typical | undefined =>
    id ? host.typicals.find((one) => one.id === id || libraryIdOf(one) === id) ?? library.typicals.find((one) => libraryIdOf(one) === id) : undefined;
  const start = (category: string, block: Block, blockLabel: string) => {
    const own = find(block.defaultTypicalId);
    const kinds = new Set<TypicalKind>([...(CATEGORY_KINDS[block.categoryId ?? ""] ?? []), ...(own ? [own.kind] : [])]);
    // The Block's own is the first choice already, so it is not listed twice.
    const fits = (one: Typical): boolean => kinds.has(one.kind) && (!own || libraryIdOf(one) !== libraryIdOf(own));
    const mine = host.typicals.filter(fits).sort(compareTypicals);
    const ids = new Set(mine.map(libraryIdOf));
    const others = library.typicals.filter((one) => fits(one) && !ids.has(libraryIdOf(one))).sort(compareTypicals);
    const choices: WalkTypicalChoice[] = [...mine.map((one) => ({ id: libraryIdOf(one), label: label(one), inJob: true as const })), ...others.map((one) => ({ id: libraryIdOf(one), label: label(one) }))];
    const offered = (id: string | undefined) => (id && choices.some((one) => one.id === id) ? find(id) : undefined);
    const asked = input.picks[category];
    const picked = offered(asked ?? input.remembered[category]);
    let jobId = picked && host.typicals.find((one) => libraryIdOf(one) === libraryIdOf(picked))?.id;
    if (picked && !jobId) {
      const key = libraryIdOf(picked);
      const copy = copies.get(key) ?? { typical: picked, id: `typical-${crypto.randomUUID()}` };
      copies.set(key, copy);
      jobId = copy.id;
    }
    return {
      total: 0, blockId: block.id, ...(jobId ? { jobId } : {}),
      row: { category, total: 0, block: blockLabel, blockId: block.id, choices, ...(own ? { own: label(own), ownId: libraryIdOf(own) } : {}), ...(picked ? { typicalId: libraryIdOf(picked), typical: label(picked) } : {}), ...(picked && asked === undefined ? { auto: true } : {}) },
    };
  };
  return {
    /** Count one Device of this Category in, and give the Typical it takes. None when it follows its Block. */
    take(category: string, block: Block, blockLabel: string): string | undefined {
      const entry = rows.get(category) ?? start(category, block, blockLabel);
      rows.set(category, entry);
      entry.total += 1;
      return entry.blockId === block.id ? entry.jobId : undefined;
    },
    rows: (): WalkTypicalRow[] => [...rows.values()].filter((one) => one.row.choices.length > 0).map((one) => ({ ...one.row, total: one.total })),
    actions: (): PlotAction[] => {
      const list = [...copies.values()];
      return list.length ? [{ type: "copyLibraryTypicals", typicals: list.map((one) => one.typical), ids: list.map((one) => one.id), cableTypes: library.cableTypes }] : [];
    },
  };
}

export type WalkTypicals = ReturnType<typeof walkTypicals>;
