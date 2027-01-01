import type { Block, Category, Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { typicalOf } from "./set-schedules/table.ts";
import { typicalName } from "./typical-checklist.ts";
import { typicalCode, type Typical } from "./typicals.ts";

/** Which Category and Block a device of another app is in this job (KAL-1005, KAL-1055): plain rules only, never a guess. */

/** What another app says of a device's Category. `was`: the one the file's app was given for it, when a person there picked another. */
export type SuiteLibrary = { readonly categoryEntryId?: string; readonly typeEntryId?: string; readonly categoryName?: string; readonly typeName?: string; readonly aliases?: readonly unknown[]; readonly was?: { readonly categoryName?: string; readonly typeName?: string } };
type LibraryItem = { readonly library?: SuiteLibrary };

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** A Category name with its case, spacing and plural set aside: "Network Drops" is "network drop". */
export function plainName(name: string): string {
  const words = name.trim().replace(/\s+/g, " ").toLowerCase();
  return /(ch|sh|x|ss)es$/.test(words) ? words.slice(0, -2) : /[^s]s$/.test(words) ? words.slice(0, -1) : words;
}

/** Everyday names for one thing, each as `plainName` writes it. A name finds only a Category this job has. */
const suiteCategoryNames: readonly (readonly string[])[] = [
  ["camera", "cam", "cctv", "cctv camera"],
  ["door", "card reader", "access control door"],
  ["data outlet", "data", "drop", "data drop", "network drop", "network outlet"],
  ["wap", "access point", "wireless access point", "wifi", "wi-fi", "wifi access point", "wi-fi access point"],
  ["intercom", "video intercom", "intercom station"],
  ["motion", "motion sensor", "motion detector", "pir"],
  ["button", "push button", "exit button"],
  ["acp", "access control panel", "access panel"],
  ["paging", "speaker", "paging speaker", "ceiling speaker", "pa speaker", "horn", "horn speaker", "paging horn", "ip speaker"],
];

/** The Category a suite item belongs to, and how it was found: by library id, by the same name, or by an everyday word for it. */
export function categoryMatch(document: PlotDocument, lib: { readonly categoryEntryId?: string; readonly categoryName?: string }): { readonly category: Category; readonly by: "id" | "name" | "word" } | undefined {
  const categories = document.stencil.categories;
  const id = clean(lib.categoryEntryId);
  const name = clean(lib.categoryName);
  const byId = id ? categories.find((one) => one.libraryEntryId === id) : undefined;
  if (byId) return { category: byId, by: "id" };
  if (!name) return undefined;
  const exact = categories.find((one) => one.name.trim() === name);
  if (exact) return { category: exact, by: "name" };
  const plain = plainName(name);
  const same = categories.filter((one) => plainName(one.name) === plain);
  if (same.length > 0) return same.length === 1 ? { category: same[0]!, by: "name" } : undefined;
  const words = suiteCategoryNames.find((names) => names.includes(plain));
  const near = words ? categories.filter((one) => words.includes(plainName(one.name))) : [];
  return near.length === 1 ? { category: near[0]!, by: "word" } : undefined;
}

/** Find the Category by library id, by name (case and a plural s aside), or by an everyday word for it. */
export function categoryForLibrary(document: PlotDocument, lib: { readonly categoryEntryId?: string; readonly categoryName?: string }): Category | undefined {
  return categoryMatch(document, lib)?.category;
}

/**
 * The plain Block a Category's items take when nothing else names one, by Plot's own ids for the Category and the Block.
 * A door that says no more is the Access Control Door (D): a row on the door schedule and a door in the count, with no
 * Typical yet. A Card reader brings the whole reader Typical with it, which a "Door contact only" door never asked for.
 */
export const plainBlocks: Readonly<Record<string, string>> = {
  cameras: "block-c",
  doors: "block-d",
  data: "block-do",
  paging: "block-spk",
};

/** A walk's Category that names one of those Blocks itself. */
const namedBlocks: Readonly<Record<string, string>> = {
  "card reader": "block-cr",
  horn: "block-hrn", "horn speaker": "block-hrn", "paging horn": "block-hrn",
  "ip speaker": "block-ips",
};

/** A Category's plain Block: the one the walk's own word for it names, else the one in the table, else its only Block. None when the job no longer has it there. */
export function plainBlockOf(document: PlotDocument, category: Category, word = ""): Block | undefined {
  const blocks = document.stencil.blocks.filter((one) => one.categoryId === category.id);
  return blocks.length === 1 ? blocks[0] : blocks.find((one) => one.id === namedBlocks[plainName(word)]) ?? blocks.find((one) => one.id === plainBlocks[category.id]);
}

/**
 * Find the Block by Category Type library id, then by the exact Type name within the resolved Category.
 * If the item has no Type, use the Category's only Block when it has one.
 */
export function blockForItem(document: PlotDocument, item: LibraryItem): Block | undefined {
  const lib = item.library ?? {};
  const blocks = document.stencil.blocks;
  const typeId = clean(lib.typeEntryId);
  const byId = typeId ? blocks.find((one) => one.libraryEntryId === typeId) : undefined;
  if (byId) return byId;
  const catId = clean(lib.categoryEntryId);
  const catName = clean(lib.categoryName);
  const category = categoryForLibrary(document, lib);
  if ((catId || catName) && !category) return undefined;
  const inCategory = category ? blocks.filter((one) => one.categoryId === category.id) : blocks;
  const typeName = clean(lib.typeName);
  if (typeName) return inCategory.find((one) => one.name.trim() === typeName);
  return category && inCategory.length === 1 ? inCategory[0] : undefined;
}

/**
 * The Typical a found Device names. Survey keeps each door type as a Category of its own, called by the Typical's code
 * and name ("A6 Verkada Door, Electric Strike"), so a door the field adds under it says its Typical that way. The
 * Block is the one this job's other Devices of that Typical have, else the one that starts with it.
 */
export function typicalForItem(document: PlotDocument, item: LibraryItem): { readonly typical: Typical; readonly block: Block } | undefined {
  const name = clean(item.library?.categoryName).toLowerCase();
  if (!name || clean(item.library?.typeName)) return undefined;
  const called = (typical: Typical): string[] => [`${typicalCode(typical)} ${typicalName(typical)}`, typicalName(typical)].map((one) => one.toLowerCase());
  const full = document.typicals.filter((one) => called(one)[0] === name);
  const found = full.length ? full : document.typicals.filter((one) => called(one)[1] === name);
  if (found.length !== 1) return undefined;
  const typical = found[0]!;
  const uses = new Map<string, number>();
  for (const device of document.devices) {
    if (typicalOf(document as never, device)?.id === typical.id) uses.set(device.blockId, (uses.get(device.blockId) ?? 0) + 1);
  }
  const used = [...uses].sort((a, b) => b[1] - a[1])[0]?.[0];
  const blocks = document.stencil.blocks;
  const block = blocks.find((one) => one.id === used) ?? blocks.find((one) => one.defaultTypicalId === typical.id);
  return block ? { typical, block } : undefined;
}

/** What another app calls a device's Category, with its Type. Blank when it says none. */
export const libraryWords = (library: Pick<SuiteLibrary, "categoryName" | "typeName"> | undefined): string => [clean(library?.categoryName), clean(library?.typeName)].filter(Boolean).join(", ");

/** The same words, but for case and a plural s. */
const sameWords = (a: string, b: string): boolean => plainName(a) === plainName(b);
const nameIn = (words: string): string => words.split(",")[0]!.trim();

/** A device this job has, as a file says it now. `was`: its Category the last time, when that is known. */
export type CameAgain = LibraryItem & { readonly device: Device; readonly was?: string };
/** A device with another Category now. No `blockId`: no Block here matches it. `mine`: the designer moved it to another Category since. */
export type CategoryChange = { readonly now: string; readonly blockId?: string; readonly typicalId?: string; readonly mine: boolean };

/**
 * The devices whose Category changed where they come from. A Category that only got a new name there changes nothing
 * here: its old name is on no device in the file any more, no device had the new one, and most of its devices have it.
 */
export function categoryChanges(document: PlotDocument, came: readonly CameAgain[]): { readonly changes: ReadonlyMap<string, CategoryChange>; /** Each new name, with the devices it is on and the Block most of them have. */ readonly renamed: ReadonlyMap<string, { readonly deviceIds: readonly string[]; readonly blockId: string }> } {
  const categoryOf = new Map(document.stencil.blocks.map((block) => [block.id, block.categoryId]));
  // A device from before Plot kept the Type is told by its Category alone.
  const known = came.flatMap((one) => {
    const was = clean(one.was) || (one.library?.was ? libraryWords(one.library.was) : "") || clean(one.device.walkCategory?.name);
    const now = libraryWords(one.library);
    return was && now ? [{ ...one, was, now, same: sameWords(was, now) || (!clean(one.was) && !one.library?.was && sameWords(was, nameIn(now))) }] : [];
  });
  const inUse = new Set(known.map((one) => plainName(one.now)));
  const had = new Set(known.map((one) => plainName(one.was)));
  const moved = new Map<string, Map<string, typeof known>>();
  for (const one of known.filter((each) => !each.same)) {
    const to = moved.get(plainName(one.was)) ?? new Map<string, typeof known>();
    to.set(plainName(one.now), [...(to.get(plainName(one.now)) ?? []), one]);
    moved.set(plainName(one.was), to);
  }
  const renamed = new Map<string, { deviceIds: string[]; blockId: string }>();
  const settled = new Set<string>();
  for (const [name, to] of moved) {
    const [first, next] = [...to].sort((a, b) => b[1].length - a[1].length);
    // One device alone tells nothing: it is offered, so the designer can look.
    if (inUse.has(name) || had.has(first![0]) || first![1].length < 2 || first![1].length === next?.[1].length) continue;
    const uses = new Map<string, number>();
    for (const { device } of first![1]) {
      settled.add(device.id);
      uses.set(device.blockId, (uses.get(device.blockId) ?? 0) + 1);
    }
    renamed.set(first![1][0]!.now, { deviceIds: first![1].map((one) => one.device.id), blockId: [...uses].sort((a, b) => b[1] - a[1])[0]![0] });
  }
  /** The Block most of the devices that have this Category here already stand as. */
  const blockLike = (now: string): Block | undefined => {
    const uses = new Map<string, number>();
    for (const one of known) if (one.same && sameWords(one.now, now) && (!one.device.walkCategory || one.device.walkCategory.categoryId === categoryOf.get(one.device.blockId))) uses.set(one.device.blockId, (uses.get(one.device.blockId) ?? 0) + 1);
    const most = renamed.get(now)?.blockId ?? [...uses].sort((a, b) => b[1] - a[1])[0]?.[0];
    return document.stencil.blocks.find((block) => block.id === most);
  };
  const changes = new Map<string, CategoryChange>();
  for (const { device, library, was, now, same } of known) {
    if (same || settled.has(device.id)) continue;
    const here = categoryOf.get(device.blockId);
    const from = device.walkCategory && sameWords(device.walkCategory.name, nameIn(was)) ? device.walkCategory.categoryId : categoryMatch(document, { categoryName: nameIn(was) })?.category.id;
    const mine = from !== undefined && from !== here;
    const names = [library!, ...(library?.aliases ?? []).map((alias) => ({ categoryName: clean(alias) }))];
    const exact = first(names, (lib) => (categoryMatch(document, lib)?.by === "word" ? undefined : blockForItem(document, { library: lib })));
    const typed = exact ? undefined : first(names, (lib) => typicalForItem(document, { library: lib }));
    const block = exact ?? typed?.block ?? blockLike(now) ?? first(names, (lib) => { const match = categoryMatch(document, lib); return match && plainBlockOf(document, match.category, clean(lib.categoryName)); });
    if (!block) { changes.set(device.id, { now, mine }); continue; }
    // Here already: the designer or an earlier file moved it.
    if (typed ? typicalOf(document as never, device)?.id === typed.typical.id : exact && library?.typeName ? device.blockId === block.id : here === block.categoryId) continue;
    changes.set(device.id, { now, blockId: block.id, ...(typed ? { typicalId: typed.typical.id } : {}), mine });
  }
  return { changes, renamed };
}

function first<A, B>(list: readonly A[], find: (one: A) => B | undefined): B | undefined {
  for (const one of list) { const found = find(one); if (found !== undefined) return found; }
  return undefined;
}
