import { writeFileSync } from "node:fs";
import path from "node:path";
import type { PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { COMBINED_TITLE, FRONT_TITLES, isFrontSheet } from "../document/front-sheets.ts";
import { isRiserSheet, riserLayout, riserPageIndex } from "../document/riser/riser-sheets.ts";
import { isPatchingSheet, patchingPageIndex, PATCHING_TITLE } from "../document/patching.ts";
import { isSetScheduleSheet, setScheduleKindOfSheet, setSchedulePageOf } from "../document/set-schedules/sheets.ts";
import { detailKindOf, isDetailSheet } from "../document/detail-sheets.ts";
import { ENCLOSURE_TITLE, isEnclosureScheduleSheet, isWallFieldSheet, wallClosetKeysOnSheet, WALL_FIELD_TITLE } from "../document/wall-fields/sheets.ts";
import { SET_SCHEDULE_INFO, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { panelLayoutPages, PANEL_SECTION } from "../document/panel-sheets.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { TYPICAL_KIND_INFO, TYPICAL_KINDS, type TypicalKind } from "../document/typicals.ts";
import { issuedSheets, renderIssuePdf, inspectIssuePdf } from "../document/print.ts";
import { ArgsError, arg, bool, flag, num, type Args } from "./args.ts";
import { AgentError, openJob } from "./session.ts";
import { resolveUnderRoot } from "../document/jobs-root.ts";
import { canExportDxf, pageDxf } from "../document/dxf-page.ts";
import { loadPlanText } from "../document/plan-text-read.ts";
import { findSheetRef } from "./refs.ts";
import { read, write, type Command, type Ctx } from "./command-types.ts";
import { canLock, isLocked } from "../document/recipes/page-state.ts";
import { pageOutOfDate } from "../document/recipes/out-of-date.ts";
import { markDiff, pageChanges } from "../document/recipes/compare.ts";
import { hasMarks } from "../document/recipes/page-marks.ts";
import { canDetach } from "../document/recipes/detach.ts";
import { pdfPageToPng } from "./render.ts";
import { readPdfText } from "./plan-text.ts";
import { cropCuts, cropCutsNote } from "./crop-cuts.ts";
import { readCrop, viewportCropToPaper, type Crop } from "./page-crop.ts";
import { withPlanRoomsCli } from "./plan-rooms-cli.ts";
import { settleNotesForIssue } from "./notes-settle-cli.ts";
import { pageItems } from "./page-items.ts";
import { typedTitle } from "../document/recipes/generated.ts";
import { buildDiagramModel } from "../document/system-page/diagram-model.ts";

/**
 * Pages for agents (BUILD-PLAN slice 9): every page with what makes it and
 * what he drew on it, one page's items with their Refs and sources, and one
 * page drawn by Issue's own code, to look at. Plot's generated pages carry
 * a recipe and a key, the names `docs/ui/ux-architecture/generated-pages.md`
 * gives them: `riser`, `wallLayout`, `panelType`, `schedule`, `detail` ...
 */

export type PageKind = {
  /** What the page shows, in one word: "riser", "wallLayout", "floorPlan". */
  readonly kind: string;
  /** The recipe Plot draws it with; null for a page he draws himself. */
  readonly recipe: string | null;
  /** What the page shows, for a generated page: "riser:1", "wall:<closet id>", "panelType:<ACP device id>". */
  readonly key: string | null;
};

export function sectionOf(document: PlotDocument, sheet: Sheet): string {
  return document.sections.find((section) => section.sheets.some((one) => one.id === sheet.id))?.letter ?? drawingNumber(sheet.id).charAt(0);
}

const made = (kind: string, key: string, recipe = kind): PageKind => ({ kind, recipe, key });

export function pageKind(document: PlotDocument, sheet: Sheet): PageKind {
  const letter = sectionOf(document, sheet);
  if (isFrontSheet(sheet)) return made(sheet.kind, sheet.kind);
  if (sheet.kind === "cover" || sheet.kind === "legend" || sheet.kind === "drawingList") return { kind: sheet.kind, recipe: null, key: null };
  // A page Plot draws carries its recipe and key (slice 7); the rest works them out from its place.
  if (sheet.generated) return made(sheet.generated.recipe, sheet.generated.key);
  if (isRiserSheet(sheet)) return made("riser", `riser:${riserPageIndex(document, sheet) + 1}`);
  if (isPatchingSheet(sheet)) return made("patching", `patching:${patchingPageIndex(sheet) + 1}`);
  if (isSetScheduleSheet(sheet)) return made("schedule", `schedule:${setScheduleKindOfSheet(sheet)}:${setSchedulePageOf(document.sections, sheet) + 1}`);
  if (sheet.kind === "schedule") return made("table", `table:${sheet.sheetTable?.kind ?? "none"}`);
  if (isWallFieldSheet(sheet)) {
    if (isEnclosureScheduleSheet(document, sheet)) return made("enclosureSchedule", "enclosure");
    const closet = wallClosetKeysOnSheet(document, sheet)[0];
    return made("wallLayout", `wall:${closet ?? "none"}`);
  }
  if (isDetailSheet(sheet) && letter === PANEL_SECTION) {
    const index = (document.sections.find((section) => section.letter === letter)?.sheets ?? []).filter(isDetailSheet).findIndex((one) => one.id === sheet.id);
    const page = panelLayoutPages(document, (id) => typicalSheetOf(document, id))[index];
    if (page?.kind === "type") return made("panelType", `panelType:${page.type.builds[0]?.panel.device.id ?? page.type.letter}`);
    return made("boardSchedule", `boardSchedule:${page ? page.index + 1 : index + 1}`);
  }
  if (isDetailSheet(sheet)) {
    const kind = detailKindOf(letter, document.sections);
    const index = (document.sections.find((section) => section.letter === letter)?.sheets ?? []).filter(isDetailSheet).findIndex((one) => one.id === sheet.id);
    return made("detail", `detail:${kind ?? letter}:${index + 1}`);
  }
  if (sheet.kind === "plan") return { kind: letter === "B" ? "floorPlan" : "drawing", recipe: null, key: null };
  return { kind: sheet.kind, recipe: null, key: null };
}

/** A title Plot wrote: "Riser", "Door Details 2 of 3", "Panel Type A Layout Details", "Enclosure Schedule". */
function plotTitles(document: PlotDocument, sheet: Sheet, kind: PageKind): string[] {
  const part = (kind.key ?? "").split(":");
  switch (kind.kind) {
    case "cover":
    case "drawingList":
      return [FRONT_TITLES[kind.kind]];
    case "legend":
      return [FRONT_TITLES.legend, COMBINED_TITLE];
    case "riser":
      return [riserLayout(document).pages[riserPageIndex(document, sheet)]?.title ?? "Riser"];
    case "systemDiagram":
      // A page of paging and clocks takes its systems' names (diagram-model.ts titleOf, fixes 181).
      return ["Security Systems Diagram", "System Diagram", buildDiagramModel(document as never).title];
    case "patching":
      return [PATCHING_TITLE];
    case "schedule":
      return [SET_SCHEDULE_INFO[part[1] as SetScheduleKind]?.title ?? ""];
    case "enclosureSchedule":
      return [ENCLOSURE_TITLE];
    case "wallLayout":
      return [WALL_FIELD_TITLE];
    case "panelType":
    case "boardSchedule":
      return ["Panel Type", "Access Control Board Schedule"];
    case "detail":
      return [TYPICAL_KINDS.find((item) => item === part[1]) ? TYPICAL_KIND_INFO[part[1] as TypicalKind].sheetTitle : ""];
    default:
      return [];
  }
}

/** What he drew or typed on the page: "2 Shapes", "3 Notes", "1 Marker", "typed title" (a title Plot did not write). Empty when nothing. */
export function handWork(document: PlotDocument, sheet: Sheet, kind: PageKind): string[] {
  const out: string[] = [];
  const count = (n: number, one: string) => (n > 0 ? [`${n} ${one}${n === 1 ? "" : "s"}`] : []);
  out.push(...count(sheet.shapes.length, "Shape"), ...count(sheet.notes?.notes.length ?? 0, "Note"), ...count(sheet.markers.length, "Marker"));
  const ours = plotTitles(document, sheet, kind).filter(Boolean);
  const title = sheet.titleBlock.drawingTitle || sheet.name;
  const typed = sheet.generated ? typedTitle(sheet) : ours.length > 0 && !ours.some((base) => title.startsWith(base));
  if (typed) out.push("typed title");
  return out;
}

export function pageList(document: PlotDocument) {
  const issued = new Set(issuedSheets(document).map((sheet) => sheet.id));
  return {
    pages: allSheets(document).map((sheet) => {
      const kind = pageKind(document, sheet);
      return {
        sheet: drawingNumber(sheet.id),
        title: sheet.titleBlock.drawingTitle || sheet.name,
        ...kind,
        generated: kind.recipe !== null,
        handWork: handWork(document, sheet, kind),
        printed: issued.has(sheet.id),
        ...stateOf(document, sheet),
      };
    }),
  };
}

export function pageShow(document: PlotDocument, ref: string) {
  const sheet = findSheetRef(document, ref);
  const kind = pageKind(document, sheet);
  return { sheet: drawingNumber(sheet.id), title: sheet.titleBlock.drawingTitle || sheet.name, ...kind, generated: kind.recipe !== null, handWork: handWork(document, sheet, kind), ...stateOf(document, sheet), ...pageItems(document, sheet, kind) };
}

/** Slice 13: live, locked (with when and for which revision, and whether the job has moved on), or detached from a recipe. */
export function stateOf(document: PlotDocument, sheet: Sheet) {
  if (sheet.detachedFrom) return { state: "detached" as const, detachedFrom: { recipe: sheet.detachedFrom.recipe, key: sheet.detachedFrom.key } };
  if (!sheet.generated) return {};
  if (!isLocked(sheet)) return { state: "live" as const };
  const lock = sheet.generated.lock!;
  return { state: "locked" as const, lockedAt: lock.at, ...(lock.revision ? { lockedFor: lock.revision } : {}), outOfDate: pageOutOfDate(document, sheet) };
}

/** The Sheets a state command acts on: the named ones, or with --all every page Plot draws. */
function pagesNamed(document: PlotDocument, args: Args, all: (sheet: Sheet) => boolean): Sheet[] {
  const named = args.positional.slice(1);
  if (bool(args, "all")) {
    if (named.length > 0) throw new ArgsError("Name pages or give --all, not both.");
    return allSheets(document).filter(all);
  }
  if (named.length === 0) throw new ArgsError("Name a page, like C01, or give --all.");
  return named.map((ref) => findSheetRef(document, ref));
}

function pageCompare(document: PlotDocument, ref: string) {
  const sheet = findSheetRef(document, ref);
  const number = drawingNumber(sheet.id);
  if (!isLocked(sheet)) throw new AgentError(`${number} is not locked, so there is nothing to compare. Lock it with plot page lock <job> ${number}.`);
  const outOfDate = pageOutOfDate(document, sheet);
  if (!hasMarks(sheet)) return { sheet: number, outOfDate, note: "This page does not list each change. Render it with page render to look." };
  const changes = pageChanges(document, sheet).map((change) => ({ ...change, x: +change.x.toFixed(3), y: +change.y.toFixed(3), w: +change.w.toFixed(3), h: +change.h.toFixed(3) }));
  // Words the locked page printed that Plot no longer prints, as the desk strikes them through.
  const goneWords = isRiserSheet(sheet) ? [] : markDiff(document, sheet).gone.flatMap((mark) => (mark.k === "text" ? [mark.text] : []));
  return { sheet: number, outOfDate, changes, ...(goneWords.length ? { goneWords } : {}) };
}

/**
 * The crop box on the paper. `--crop` is paper inches from the paper's top left corner, as the PNG shows it;
 * `--viewport-crop` is Viewport inches, like a Device's spot, and Plot works out the paper box (page-crop.ts).
 */
function cropOf(args: Args, paper: { widthIn: number; heightIn: number }, sheet: Sheet): Crop | undefined {
  const paperValue = flag(args, "crop");
  const viewValue = flag(args, "viewport-crop");
  if (paperValue !== undefined && viewValue !== undefined) throw new ArgsError("Give --crop (paper inches) or --viewport-crop (Viewport inches), not both.");
  const value = paperValue ?? viewValue;
  if (value === undefined) return undefined;
  const name = paperValue !== undefined ? "crop" : "viewport-crop";
  let asked: Crop;
  try {
    asked = readCrop(value, name, paperValue !== undefined ? "in inches from the paper's top left corner" : "in Viewport inches, like a Device's spot");
  } catch (error) {
    throw new ArgsError((error as Error).message);
  }
  const crop = paperValue !== undefined ? asked : viewportCropToPaper(sheet, asked, paper);
  const { x, y, w, h } = crop;
  if (x < -1e-6 || y < -1e-6 || x + w > paper.widthIn + 1e-6 || y + h > paper.heightIn + 1e-6) {
    const size = `The page is ${+paper.widthIn.toFixed(2)} x ${+paper.heightIn.toFixed(2)} in.`;
    if (paperValue !== undefined) throw new ArgsError(`--crop ${value} runs off the paper. ${size} --crop is paper inches; for Viewport inches, like a Device's spot, use --viewport-crop.`);
    throw new ArgsError(`--viewport-crop ${value} runs off the paper: it is ${x},${y},${w},${h} on the paper. ${size}`);
  }
  return { x: Math.max(0, x), y: Math.max(0, y), w, h };
}

/** "--png" alone writes C01.png in the current folder; "--png x.png" writes there. */
function outPath(args: Args, name: string, number: string, ext: string): string | undefined {
  const value = flag(args, name);
  if (value === undefined) return undefined;
  return path.resolve(value === "true" ? `${number}.${ext}` : value);
}

const DPI = { min: 36, max: 300, standard: 100 };

/** Write one page as a DXF beside the PLT, named after the job and page unless --out names it. */
async function pageDxfCommand(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const sheet = findSheetRef(job.document, arg(args, 1, "the Sheet, like B01"));
  const number = drawingNumber(sheet.id);
  if (!canExportDxf(sheet)) throw new AgentError(`${number} has no drawing to export. Pick a plan or a page with marks on it from plot page list.`);
  const asked = flag(args, "out");
  if (asked !== undefined && (path.posix.isAbsolute(asked) || path.win32.isAbsolute(asked) || /[\\/]/.test(asked))) throw new ArgsError("Give --out a file name, like B01.dxf, not a path. The DXF goes in the job folder.");
  // The same Page a render prints: notes in their corner, tags clear of them and of the plan's words.
  const printed = await withPlanRoomsCli(await settleNotesForIssue(job.document));
  const { text, report } = pageDxf(printed, sheet.id, await loadPlanText(sheet).catch(() => undefined));
  const name = asked ?? report.fileName;
  const file = resolveUnderRoot(ctx.root, path.join(path.dirname(job.relative), name.toLowerCase().endsWith(".dxf") ? name : `${name}.dxf`));
  writeFileSync(file, text);
  return { dxf: path.relative(ctx.root, file), ...report, fileName: path.basename(file) };
}

export async function pageRender(ctx: Ctx, args: Args) {
  const document = read(ctx, args, (doc) => doc);
  const sheet = findSheetRef(document, arg(args, 1, "the Sheet, like C01"));
  const number = drawingNumber(sheet.id);
  const issued = issuedSheets(document);
  const index = issued.findIndex((one) => one.id === sheet.id);
  if (index < 0 && sheet.inSet === false) throw new AgentError(`${number} is a draft, out of the set, so Issue does not print it. Put it back with plot sheet set <job> ${number} --in-set on.`);
  if (index < 0) throw new AgentError(`${number} is a ${sheet.kind} Sheet, and Issue does not print those. Pick a page from plot page list where printed is true.`);
  const dpi = num(args, "dpi") ?? DPI.standard;
  if (dpi < DPI.min || dpi > DPI.max) throw new ArgsError(`--dpi takes ${DPI.min} to ${DPI.max}, not ${dpi}.`);
  const pdfFile = outPath(args, "pdf", number, "pdf");
  const pngFile = outPath(args, "png", number, "png") ?? (pdfFile ? undefined : path.resolve(`${number}.png`));
  // The page as Issue prints it: notes he never moved in their blank corner, blank Locations named from the plan.
  const printed = await withPlanRoomsCli(await settleNotesForIssue(document));
  const pdf = await renderIssuePdf(printed, { kind: "range", from: index + 1, to: index + 1 });
  const paper = inspectIssuePdf(pdf).mediaBoxes[0] ?? { widthIn: 0, heightIn: 0 };
  const crop = cropOf(args, paper, sheet);
  if (pdfFile) writeFileSync(pdfFile, pdf);
  const picture = pngFile ? await pdfPageToPng(pdf, { dpi, ...(crop ? { crop } : {}) }) : null;
  if (pngFile && picture) writeFileSync(pngFile, picture.png);
  // A crop that starts inside a table column shows a wrapped row a line short (blind test 01, rounds 3 and 4): say so.
  const cuts = crop ? cropCuts((await readPdfText(pdf, [1]))[0]?.lines ?? [], crop, paper) : null;
  return {
    sheet: number,
    title: sheet.titleBlock.drawingTitle || sheet.name,
    page: `${index + 1} of ${issued.length}`,
    paper: { widthIn: +paper.widthIn.toFixed(3), heightIn: +paper.heightIn.toFixed(3) },
    ...(pngFile && picture ? { png: pngFile, dpi, widthPx: picture.widthPx, heightPx: picture.heightPx } : {}),
    ...(crop ? { crop } : {}),
    ...(cuts ? { cropCuts: { lines: cuts.lines, wider: cuts.wider }, note: cropCutsNote(cuts) } : {}),
    ...(pdfFile ? { pdf: pdfFile } : {}),
  };
}

export const PAGE_COMMANDS: Command[] = [
  {
    name: "page lock",
    usage: "plot page lock <job> <sheet>... | --all [--revision 1]",
    summary: "Lock pages Plot draws: each keeps its drawing as it is now while the job changes, and prints that way. --all locks every page Plot draws.",
    run: (ctx, args) => {
      arg(args, 0, "the job: a job folder or Folder/File.plt");
      return write(ctx, args, (document) => {
        const pages = pagesNamed(document, args, (sheet) => canLock(sheet) && !isLocked(sheet));
        const plain = pages.find((sheet) => !canLock(sheet));
        if (plain) throw new AgentError(`${drawingNumber(plain.id)} is a page you draw. Only pages Plot draws lock.`);
        const ids = pages.filter((sheet) => !isLocked(sheet)).map((sheet) => sheet.id);
        if (ids.length === 0) throw new AgentError("Those pages are locked already.");
        const revision = flag(args, "revision");
        return [{ type: "lockPages", sheetIds: ids, ...(revision ? { revision } : {}) }];
      }, "Lock pages");
    },
  },
  {
    name: "page update",
    usage: "plot page update <job> <sheet>... | --all",
    summary: "Put locked pages back to live: Plot's drawing now, with your hand changes kept. --all updates every locked page.",
    run: (ctx, args) => {
      arg(args, 0, "the job: a job folder or Folder/File.plt");
      return write(ctx, args, (document) => {
        const pages = pagesNamed(document, args, isLocked).filter(isLocked);
        if (pages.length === 0) throw new AgentError("None of those pages is locked.");
        return [{ type: "updatePages", sheetIds: pages.map((sheet) => sheet.id) }];
      }, "Update pages");
    },
  },
  {
    name: "page compare",
    usage: "plot page compare <job> <sheet>",
    summary: "What changed on a locked page since it was locked: outOfDate, and each changed area as the desk clouds it (a riser group, closet or backbone; elsewhere a box with its words or a table row), new or gone, with its box in Viewport inches; goneWords lists words Plot no longer prints.",
    run: (ctx, args) => read(ctx, args, (doc) => pageCompare(doc, arg(args, 1, "the Sheet, like C01"))),
  },
  {
    name: "page detach",
    usage: "plot page detach <job> <sheet>",
    summary: "Turn a riser, wall, panel, schedule or detail page into a plain Sheet of Shapes you can move: lines, boxes, curves and words as they print, grouped per item. One way: Plot stops drawing that page. A locked page detaches what it was locked to.",
    run: (ctx, args) => {
      arg(args, 0, "the job: a job folder or Folder/File.plt");
      return write(ctx, args, (document) => {
        const sheet = findSheetRef(document, arg(args, 1, "the Sheet, like C01"));
        if (!sheet.generated) throw new AgentError(`${drawingNumber(sheet.id)} is a page you draw already.`);
        if (!canDetach(sheet)) throw new AgentError(`${drawingNumber(sheet.id)} has no Shape form yet. Lock it to keep it as it is.`);
        return [{ type: "detachPage", sheetId: sheet.id }];
      }, "Detach page");
    },
  },
  {
    name: "page list",
    usage: "plot page list <job>",
    summary: "Every page: its number and title, what it shows (kind), the recipe and key Plot draws it from (null for a page you draw), whether Plot made it, the hand work on it (Shapes, Notes, Markers, a typed title), and whether Issue prints it.",
    run: (ctx, args) => read(ctx, args, pageList),
  },
  {
    name: "page show",
    usage: "plot page show <job> <sheet>",
    summary: "One page's items with their Refs and where each comes from: a riser's groups with their Devices, closets and backbones; a wall layout's boxes and what lands on them; a panel's boards and doors; a detail Sheet's Typicals; a schedule page's rows; a plan's Devices.",
    run: (ctx, args) => read(ctx, args, (doc) => pageShow(doc, arg(args, 1, "the Sheet, like C01"))),
  },
  {
    name: "page render",
    usage: "plot page render <job> <sheet> [--png file.png] [--pdf file.pdf] [--dpi 100] [--crop x,y,w,h | --viewport-crop x,y,w,h]",
    summary: "Draw one page with Issue's own code, so it matches that page of the issued PDF. Writes a PNG (C01.png in this folder unless you name one), the one-page PDF with --pdf, or both. --dpi sets the PNG's detail (36 to 300); --crop is a box on the paper, in paper inches from its top left corner (the 11x17 page is 17 x 11 in, so these are not the Sheet's inches); --viewport-crop is a box in Viewport inches, like a Device's spot, and the reply's crop gives it on the paper.",
    run: pageRender,
  },
  {
    name: "page dxf",
    usage: "plot page dxf <job> <sheet> [--out name.dxf]",
    summary: "Write one drawn page as a DXF for AutoCAD, in the job folder. A page with a Drawing Scale is in real inches of the building, so a 20 ft wall measures 20'-0\"; a page with no scale is in paper inches. Each Layer is a DXF layer (off where the page hides it), each Block a block with its Tag. The floor plan is not inside; the reply lists what the file left out.",
    run: pageDxfCommand,
  },
];
