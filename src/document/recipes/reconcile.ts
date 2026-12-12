import type { Sheet } from "../sheet.ts";
import { isSetScheduleKind } from "../set-schedules/index.ts";
import { handWorkOf, plainPage, type PageWant } from "./generated.ts";

/**
 * One reconcile and one numbering rule for every page Plot draws (BUILD-PLAN
 * slice 7, generated-pages.md "One reconcile"). A recipe lists the pages it
 * wants by key; pages match by key, never by number, so a page keeps his
 * notes and typed title while the job changes around it. Numbers follow one
 * rule per Section: his own Sheets keep theirs, then Plot's pages take the
 * lowest free numbers, recipe by recipe in a fixed order, each recipe's pages
 * in its own order. A page whose key is gone goes, unless it holds his work:
 * then it stays at its number as a plain Sheet (generated-keep.ts).
 */

/** The fixed order of recipes inside a Section: G is the Enclosure Schedule, the wall layouts, then the schedules. */
export const RECIPE_ORDER = ["riser", "systemDiagram", "enclosureSchedule", "wallLayout", "boardSchedule", "panelType", "schedule", "detail", "photos"] as const;

type SectionLike = { readonly letter: string; readonly sheets: readonly Sheet[] };

const FRONT_RECIPES: ReadonlySet<string> = new Set(["cover", "legend", "drawingList"]);

export function sheetNumber(id: string): number {
  return Number(/\d+$/.exec(id)?.[0] ?? 0);
}

/** The recipe a page is drawn by: its mark, else (an old page) what its kind says. Null for his own Sheets. */
export function recipeOf(sheet: Sheet, letter: string): string | null {
  // The cover, Legend and Drawing List carry a key only so they lock and detach; they keep the numbers he gives them.
  if (sheet.generated && FRONT_RECIPES.has(sheet.generated.recipe)) return null;
  if (sheet.generated) return sheet.generated.recipe;
  if (sheet.kind === "riser") return "riser";
  if (sheet.kind === "diagram") return "systemDiagram";
  if (sheet.kind === "photos") return "photos";
  if (sheet.kind === "detail") return letter === "G" ? "wallLayout" : letter === "H" ? "panelType" : "detail";
  if (sheet.kind === "schedule" && isSetScheduleKind(sheet.sheetTable?.kind)) return "schedule";
  return null;
}

function rankOf(recipe: string): number {
  const at = (RECIPE_ORDER as readonly string[]).indexOf(recipe);
  return at < 0 ? RECIPE_ORDER.length : at;
}

/** Lowest free numbers, in rank order then each entry's own order, skipping the numbers his Sheets hold. */
function numbersFor(entries: readonly { readonly rank: number; readonly order: number }[], reserved: ReadonlySet<number>): number[] {
  const sorted = entries.map((entry, index) => ({ ...entry, index })).sort((a, b) => a.rank - b.rank || a.order - b.order);
  const out: number[] = new Array(entries.length);
  let n = 1;
  for (const entry of sorted) {
    while (reserved.has(n)) n += 1;
    out[entry.index] = n;
    n += 1;
  }
  return out;
}

function byNumber(sheets: readonly Sheet[]): Sheet[] {
  return sheets.map((sheet, index) => ({ sheet, index })).sort((a, b) => sheetNumber(a.sheet.id) - sheetNumber(b.sheet.id) || a.index - b.index).map((item) => item.sheet);
}

function sameList(a: readonly Sheet[], b: readonly Sheet[]): boolean {
  return a.length === b.length && a.every((sheet, index) => sheet === b[index]);
}

export type ReconcileInput = {
  /** This recipe's pages, in order (one reconcile can own several recipes, as Section H's board schedule and panel types). */
  readonly wants: readonly PageWant[];
  /** The Sheets this reconcile draws: matched by key, or dropped. */
  readonly owns: (sheet: Sheet) => boolean;
  /** The page for a want at an id, from the matched Sheet when there is one. */
  readonly make: (want: PageWant, id: string, existing: Sheet | undefined) => Sheet;
  /**
   * True for a dropped page whose drawing now prints on another of these pages (a closet's wall set beside
   * its neighbour's). Kept for a typed title alone it would be a blank draft holding its number, and the
   * set's Drawing numbers would skip it (Watchung Hills G03, G05, G07, look pass 11).
   */
  readonly ridesElsewhere?: (sheet: Sheet) => boolean;
};

/**
 * One Section's Sheets with this recipe's pages laid out again: matched by
 * key, numbered by the Section's rule. Null when nothing changed.
 */
export function reconcilePages(section: SectionLike, input: ReconcileInput): Sheet[] | null {
  const letter = section.letter;
  // A page he detached (slice 13) keeps what it showed: the recipe does not draw it again.
  const detached = new Set(section.sheets.flatMap((sheet) => (sheet.detachedFrom ? [`${sheet.detachedFrom.recipe}|${sheet.detachedFrom.key}`] : [])));
  if (detached.size > 0) input = { ...input, wants: input.wants.filter((want) => !detached.has(`${want.recipe}|${want.key}`)) };
  const old = section.sheets.filter(input.owns);
  const byKey = new Map(old.filter((sheet) => sheet.generated).map((sheet) => [`${sheet.generated!.recipe}|${sheet.generated!.key}`, sheet] as const));
  // An old page with no mark (a job from before slice 7, not opened through parsePlot) matches by its place.
  const legacy = byNumber(old.filter((sheet) => !sheet.generated));
  const matched = input.wants.map((want) => byKey.get(`${want.recipe}|${want.key}`));
  for (let index = 0; index < matched.length; index += 1) if (!matched[index]) matched[index] = legacy.shift();
  const used = new Set(matched.filter(Boolean));
  const others: Sheet[] = section.sheets.filter((sheet) => !input.owns(sheet));
  // A page kept only for his typed title has nothing to print: it stays in the job as a draft, off the issued set
  // (Englewood's C07 printed a blank page once the campus riser left, shared.md S36).
  for (const sheet of old) {
    const work = used.has(sheet) ? null : handWorkOf(sheet);
    if (work === "title" && input.ridesElsewhere?.(sheet)) continue;
    if (work) others.push(work === "title" ? { ...plainPage(sheet), inSet: false } : plainPage(sheet));
  }
  const reserved = new Set(others.filter((sheet) => recipeOf(sheet, letter) === null).map((sheet) => sheetNumber(sheet.id)));
  const peers = others.filter((sheet) => recipeOf(sheet, letter) !== null);
  const entries = [
    ...peers.map((sheet, order) => ({ rank: rankOf(recipeOf(sheet, letter)!), order })),
    ...input.wants.map((want, order) => ({ rank: rankOf(want.recipe), order: peers.length + order })),
  ];
  const numbers = numbersFor(entries, reserved).slice(peers.length);
  const made = input.wants.map((want, index) => input.make(want, `${letter}${numbers[index]}`, matched[index]));
  const sheets = byNumber([...others, ...made]);
  return sameList(sheets, section.sheets) ? null : sheets;
}

/**
 * The numbering rule over every recipe of each Section at once, after the
 * step's syncs: two recipes in one Section (G's wall layouts and the Cable
 * Schedule) lay out in separate syncs, and this settles them into one order.
 * The same array comes back when every number already follows the rule.
 */
export function numberSections<S extends SectionLike>(sections: readonly S[]): readonly S[] {
  let changed = false;
  const out = sections.map((section): S => {
    const pages = section.sheets.filter((sheet) => recipeOf(sheet, section.letter) !== null);
    if (pages.length === 0) return section;
    const reserved = new Set(section.sheets.filter((sheet) => recipeOf(sheet, section.letter) === null).map((sheet) => sheetNumber(sheet.id)));
    const numbers = numbersFor(pages.map((sheet, order) => ({ rank: rankOf(recipeOf(sheet, section.letter)!), order })), reserved);
    const renamed = new Map(pages.map((sheet, index) => [sheet, `${section.letter}${numbers[index]}`] as const));
    const sheets = byNumber(section.sheets.map((sheet) => {
      const id = renamed.get(sheet);
      return id && id !== sheet.id ? { ...sheet, id } : sheet;
    }));
    if (sameList(sheets, section.sheets)) return section;
    changed = true;
    return { ...section, sheets };
  });
  return changed ? out : sections;
}
