import type { Device, Stencil } from "./device.ts";
import { PANEL_SECTION, PANEL_SECTION_TITLE, panelSheetTitles, type PanelSheetHost } from "./panel-sheets.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, withSetWideTitle, type Sheet, type TitleBlock } from "./sheet.ts";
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

/** One kind's Typicals cut into Sheets of `columns` each. */
export function detailPages(typicals: readonly Typical[], columns: number): Typical[][] {
  const pages: Typical[][] = [];
  for (let at = 0; at < typicals.length; at += columns) pages.push(typicals.slice(at, at + columns));
  return pages;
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
    return { ...section, title: section.title || (want?.title ?? section.title), sheets: [...plain, ...made.map((sheet, index) => (old[index] && sameSheet(sheet, old[index]!) ? old[index]! : sheet))] } as unknown as S;
  });
  return changed ? sections : host.sections;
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

/** Columns this detail Sheet is cut into (its kind's column count). */
export function detailColumnsOf(host: Pick<DetailHost, "sections">, sheet: Sheet): number {
  const section = host.sections.find((item) => item.sheets.some((one) => one.id === sheet.id));
  const kind = TYPICAL_KINDS.find((item) => TYPICAL_KIND_INFO[item].section === section?.letter);
  return kind ? TYPICAL_KIND_INFO[kind].columns : 3;
}

/** "A1 (L01)": the Typical's code and the detail Sheet it prints on. */
export function typicalSheetOf(host: Pick<DetailHost, "typicals" | "devices" | "sections">, typicalId: string): string | null {
  for (const section of host.sections) {
    for (const sheet of section.sheets.filter(isDetailSheet)) {
      if (typicalsOnDetailSheet(host, sheet).some((typical) => typical.id === typicalId)) return drawingNumber(sheet.id);
    }
  }
  return null;
}
