import { defaultStencil } from "./device.ts";
import { applyLayerAction } from "./layer-actions.ts";
import { isBuiltinLayer } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { libraryCopyEdited, swapCodeRefs } from "./typical-numbers.ts";
import { typicalCode } from "./typicals.ts";

/**
 * AutoCAD's PURGE, in Plot's words: what a job collects that nothing uses. Blocks in the job's
 * Template no Device is, Categories left with no Block, Typicals no Device or Block takes, Layers
 * he made with nothing on them on any Page, and saved Layer sets that name only deleted Layers.
 * Named in the CADCraft and Open CAD Studio studies (plot-cad-study); no code is ported.
 *
 * It keeps whatever the job still points at. Each check searches the whole job for the item's
 * id, leaving out only the item's own entry and pure view state (a Page's show and lock, a saved
 * Layer set), so a Device, Schedule, Riser, Keynote, title block or Template that names it keeps
 * it, including parts of the job added after this was written. A Typical is also kept when a
 * note names its code ("Type A3", {sheet:typical:A3}). Plot's built-in Layers, Blocks and
 * Categories always stay, and pinned Typicals print anyway. Only the job changes: the libraries
 * outside it are never touched.
 */

export const PURGE_KINDS = ["blocks", "categories", "typicals", "layers", "layerSets"] as const;
export type PurgeKind = (typeof PURGE_KINDS)[number];

/** One thing nothing uses. `risky` says why it starts unticked: his own work, or a library link. */
export type PurgeItem = { readonly kind: PurgeKind; readonly id: string; readonly name: string; readonly risky?: string };
export type PurgePick = { readonly kind: PurgeKind; readonly id: string };
export type PurgeAction = { readonly type: "purgeUnused"; readonly items: readonly PurgePick[] };

export const PURGE_ACTION_TYPES = ["purgeUnused"] as const;

export class PurgeError extends Error {
  readonly name = "PurgeError";
}

export function isPurgeAction(action: { readonly type: string }): action is PurgeAction {
  return action.type === "purgeUnused";
}

export const PURGE_WORDS: Readonly<Record<PurgeKind, { readonly one: string; readonly many: string }>> = {
  blocks: { one: "Block", many: "Blocks" },
  categories: { one: "Category", many: "Categories" },
  typicals: { one: "Typical", many: "Typicals" },
  layers: { one: "Layer", many: "Layers" },
  layerSets: { one: "Layer set", many: "Layer sets" },
};

function omit(value: object, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...value };
  for (const key of keys) delete out[key];
  return out;
}

const escapeRe = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whether `text` names `id`. A word-like id ("network") must be a whole JSON string, so a
 * Description that says "network" does not keep that Category; any other id ("block-spk",
 * "layer-<uuid>") counts wherever it stands alone, in a value, a key or a path.
 */
export function namesId(text: string, id: string): boolean {
  if (!id || !text.includes(id)) return false;
  if (/^[A-Za-z0-9]+$/.test(id)) return text.includes(JSON.stringify(id));
  return new RegExp(`(?<![A-Za-z0-9_-])${escapeRe(id)}(?![A-Za-z0-9_-])`).test(text);
}

/**
 * An issued revision's snapshot of the set (each Device's spot, Block and Typical; each Typical's look) is a record of
 * what was sent, not a use: it only tells the next revision what to cloud. 550 Madison (blind test set 6, job 04 bug 7)
 * moved every Device off B1, B2, A5, A6, N1 and Q1 after Revision 0, and job purge said "Nothing to clean up" because
 * Revision 0's marks still named them.
 */
const ISSUE_SNAPSHOTS = ["deviceMarks", "typicalMarks", "planMarks", "setMark"];

/** The job as text with the `drop` keys left out, and the Template swapped for `stencil` when given. */
function jobText(doc: PlotDocument, drop: readonly string[], stencil?: object): string {
  const issues = drop.includes("issues") ? undefined : doc.issues?.map((issue) => omit(issue, ISSUE_SNAPSHOTS));
  return JSON.stringify({ ...omit(doc, drop), ...(issues ? { issues } : {}), ...(stencil ? { stencil } : {}) });
}

function unusedBlocks(doc: PlotDocument): PurgeItem[] {
  const builtin = new Set(defaultStencil().blocks.map((block) => block.id));
  const text = jobText(doc, ["symbolStyles"], omit(doc.stencil, ["blocks"]));
  return doc.stencil.blocks
    .filter((block) => !builtin.has(block.id) && !namesId(text, block.id))
    .map((block) => ({ kind: "blocks" as const, id: block.id, name: block.name, ...(block.libraryEntryId ? { risky: "Linked to the company library" } : {}) }));
}

function unusedCategories(doc: PlotDocument, blocks: readonly PurgeItem[]): PurgeItem[] {
  const builtin = new Set(defaultStencil().categories.map((category) => category.id));
  const spare = new Set(blocks.map((item) => item.id));
  const text = jobText(doc, ["stencil"]);
  return doc.stencil.categories
    .filter((category) => !builtin.has(category.id) && !namesId(text, category.id))
    .filter((category) => doc.stencil.blocks.every((block) => block.categoryId !== category.id || spare.has(block.id)))
    .map((category) => ({ kind: "categories" as const, id: category.id, name: category.name, ...(category.libraryEntryId ? { risky: "Linked to the company library" } : {}) }));
}

/** True when a note or another Typical names this code: "Type A3", "Typicals A1 and A3", {sheet:typical:A3}. */
function codeNamed(text: string, code: string): boolean {
  return text.includes(code) && swapCodeRefs(text, new Map([[code, "\u0000"]])) !== text;
}

/**
 * The Typicals a Block's default may let go of: an unedited copy of a library Typical, which Plot copies in again the
 * next time a Device of that Block goes down. Drinq Linq (blind test 2, job 04 bug 5): the fisheye Block's default kept
 * P1 after its Devices were deleted, so job purge said "Nothing to clean up" while typical show listed no Devices.
 */
function spareDefaults(doc: PlotDocument): Set<string> {
  return new Set((doc.typicals ?? []).filter((typical) => typical.library?.id && !typical.pinned && !libraryCopyEdited(typical)).map((typical) => typical.id));
}

/** The job with the Block defaults that point at a spare library copy left out. */
function withoutSpareDefaults(doc: PlotDocument, spare: ReadonlySet<string>): PlotDocument {
  if (!doc.stencil.blocks.some((block) => block.defaultTypicalId && spare.has(block.defaultTypicalId))) return doc;
  return { ...doc, stencil: { ...doc.stencil, blocks: doc.stencil.blocks.map((block) => (block.defaultTypicalId && spare.has(block.defaultTypicalId) ? omit(block, ["defaultTypicalId"]) : block)) } } as PlotDocument;
}

function unusedTypicals(doc: PlotDocument): PurgeItem[] {
  const typicals = doc.typicals ?? [];
  const text = jobText(withoutSpareDefaults(doc, spareDefaults(doc)), ["typicals"]);
  const own = typicals.map((item) => JSON.stringify(item));
  return typicals.flatMap((typical, index) => {
    if (typical.pinned || namesId(text, typical.id)) return [];
    const code = typicalCode(typical);
    const others = own.filter((_, at) => at !== index);
    if (others.some((item) => namesId(item, typical.id)) || codeNamed(text, code) || others.some((item) => codeNamed(item, code))) return [];
    const mine = !typical.library?.id ? "You made this Typical" : libraryCopyEdited(typical) ? "You changed this copy" : undefined;
    const title = typical.title.trim();
    return [{ kind: "typicals" as const, id: typical.id, name: title ? `${code} ${title}` : code, ...(mine ? { risky: mine } : {}) }];
  });
}

/** A Page's show, lock and Isolate are view state, so they never keep a Layer. */
function unusedLayers(doc: PlotDocument): PurgeItem[] {
  const sections = doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => omit(sheet, ["layerStates", "layerIsolation"])) }));
  const text = JSON.stringify({ ...omit(doc, ["layers", "layerSets", "sections"]), sections });
  return doc.layers
    .filter((layer) => !isBuiltinLayer(layer.id) && !namesId(text, layer.id))
    .map((layer) => ({ kind: "layers" as const, id: layer.id, name: layer.name }));
}

function unusedLayerSets(doc: PlotDocument): PurgeItem[] {
  const live = new Set(doc.layers.map((layer) => layer.id));
  const text = jobText(doc, ["layerSets"]);
  return (doc.layerSets ?? [])
    .filter((set) => set.layers.every((entry) => !live.has(entry.layerId)) && !namesId(text, set.id))
    .map((set) => ({ kind: "layerSets" as const, id: set.id, name: set.name }));
}

export type PurgeGroup = { readonly kind: PurgeKind; readonly items: readonly PurgeItem[] };

/** Everything nothing uses, by kind, in the dialog's order. Kinds with nothing in them are left out. */
export function purgeList(doc: PlotDocument): PurgeGroup[] {
  const blocks = unusedBlocks(doc);
  const found: Record<PurgeKind, PurgeItem[]> = {
    blocks,
    categories: unusedCategories(doc, blocks),
    typicals: unusedTypicals(doc),
    layers: unusedLayers(doc),
    layerSets: unusedLayerSets(doc),
  };
  return PURGE_KINDS.map((kind) => ({ kind, items: found[kind] })).filter((group) => group.items.length > 0);
}

/** What the dialog ticks to start: everything but the risky ones. */
export function defaultPurgePicks(groups: readonly PurgeGroup[]): PurgePick[] {
  return groups.flatMap((group) => group.items.filter((item) => !item.risky).map(({ kind, id }) => ({ kind, id })));
}

const keyOf = (pick: PurgePick): string => `${pick.kind}\u0000${pick.id}`;

/**
 * Take the picked things out of the job, as one step. Each pick is checked again against the
 * job as it is now; one that is in use or gone refuses the whole step. A Category goes only when
 * no Block is left in it, so keeping one of its Blocks keeps the Category too.
 */
export function purgeOn(doc: PlotDocument, picks: readonly PurgePick[]): Partial<PlotDocument> {
  if (picks.length === 0) return {};
  const listed = new Set(purgeList(doc).flatMap((group) => group.items.map(keyOf)));
  const kept = picks.filter((pick) => !listed.has(keyOf(pick)));
  if (kept.length > 0) {
    const word = PURGE_WORDS[kept[0]!.kind];
    throw new PurgeError(kept.length === 1 ? `That ${word.one} is in use or gone, so Plot keeps it` : `${kept.length} of those are in use or gone, so Plot keeps them`);
  }
  const ids = (kind: PurgeKind): Set<string> => new Set(picks.filter((pick) => pick.kind === kind).map((pick) => pick.id));
  const out: { -readonly [K in keyof PlotDocument]?: PlotDocument[K] } = {};
  const blocks = ids("blocks");
  const categories = ids("categories");
  if (blocks.size || categories.size) {
    const left = doc.stencil.blocks.filter((block) => !blocks.has(block.id));
    const cats = doc.stencil.categories.filter((category) => !categories.has(category.id) || left.some((block) => block.categoryId === category.id));
    out.stencil = { ...doc.stencil, blocks: left, categories: cats };
    if (doc.symbolStyles && Object.keys(doc.symbolStyles).some((id) => blocks.has(id))) {
      out.symbolStyles = Object.fromEntries(Object.entries(doc.symbolStyles).filter(([id]) => !blocks.has(id)));
    }
  }
  const typicals = ids("typicals");
  if (typicals.size) {
    out.typicals = (doc.typicals ?? []).filter((item) => !typicals.has(item.id));
    // A Block whose default was a purged library copy defaults to the library Typical again, as in a new job: the next
    // Device of that Block copies it in again.
    const stencil = out.stencil ?? doc.stencil;
    const library = new Map((doc.typicals ?? []).filter((item) => typicals.has(item.id)).map((item) => [item.id, item.library?.id]));
    if (stencil.blocks.some((block) => block.defaultTypicalId && typicals.has(block.defaultTypicalId))) {
      out.stencil = { ...stencil, blocks: stencil.blocks.map((block) => {
        if (!block.defaultTypicalId || !typicals.has(block.defaultTypicalId)) return block;
        const back = library.get(block.defaultTypicalId);
        return back ? { ...block, defaultTypicalId: back } : (omit(block, ["defaultTypicalId"]) as typeof block);
      }) };
    }
  }
  const sets = ids("layerSets");
  if (sets.size) out.layerSets = (doc.layerSets ?? []).filter((set) => !sets.has(set.id));
  // Layers go through the Layers panel's own delete, so every Page's show, lock and Isolate let go of them too.
  let host = { layers: doc.layers, devices: doc.devices, sections: doc.sections };
  for (const layerId of ids("layers")) host = { ...host, ...applyLayerAction(host, { type: "deleteLayer", layerId, moveTo: null }) };
  if (host.layers !== doc.layers) Object.assign(out, { layers: host.layers, sections: host.sections });
  return out;
}

/** "2 Blocks, 1 Layer": what a purge took, for the toast and the command line. */
export function purgeWords(picks: readonly PurgePick[], before: PlotDocument, after: PlotDocument): string {
  const gone = (kind: PurgeKind): number => {
    if (kind === "categories") return before.stencil.categories.length - after.stencil.categories.length;
    return picks.filter((pick) => pick.kind === kind).length;
  };
  return PURGE_KINDS.map((kind) => [kind, gone(kind)] as const)
    .filter(([, n]) => n > 0)
    .map(([kind, n]) => `${n} ${n === 1 ? PURGE_WORDS[kind].one : PURGE_WORDS[kind].many}`)
    .join(", ");
}
