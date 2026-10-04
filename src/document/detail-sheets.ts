import type { Device, Stencil } from "./device.ts";
import { PANEL_SECTION, PANEL_SECTION_TITLE, panelSheetTitles, type PanelSheetHost } from "./panel-sheets.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "./sheet.ts";
import { generatedColumn } from "./typical-drawing.ts";
import { MAX_DETAIL_SCALE } from "./detail-layout.ts";
import { EDC_ARCH_D_TEMPLATE } from "./template.ts";
import { compareTypicals, TYPICAL_KIND_INFO, TYPICAL_KINDS, type Typical, type TypicalKind } from "./typicals.ts";

/**
 * Detail Sheets lay themselves out (typicals decision 7): each kind's Section
 * (L doors, O cameras, K intercoms, M miscellaneous) holds only the Typicals
 * some Device uses, plus pinned ones, in code order, a few columns to a Sheet,
 * a new Sheet when one is full. Normal title block, scale None. Like the
 * Patching Sheets, a Sheet Plot made keeps his title block edits by its id.
 */

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export type DetailHost = {
  readonly sections: readonly SectionLike[];
  readonly typicals: readonly Typical[];
  readonly devices: readonly Device[];
  readonly project: { readonly name: string };
  /** With it, Section H lays out the panel layouts from the ACP Devices (panel-sheets.ts). */
  readonly stencil?: Stencil;
};

export function isDetailSheet(sheet: Pick<Sheet, "kind">): boolean {
  return sheet.kind === "detail";
}

/** Typicals Plot prints: every one a Device points at, and every pinned one. */
export function typicalsInSet(host: Pick<DetailHost, "typicals" | "devices">): Typical[] {
  const used = new Set<string>();
  for (const device of host.devices) {
    if (device.typical?.kind === "ref") used.add(device.typical.typicalId);
  }
  return host.typicals.filter((typical) => typical.pinned || used.has(typical.id)).sort(compareTypicals);
}

/**
 * One kind's Typicals cut into Sheets of `columns` each. A wide Typical
 * (V17's head-end cabinet) takes a Sheet of its own, the full width, as a
 * wide riser does (bughunt 2, finding 15).
 */
export function detailPages(typicals: readonly Typical[], columns: number): Typical[][] {
  const pages: Typical[][] = [];
  let page: Typical[] = [];
  for (const typical of typicals) {
    if (columns > 1 && needsFullSheet(typical, columns)) {
      if (page.length > 0) pages.push(page);
      pages.push([typical]);
      page = [];
      continue;
    }
    page.push(typical);
    if (page.length === columns) {
      pages.push(page);
      page = [];
    }
  }
  if (page.length > 0) pages.push(page);
  return pages;
}

/** Below this share of the size it would print across the whole Sheet, a column is too narrow for a drawing. */
const FULL_SHEET_BELOW = 0.7;
/** Under this a column's body words print under about 6 pt (the generator sets them at 5 pt). */
const MIN_COLUMN_SCALE = 1.2;
let detailView: { w: number; h: number } | null = null;

/**
 * True when a generated Typical's drawing, set in one of `columns` columns,
 * prints at under 70% of the size the whole Sheet gives it: its column, key
 * and notes would shrink to about 5 pt. The same column math detail-layout.ts uses.
 */
export function needsFullSheet(typical: Typical, columns: number): boolean {
  const generated = generatedColumn(typical);
  const view = (detailView ??= viewportBoxInches(makeDetailSheet("L1", "", "")));
  if (!generated?.ok) return false;
  const box = generated.column.box;
  const pad = 0.7;
  const tall = view.h - 1.5;
  const inColumn = Math.min((view.w / columns - pad) / box.w, tall / box.h, MAX_DETAIL_SCALE);
  const full = Math.min((view.w - pad) / box.w, tall / box.h, MAX_DETAIL_SCALE);
  // Only a drawing too small to read in its column takes a Sheet: a small clock elevation
  // already reads at full size in one (Schneider fidelity audit: Z2 sat alone on Z02).
  return inColumn < MIN_COLUMN_SCALE && inColumn < full * FULL_SHEET_BELOW;
}

export type DetailLayout = { readonly kind: TypicalKind; readonly letter: string; readonly pages: readonly (readonly Typical[])[] };

export function detailLayout(host: Pick<DetailHost, "typicals" | "devices">): DetailLayout[] {
  const shown = typicalsInSet(host);
  return TYPICAL_KINDS.flatMap((kind) => {
    const info = TYPICAL_KIND_INFO[kind];
    const pages = detailPages(shown.filter((typical) => typical.kind === kind), info.columns);
    return pages.length > 0 ? [{ kind, letter: info.section, pages }] : [];
  });
}

/** The ids a Section's plain Sheets hold, so Plot's detail Sheets never take one. */
export function takenNumbers(section: SectionLike | undefined): Set<string> {
  return new Set((section?.sheets ?? []).filter((sheet) => !isDetailSheet(sheet)).map((sheet) => drawingNumber(sheet.id)));
}

export function detailIds(letter: string, count: number, taken: ReadonlySet<string>): string[] {
  const ids: string[] = [];
  for (let n = 1; ids.length < count; n += 1) {
    const id = `${letter}${n}`;
    if (!taken.has(drawingNumber(id))) ids.push(id);
  }
  return ids;
}

function detailTitle(kind: TypicalKind, index: number, count: number): string {
  const base = TYPICAL_KIND_INFO[kind].sheetTitle;
  return count > 1 ? `${base} ${index + 1} of ${count}` : base;
}

export function makeDetailSheet(id: string, name: string, projectName: string, existing?: Sheet, titleFrom?: TitleBlock): Sheet {
  const fresh: Sheet = {
    id,
    name,
    kind: "detail",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName, drawingTitle: name, template: EDC_ARCH_D_TEMPLATE }), titleFrom),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
  if (!existing) return fresh;
  // A title Plot wrote follows the count; one he typed stays.
  const ours = /^.+ (Details|Schedule)( \d+ of \d+)?$/.test(existing.titleBlock.drawingTitle) || existing.titleBlock.drawingTitle === existing.name;
  const titleBlock = ours ? { ...existing.titleBlock, drawingTitle: name } : existing.titleBlock;
  return { ...existing, name: ours ? name : existing.name, titleBlock };
}

/**
 * The Sections with their detail Sheets rebuilt. Sections with nothing to show
 * lose theirs. The same array comes back when nothing changed, so an edit that
 * does not touch Typicals costs no new Sheets.
 */
export function withDetailSheets<S extends SectionLike>(host: Omit<DetailHost, "sections"> & { readonly sections: readonly S[] }): readonly S[] {
  const wanted = new Map<string, { titles: string[]; title: string }>();
  for (const item of detailLayout(host)) {
    wanted.set(item.letter, { titles: item.pages.map((_, index) => detailTitle(item.kind, index, item.pages.length)), title: TYPICAL_KIND_INFO[item.kind].sheetTitle });
  }
  if (host.stencil) {
    const panelHost = host as unknown as PanelSheetHost;
    const titles = panelSheetTitles(panelHost, (id) => typicalSheetOf(host, id));
    if (titles.length > 0) wanted.set(PANEL_SECTION, { titles, title: PANEL_SECTION_TITLE });
  }
  const titleFrom = titleSourceSheet(host)?.titleBlock;
  let changed = false;
  const sections = host.sections.map((section): S => {
    // Section G's detail Sheets are the wall fields (wall-fields/sheets.ts).
    if (section.letter === "G") return section;
    const want = wanted.get(section.letter);
    const old = section.sheets.filter(isDetailSheet);
    if (!want && old.length === 0) return section;
    const plain = section.sheets.filter((sheet) => !isDetailSheet(sheet));
    const titles = want?.titles ?? [];
    const ids = detailIds(section.letter, titles.length, takenNumbers(section));
    const byId = new Map(old.map((sheet) => [sheet.id, sheet]));
    const made = ids.map((id, index) => makeDetailSheet(id, titles[index]!, host.project.name, byId.get(id), titleFrom));
    const same = made.length === old.length && made.every((sheet, index) => sameSheet(sheet, old[index]!));
    if (same) return section;
    changed = true;
    return { ...section, title: section.title || (want?.title ?? section.title), sheets: byNumber([...plain, ...made.map((sheet, index) => (old[index] && sameSheet(sheet, old[index]!) ? old[index]! : sheet))]) } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/**
 * A Section's Sheets in drawing-number order, as Section G keeps them: a plain Sheet among the detail
 * Sheets (one Plot kept with his notes, generated-keep.ts) prints at its number, not ahead of them.
 */
function byNumber(sheets: readonly Sheet[]): Sheet[] {
  const n = (sheet: Sheet) => Number(/\d+$/.exec(sheet.id)?.[0] ?? 0);
  return [...sheets].sort((a, b) => n(a) - n(b));
}

export function sameSheet(a: Sheet, b: Sheet): boolean {
  return a.id === b.id && a.name === b.name && a.titleBlock.drawingTitle === b.titleBlock.drawingTitle && a.kind === b.kind;
}

/** Which Typicals print on this detail Sheet, left to right. */
export function typicalsOnDetailSheet(host: Pick<DetailHost, "typicals" | "devices" | "sections">, sheet: Sheet): readonly Typical[] {
  if (!isDetailSheet(sheet)) return [];
  const section = host.sections.find((item) => item.sheets.some((one) => one.id === sheet.id));
  const entry = detailLayout(host).find((item) => item.letter === section?.letter);
  const index = section?.sheets.filter(isDetailSheet).findIndex((one) => one.id === sheet.id) ?? -1;
  return entry && index >= 0 ? entry.pages[index] ?? [] : [];
}

/** Columns this detail Sheet is cut into: its kind's column count, or one for a wide Typical's own Sheet. */
export function detailColumnsOf(host: Pick<DetailHost, "sections" | "typicals" | "devices">, sheet: Sheet): number {
  const section = host.sections.find((item) => item.sheets.some((one) => one.id === sheet.id));
  const kind = TYPICAL_KINDS.find((item) => TYPICAL_KIND_INFO[item].section === section?.letter);
  const columns = kind ? TYPICAL_KIND_INFO[kind].columns : 3;
  const shown = typicalsOnDetailSheet(host, sheet);
  if (columns > 1 && shown.length === 1 && needsFullSheet(shown[0]!, columns)) return 1;
  // The last page of a kind splits its width among what it holds: one camera
  // detail no longer sits in the first of three columns (Schneider fidelity
  // audit, O02). Each still stops at the scale door details print at (MAX_DETAIL_SCALE).
  return shown.length > 0 ? Math.min(columns, shown.length) : columns;
}

/** "A1 (L01)": the Typical's code and the detail Sheet it prints on. */
export function typicalSheetOf(host: Pick<DetailHost, "typicals" | "devices" | "sections">, typicalId: string): string | null {
  return detailSheetIndex(host).get(typicalId) ?? null;
}

/**
 * Every printed Typical's first detail Sheet, worked out once per model
 * state: a schedule asks for each of its rows, and asking sheet by sheet
 * laid the details out again for every Device (each drop, set schedules).
 */
let sheetIndexCache: { key: readonly unknown[]; index: Map<string, string> } | null = null;

function detailSheetIndex(host: Pick<DetailHost, "typicals" | "devices" | "sections">): Map<string, string> {
  const key = [host.sections, host.typicals, host.devices];
  if (sheetIndexCache && sheetIndexCache.key.every((item, at) => item === key[at])) return sheetIndexCache.index;
  const index = new Map<string, string>();
  for (const section of host.sections) {
    for (const sheet of section.sheets.filter(isDetailSheet)) {
      for (const typical of typicalsOnDetailSheet(host, sheet)) if (!index.has(typical.id)) index.set(typical.id, drawingNumber(sheet.id));
    }
  }
  sheetIndexCache = { key, index };
  return index;
}
