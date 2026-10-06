import { writeFileSync } from "node:fs";
import path from "node:path";
import type { PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { COMBINED_TITLE, FRONT_TITLES, isFrontSheet } from "../document/front-sheets.ts";
import { isRiserSheet, riserLayout, riserPageIndex } from "../document/riser/riser-sheets.ts";
import { isPatchingSheet, patchingPageIndex, PATCHING_TITLE } from "../document/patching.ts";
import { isSetScheduleSheet, setScheduleKindOfSheet, setSchedulePageOf } from "../document/set-schedules/sheets.ts";
import { isDetailSheet } from "../document/detail-sheets.ts";
import { ENCLOSURE_TITLE, isEnclosureScheduleSheet, isWallFieldSheet, wallClosetKeysOnSheet, WALL_FIELD_TITLE } from "../document/wall-fields/sheets.ts";
import { SET_SCHEDULE_INFO, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { panelLayoutPages, PANEL_SECTION } from "../document/panel-sheets.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { TYPICAL_KIND_INFO, TYPICAL_KINDS, type TypicalKind } from "../document/typicals.ts";
import { issuedSheets, renderIssuePdf, inspectIssuePdf } from "../document/print.ts";
import { ArgsError, arg, flag, num, type Args } from "./args.ts";
import { AgentError } from "./session.ts";
import { findSheetRef } from "./refs.ts";
import { read, type Command, type Ctx } from "./command-types.ts";
import { pdfPageToPng } from "./render.ts";
import { pageItems } from "./page-items.ts";
import { typedTitle } from "../document/recipes/generated.ts";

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
    const kind = TYPICAL_KINDS.find((item) => TYPICAL_KIND_INFO[item].section === letter);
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
      };
    }),
  };
}

export function pageShow(document: PlotDocument, ref: string) {
  const sheet = findSheetRef(document, ref);
  const kind = pageKind(document, sheet);
  return { sheet: drawingNumber(sheet.id), title: sheet.titleBlock.drawingTitle || sheet.name, ...kind, generated: kind.recipe !== null, handWork: handWork(document, sheet, kind), ...pageItems(document, sheet, kind) };
}

type Crop = { x: number; y: number; w: number; h: number };

function cropOf(args: Args, paper: { widthIn: number; heightIn: number }): Crop | undefined {
  const value = flag(args, "crop");
  if (value === undefined) return undefined;
  const parts = value.split(",").map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) throw new ArgsError(`--crop takes four numbers in inches, x,y,w,h from the paper's top left corner, like 2,3,10,8. You gave "${value}".`);
  const [x, y, w, h] = parts as [number, number, number, number];
  if (w <= 0 || h <= 0) throw new ArgsError("--crop needs a width and height above 0.");
  if (x < 0 || y < 0 || x + w > paper.widthIn + 1e-6 || y + h > paper.heightIn + 1e-6) {
    throw new ArgsError(`--crop ${value} runs off the paper. The page is ${+paper.widthIn.toFixed(2)} x ${+paper.heightIn.toFixed(2)} in.`);
  }
  return { x, y, w, h };
}

/** "--png" alone writes C01.png in the current folder; "--png x.png" writes there. */
function outPath(args: Args, name: string, number: string, ext: string): string | undefined {
  const value = flag(args, name);
  if (value === undefined) return undefined;
  return path.resolve(value === "true" ? `${number}.${ext}` : value);
}

const DPI = { min: 36, max: 300, standard: 100 };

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
  const pdf = await renderIssuePdf(document, { kind: "range", from: index + 1, to: index + 1 });
  const paper = inspectIssuePdf(pdf).mediaBoxes[0] ?? { widthIn: 0, heightIn: 0 };
  const crop = cropOf(args, paper);
  if (pdfFile) writeFileSync(pdfFile, pdf);
  const picture = pngFile ? await pdfPageToPng(pdf, { dpi, ...(crop ? { crop } : {}) }) : null;
  if (pngFile && picture) writeFileSync(pngFile, picture.png);
  return {
    sheet: number,
    title: sheet.titleBlock.drawingTitle || sheet.name,
    page: `${index + 1} of ${issued.length}`,
    paper: { widthIn: +paper.widthIn.toFixed(3), heightIn: +paper.heightIn.toFixed(3) },
    ...(pngFile && picture ? { png: pngFile, dpi, widthPx: picture.widthPx, heightPx: picture.heightPx } : {}),
    ...(crop ? { crop } : {}),
    ...(pdfFile ? { pdf: pdfFile } : {}),
  };
}

export const PAGE_COMMANDS: Command[] = [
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
    usage: "plot page render <job> <sheet> [--png file.png] [--pdf file.pdf] [--dpi 100] [--crop x,y,w,h]",
    summary: "Draw one page with Issue's own code, so it matches that page of the issued PDF. Writes a PNG (C01.png in this folder unless you name one), the one-page PDF with --pdf, or both. --dpi sets the PNG's detail (36 to 300); --crop is a box on the paper in inches from its top left corner.",
    run: pageRender,
  },
];
