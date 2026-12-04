import { mediaChainPages, drawMediaChainPage } from "./riser-draw-media.ts";
import { drawSource } from "../recipes/page-state.ts";
import type { CableType } from "../cable-types.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { drawCampusPage } from "./riser-campus.ts";
import { drawBuildingPage } from "./riser-draw.ts";
import { unitsFor } from "./riser-geom.ts";
import { text, textWidth, type RiserItem } from "./riser-items.ts";
import { pagingPlanOf } from "../paging-plan.ts";
import { fireAlarmInterfaceNote } from "../systems/paging-backup.ts";
import { buildRiserModel, wantsRiser, type RiserHost, type RiserModel } from "./riser-model.ts";
import { riserPages, type RiserPage } from "./riser-pages.ts";
import { refreshPage, type PageWant } from "../recipes/generated.ts";
import { reconcilePages } from "../recipes/reconcile.ts";
import { riserClosetOrders, riserClosetPlaces, riserLabelOffsets, riserLabelWords } from "../overrides.ts";
import { sameBuilding } from "../closets.ts";
import { publicSafetyJob } from "../systems/cellular.ts";

/**
 * Section C's riser Sheets lay themselves out from the job (riser decisions
 * 1 and 2). Plot owns what the riser draws; the Sheet itself is his: its
 * title block edits and the Shapes he adds stay when the riser is rebuilt,
 * because the Sheet keeps its id and only the drawing is redone.
 */

export const RISER_SECTION = "C";

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
export type RiserSheetHost = Omit<RiserHost, "sections"> & { readonly sections: readonly SectionLike[]; readonly project: { readonly name: string } };

export function isRiserSheet(sheet: Pick<Sheet, "kind">): boolean {
  return sheet.kind === "riser";
}

const PAPER = { widthIn: EDC_ARCH_D_TEMPLATE.paper.widthIn, heightIn: EDC_ARCH_D_TEMPLATE.paper.heightIn };
const VIEW = viewportBoxInches({ template: { paper: PAPER } } as Sheet);

/** The riser's pages for this job. Empty when the job has one Closet or none. */
export function riserLayout(host: RiserHost): { model: RiserModel; pages: RiserPage[] } {
  // Where he dragged a label or a closet changes only how the pages draw, never what is on them: a drag redraws
  // the riser every frame, and laying Kent Place out again each time took 100 to 400 ms a frame.
  const own = host as unknown as Record<string, unknown>;
  const parts = [own.devices, own.closets, own.closetFloorRules, own.riser, own.sections, own.cableTypes, own.typicals, own.stencil];
  const hand = JSON.stringify(Object.entries((own.overrides ?? {}) as Record<string, { value?: unknown }>).filter(([key]) => !/^riser\/(closet\/.*\/at|group\/.*\/offset)$/.test(key)).map(([key, item]) => [key, item.value]));
  if (laidOut && laidOut.hand === hand && laidOut.parts.every((part, index) => part === parts[index])) return laidOut.layout;
  const layout = layRiserOut(host);
  laidOut = { parts, hand, layout };
  return layout;
}

let laidOut: { parts: readonly unknown[]; hand: string; layout: { model: RiserModel; pages: RiserPage[] } } | null = null;

function layRiserOut(host: RiserHost): { model: RiserModel; pages: RiserPage[] } {
  const built = buildRiserModel(host);
  // Labels he retyped on the page (Visio: double-click edits a shape's text) draw his words.
  const words = riserLabelWords(host);
  const worded = Object.keys(words).length === 0 ? built : { ...built, groups: built.groups.map((group) => (words[group.key] ? { ...group, words: words[group.key] } : group)) };
  // Closets he dragged to another place on their floor (Visio: drag a list member to reorder it).
  const orders = riserClosetOrders(host);
  const model = Object.keys(orders).length === 0 ? worded : { ...worded, closets: worded.closets.map((info) => (info.closet.id in orders ? { ...info, order: orders[info.closet.id] } : info)) };
  const pages = wantsRiser(host) ? riserPages(model, unitsFor(VIEW.w, VIEW.h), { publicSafety: publicSafetyJob(host) }) : [];
  return { model, pages: [...pages, ...mediaChainPages(model, host.cableTypes, VIEW)] };
}

/** The riser's pages by what they show: "riser:1" is its first page. */
export function riserWants(host: RiserHost): PageWant[] {
  return riserLayout(host).pages.map((page, index) => ({ recipe: "riser", key: `riser:${index + 1}`, title: page.title }));
}

/** A title Plot wrote on a riser Sheet before pages carried their mark. */
const legacyTitle = (title: string): boolean => /Riser( \d+ of \d+)?$/.test(title);

function makeRiserSheet(id: string, title: string, projectName: string, titleFrom?: TitleBlock): Sheet {
  return {
    id,
    name: title,
    kind: "riser",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    // The set's site, address and Systems Description, as every new Sheet takes them (CLI-E2E).
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName, drawingTitle: title, template: EDC_ARCH_D_TEMPLATE }), titleFrom),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
}

/** The Sections with Section C's riser Sheets rebuilt; the same array when nothing changed. */
export function withRiserSheets<S extends SectionLike>(host: Omit<RiserSheetHost, "sections"> & { readonly sections: readonly S[] }): readonly S[] {
  const wants = riserWants(host as unknown as RiserHost);
  const section = host.sections.find((item) => item.letter === RISER_SECTION);
  if (!section) return host.sections;
  if (wants.length === 0 && !section.sheets.some(isRiserSheet)) return host.sections;
  const titleFrom = titleSourceSheet(host)?.titleBlock;
  const pages = wants.length ? riserLayout(host as unknown as RiserHost).pages : [];
  const buildingOf = (want: PageWant): string | undefined => {
    const page = pages[Number(/^riser:(\d+)$/.exec(want.key)?.[1] ?? 0) - 1];
    // A Sheet several buildings share prints the set's own site.
    return page?.kind === "building" && !page.shared ? page.building : undefined;
  };
  const sheets = reconcilePages(byWhatTheyShowed(section, wants), {
    wants,
    owns: isRiserSheet,
    make: (want, id, existing) => {
      const sheet = existing ? refreshPage(existing, id, want, legacyTitle) : { ...makeRiserSheet(id, want.title, host.project.name, titleFrom), generated: want };
      const building = buildingOf(want);
      return building === undefined ? withSetSite(host.sections, sheet, titleFrom) : withBuildingSite(host.sections, building, sheet);
    },
  });
  if (!sheets) return host.sections;
  return host.sections.map((item) => (item === section ? ({ ...item, sheets } as S) : item));
}

/**
 * Riser pages are keyed by place ("riser:3"), so a page gone from the front (the Campus Backbone Riser once the
 * backbones go) shifted every later page's key: a title he typed on Glenbrook's page went to Mackay Park's, and the
 * last page was left over, blank (Englewood, shared.md S36). Before matching, a page Plot titled for what it showed
 * takes the key of the page that shows that now; a page whose old key another page took gets a key nothing wants.
 */
function byWhatTheyShowed<S extends SectionLike>(section: S, wants: readonly PageWant[]): S {
  const old = section.sheets.filter((sheet) => isRiserSheet(sheet) && sheet.generated?.recipe === "riser");
  const keyOf = new Map<Sheet, string>();
  // Its title as Plot wrote it, else (a title made by an older Plot: "Security Systems Riser, Beers Street School" where
  // a paging-only job now says "Paging Riser, ...") the building it named (Hazlet, shared.md S36).
  const shows = (title: string): string => title.replace(/^[^,]*\bRiser\b,?\s*/i, "").trim().toLowerCase();
  const claimed = new Set<string>();
  for (const same of [(a: string, b: string) => a === b, (a: string, b: string) => shows(a) === shows(b)]) {
    for (const want of wants) {
      if (claimed.has(want.key)) continue;
      const hit = old.find((sheet) => !keyOf.has(sheet) && same(sheet.generated!.title, want.title));
      if (hit) {
        keyOf.set(hit, want.key);
        claimed.add(want.key);
      }
    }
  }
  if (keyOf.size === 0) return section;
  const taken = new Set(keyOf.values());
  let changed = false;
  const sheets = section.sheets.map((sheet) => {
    if (!old.includes(sheet)) return sheet;
    const key = keyOf.get(sheet) ?? (taken.has(sheet.generated!.key) ? `riser:gone:${sheet.id}` : sheet.generated!.key);
    if (key === sheet.generated!.key) return sheet;
    changed = true;
    return { ...sheet, generated: { ...sheet.generated!, key } };
  });
  return changed ? { ...section, sheets } : section;
}

/**
 * A building's riser page prints the building's own site and address when its floor
 * plan does (Sheet.ownSite): Englewood's six park sites each printed "City of
 * Englewood Parks, Six Sites" on their risers while their plans named the park
 * (shared gap S25-8). A page whose building's plans keep the set's site is left as it is.
 */
function withBuildingSite(sections: readonly SectionLike[], building: string | undefined, sheet: Sheet): Sheet {
  if (!building) return sheet;
  const plan = sections.flatMap((section) => section.sheets).find((one) => /^B\d+$/.test(one.id) && one.ownSite && one.building !== undefined && sameBuilding(one.building, building));
  if (!plan) return sheet;
  const { site, address } = plan.titleBlock;
  if (sheet.ownSite && sheet.titleBlock.site === site && sheet.titleBlock.address === address) return sheet;
  return { ...sheet, ownSite: true, titleBlock: { ...sheet.titleBlock, site, address } };
}

/**
 * A riser page that is no one building's (several buildings share it, or the campus) prints the set's site
 * again where it still carries a building's own from when it was that building's page: Mountainside's shared
 * riser of two schools named Beechwood School alone (fifth look pass). A site he typed himself is left.
 */
function withSetSite(sections: readonly SectionLike[], sheet: Sheet, from: Sheet["titleBlock"] | undefined): Sheet {
  if (!sheet.ownSite || !from) return sheet;
  const { site, address } = sheet.titleBlock;
  const copied = sections.flatMap((section) => section.sheets).some((one) => /^B\d+$/.test(one.id) && one.ownSite && one.titleBlock.site === site && one.titleBlock.address === address);
  if (!copied) return sheet;
  const { ownSite: _was, ...rest } = sheet;
  return { ...rest, titleBlock: { ...sheet.titleBlock, site: from.site, address: from.address } };
}

/** Which page a riser Sheet shows, by its place among Section C's riser Sheets. */
export function riserPageIndex(host: { readonly sections: readonly SectionLike[] }, sheet: Sheet): number {
  // A marked page shows its key's page, so a page detached before it (slice 13) does not shift it.
  const keyed = sheet.generated?.recipe === "riser" ? /^riser:(\d+)$/.exec(sheet.generated.key) : null;
  if (keyed) return Number(keyed[1]) - 1;
  const section = host.sections.find((item) => item.letter === RISER_SECTION);
  return section?.sheets.filter(isRiserSheet).findIndex((one) => one.id === sheet.id) ?? -1;
}

const cache = new WeakMap<Sheet, { key: readonly unknown[]; items: RiserItem[] }>();

/** The items a riser Sheet draws, for the desk and the Issue alike. */
export function riserItemsForSheet(host: RiserHost & { readonly cableTypes: readonly CableType[] }, sheet: Sheet): RiserItem[] {
  if (!isRiserSheet(sheet)) return [];
  // A locked page draws the job as it stood when he locked it (slice 13).
  const drawn = drawSource(host, sheet);
  if (drawn.locked) return riserItemsForSheet(drawn.host, drawn.sheet);
  const key = [host.devices, host.closets, host.closetFloorRules, host.riser, host.sections, host.cableTypes, host.typicals, host.stencil, host.overrides];
  const hit = cache.get(sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.items;
  const { model, pages } = riserLayout(host);
  const pageIndex = riserPageIndex(host as unknown as { sections: readonly SectionLike[] }, sheet);
  const section = (host.sections as readonly SectionLike[]).find((item) => item.letter === RISER_SECTION);
  const numbers = (section?.sheets.filter(isRiserSheet) ?? []).map((one) => drawingNumber(one.id));
  const box = viewportBoxInches(sheet);
  const page = pages[pageIndex];
  const input = { model, pages, pageIndex, numbers, cableTypes: host.cableTypes, u: unitsFor(box.w, box.h, page?.zoom ?? 1), offsets: riserLabelOffsets(host), closetOffsets: riserClosetPlaces(host) };
  const items = !page ? [] : page.kind === "media" ? drawMediaChainPage(page, box.w) : page.kind === "campus" ? drawCampusPage(input) : drawBuildingPage(input);
  const fire = pagingPlanOf(host).fireAlarmInterface;
  if (page && page.kind !== "media" && pageIndex === 0 && fire && !model.hidden.includes("paging")) {
    const size = 8;
    const lines = fireAlarmInterfaceNote(fire).split(/\s+/).reduce<string[]>((rows, word) => {
      const last = rows.at(-1) ?? "";
      const combined = last ? `${last} ${word}` : word;
      if (last && textWidth(combined, size) > box.w - 1) rows.push(word);
      else if (rows.length) rows[rows.length - 1] = combined;
      else rows.push(word);
      return rows;
    }, []);
    lines.forEach((line, index) => items.push(text(0.5, box.h - 0.25 - (lines.length - 1 - index) * 0.15, line, { size })));
  }
  cache.set(sheet, { key, items });
  return items;
}

/** The groups drawn on this riser page whose Devices are in the pick, in page order (Align and Distribute need two and three). */
export function pickedRiserGroups(host: RiserHost & { readonly cableTypes: readonly CableType[] }, sheet: Sheet, deviceIds: readonly string[]): string[] {
  if (deviceIds.length === 0 || !isRiserSheet(sheet)) return [];
  const ids = new Set(deviceIds);
  const drawn = [...new Set(riserItemsForSheet(host, sheet).flatMap((item) => (item.kind === "text" && item.label ? [item.label] : [])))];
  const groups = new Map(buildRiserModel(host).groups.map((group) => [group.key, group]));
  return drawn.filter((key) => groups.get(key)?.deviceIds.some((id) => ids.has(id)));
}
