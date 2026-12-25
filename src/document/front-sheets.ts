import { companyFieldsOf, emptyTitleBlock, emptyViewport, sheetTemplateOf, type Sheet, type SheetKind } from "./sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "./template.ts";

/**
 * The front Sheets (front-of-set decisions 1 and 2): every new Project starts
 * with A01 Cover, A02 Legend and A03 Drawing List in Section A, each with the
 * normal title block. Plot draws what is inside their frames from the job, so
 * they never hold an Underlay or Devices of their own. A small job can fold
 * the Drawing List onto the Legend Sheet.
 */

export const FRONT_KINDS = ["cover", "legend", "drawingList"] as const;
export type FrontKind = (typeof FRONT_KINDS)[number];

export const FRONT_TITLES: { readonly [Kind in FrontKind]: string } = {
  cover: "Cover Page",
  legend: "Legend",
  drawingList: "Drawing List",
};

/** The Legend Sheet's title once the Drawing List shares it (Rock Center SE-T-A02). */
export const COMBINED_TITLE = "Drawing List and Legend";

type SectionLike = { readonly letter: string; readonly sheets: readonly Sheet[] };

export function isFrontKind(kind: SheetKind): kind is FrontKind {
  return (FRONT_KINDS as readonly string[]).includes(kind);
}

/** A Sheet whose frame Plot fills: a front kind with no plan placed on it. */
export function isFrontSheet(sheet: Pick<Sheet, "kind" | "viewport">): boolean {
  return isFrontKind(sheet.kind) && !sheet.viewport.underlay;
}

export function frontSheetOf(sections: readonly SectionLike[], kind: FrontKind): Sheet | undefined {
  for (const section of sections) {
    const found = section.sheets.find((sheet) => sheet.kind === kind && !sheet.viewport.underlay);
    if (found) return found;
  }
  return undefined;
}

/** The Drawing List Sheets in set order: the first, then any it runs on to. */
export function listSheetsOf(sections: readonly SectionLike[]): Sheet[] {
  // A detached page keeps its place, so the pages after it keep showing their part of the list (slice 13 leftovers).
  return sections.flatMap((section) => section.sheets.filter((sheet) => (sheet.kind === "drawingList" && !sheet.viewport.underlay) || sheet.detachedFrom?.recipe === "drawingList"));
}

function freeId(sections: readonly SectionLike[], letter: string): string {
  const taken = new Set(sections.flatMap((section) => section.sheets.map((sheet) => sheet.id)));
  for (let n = 1; ; n += 1) {
    if (!taken.has(`${letter}${n}`) && !taken.has(`${letter}0${n}`)) return `${letter}${n}`;
  }
}

/** The job facts every title block repeats, from the first Sheet that has them. */
function sharedTitleFields(sections: readonly SectionLike[]): Partial<Sheet["titleBlock"]> {
  const sheets = sections.flatMap((section) => section.sheets);
  const first = (pick: (sheet: Sheet) => string, from = sheets): string => from.map(pick).find((value) => value.trim()) ?? "";
  // The set's site and address, not a Sheet's own (Sheet.ownSite).
  const shared = sheets.filter((sheet) => !sheet.ownSite);
  return {
    systemsDescription: first((sheet) => sheet.titleBlock.systemsDescription),
    site: first((sheet) => sheet.titleBlock.site, shared),
    address: first((sheet) => sheet.titleBlock.address, shared),
    // The set's status stamp, so a front Sheet added later stamps like the rest.
    ...(sheets[0] ? { forRecord: sheets[0].titleBlock.forRecord, ...(sheets[0].titleBlock.stamp ? { stamp: sheets[0].titleBlock.stamp } : {}) } : {}),
    // The set's firm, so a Cover added to a set with no firm, or another firm's, doesn't print Eastern DataComm's.
    ...(sheets[0] ? companyFieldsOf(sheets[0].titleBlock) : {}),
  };
}

export function makeFrontSheet(id: string, kind: FrontKind, projectName: string, sections: readonly SectionLike[], title = FRONT_TITLES[kind]): Sheet {
  const titleBlock = { ...emptyTitleBlock({ projectName, drawingTitle: title, template: EDC_ARCH_D_TEMPLATE }), ...sharedTitleFields(sections) };
  return {
    id,
    name: title,
    kind,
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock,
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

/**
 * Section A with the front Sheets it lacks, in Cover, Legend, Drawing List
 * order, ahead of any Sheet he made there. Sheets already there keep their ids
 * and edits. With `combine`, no Drawing List Sheet is added.
 */
export function withFrontSheets<S extends SectionLike>(sections: readonly S[], projectName: string, combine: boolean): S[] {
  const wanted: FrontKind[] = combine ? ["cover", "legend"] : ["cover", "legend", "drawingList"];
  let next = [...sections];
  for (const kind of wanted) {
    // A page he detached stands for it: Plot does not draw that page again beside it.
    if (frontSheetOf(next, kind) || next.some((section) => section.sheets.some((sheet) => sheet.detachedFrom?.recipe === kind))) continue;
    const title = kind === "legend" && combine ? COMBINED_TITLE : FRONT_TITLES[kind];
    const sheet = makeFrontSheet(freeId(next, "A"), kind, projectName, next, title);
    next = next.map((section) => (section.letter === "A" ? ({ ...section, sheets: [...section.sheets, sheet] } as S) : section));
  }
  return next.map((section) => (section.letter === "A" ? ({ ...section, sheets: frontFirst(section.sheets) } as S) : section));
}

function frontFirst(sheets: readonly Sheet[]): Sheet[] {
  const rank = (sheet: Sheet): number => (isFrontSheet(sheet) ? FRONT_KINDS.indexOf(sheet.kind as FrontKind) : FRONT_KINDS.length);
  return [...sheets].sort((a, b) => rank(a) - rank(b));
}

/**
 * Fold the Drawing List onto the Legend Sheet, or give it its own Sheet back.
 * The Legend's title follows when Plot wrote it; a title he typed stays.
 */
export function withCombinedFront<S extends SectionLike>(sections: readonly S[], projectName: string, combine: boolean): S[] {
  const retitle = (sheet: Sheet): Sheet => {
    if (sheet.kind !== "legend") return sheet;
    const ours = sheet.titleBlock.drawingTitle === FRONT_TITLES.legend || sheet.titleBlock.drawingTitle === COMBINED_TITLE;
    if (!ours) return sheet;
    const title = combine ? COMBINED_TITLE : FRONT_TITLES.legend;
    return { ...sheet, name: title, titleBlock: { ...sheet.titleBlock, drawingTitle: title } };
  };
  const pruned = sections.map((section) => ({
    ...section,
    sheets: section.sheets.filter((sheet) => !(combine && sheet.kind === "drawingList" && isFrontSheet(sheet))).map(retitle),
  })) as S[];
  return withFrontSheets(pruned, projectName, combine);
}

/** One more Drawing List Sheet for a long list to run on to, after the last one. */
export function withListSheet<S extends SectionLike>(sections: readonly S[], projectName: string): S[] {
  const sheet = makeFrontSheet(freeId(sections, "A"), "drawingList", projectName, sections, `${FRONT_TITLES.drawingList} (continued)`);
  const next = sections.map((section) => (section.letter === "A" ? ({ ...section, sheets: [...section.sheets, sheet] } as S) : section));
  return next.map((section) => (section.letter === "A" ? ({ ...section, sheets: frontFirst(section.sheets) } as S) : section));
}
