import type { CableType } from "../cable-types.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { drawCampusPage } from "./riser-campus.ts";
import { drawBuildingPage } from "./riser-draw.ts";
import { unitsFor } from "./riser-geom.ts";
import type { RiserItem } from "./riser-items.ts";
import { buildRiserModel, wantsRiser, type RiserHost, type RiserModel } from "./riser-model.ts";
import { riserPages, type RiserPage } from "./riser-pages.ts";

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
  const model = buildRiserModel(host);
  return { model, pages: wantsRiser(host) ? riserPages(model, unitsFor(VIEW.w, VIEW.h)) : [] };
}

function riserIds(section: SectionLike | undefined, count: number): string[] {
  const taken = new Set((section?.sheets ?? []).filter((sheet) => !isRiserSheet(sheet)).map((sheet) => drawingNumber(sheet.id)));
  const ids: string[] = [];
  for (let n = 1; ids.length < count; n += 1) {
    const id = `${RISER_SECTION}${n}`;
    if (!taken.has(drawingNumber(id))) ids.push(id);
  }
  return ids;
}

function makeRiserSheet(id: string, title: string, projectName: string, existing?: Sheet, titleFrom?: TitleBlock): Sheet {
  if (existing) {
    // A title Plot wrote follows the riser; one he typed stays.
    const ours = /Riser( \d+ of \d+)?$/.test(existing.titleBlock.drawingTitle) || existing.titleBlock.drawingTitle === existing.name;
    return ours && (existing.name !== title || existing.titleBlock.drawingTitle !== title)
      ? { ...existing, name: title, titleBlock: { ...existing.titleBlock, drawingTitle: title } }
      : existing;
  }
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
  const { pages } = riserLayout(host as unknown as RiserHost);
  const section = host.sections.find((item) => item.letter === RISER_SECTION);
  if (!section) return host.sections;
  const old = section.sheets.filter(isRiserSheet);
  if (pages.length === 0 && old.length === 0) return host.sections;
  const ids = riserIds(section, pages.length);
  const byId = new Map(old.map((sheet) => [sheet.id, sheet]));
  const titleFrom = titleSourceSheet(host)?.titleBlock;
  const made = ids.map((id, index) => makeRiserSheet(id, pages[index]!.title, host.project.name, byId.get(id), titleFrom));
  if (made.length === old.length && made.every((sheet, index) => sheet === old[index])) return host.sections;
  const plain = section.sheets.filter((sheet) => !isRiserSheet(sheet));
  return host.sections.map((item) => (item === section ? ({ ...item, sheets: [...made, ...plain] } as S) : item));
}

/** Which page a riser Sheet shows, by its place among Section C's riser Sheets. */
export function riserPageIndex(host: { readonly sections: readonly SectionLike[] }, sheet: Sheet): number {
  const section = host.sections.find((item) => item.letter === RISER_SECTION);
  return section?.sheets.filter(isRiserSheet).findIndex((one) => one.id === sheet.id) ?? -1;
}

const cache = new WeakMap<Sheet, { key: readonly unknown[]; items: RiserItem[] }>();

/** The items a riser Sheet draws, for the desk and the Issue alike. */
export function riserItemsForSheet(host: RiserHost & { readonly cableTypes: readonly CableType[] }, sheet: Sheet): RiserItem[] {
  if (!isRiserSheet(sheet)) return [];
  const key = [host.devices, host.closets, host.closetFloorRules, host.riser, host.sections, host.cableTypes, host.typicals, host.stencil];
  const hit = cache.get(sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.items;
  const { model, pages } = riserLayout(host);
  const pageIndex = riserPageIndex(host as unknown as { sections: readonly SectionLike[] }, sheet);
  const section = (host.sections as readonly SectionLike[]).find((item) => item.letter === RISER_SECTION);
  const numbers = (section?.sheets.filter(isRiserSheet) ?? []).map((one) => drawingNumber(one.id));
  const box = viewportBoxInches(sheet);
  const input = { model, pages, pageIndex, numbers, cableTypes: host.cableTypes, u: unitsFor(box.w, box.h), offsets: host.riser?.labelOffsets ?? {} };
  const page = pages[pageIndex];
  const items = !page ? [] : page.kind === "campus" ? drawCampusPage(input) : drawBuildingPage(input);
  cache.set(sheet, { key, items });
  return items;
}
