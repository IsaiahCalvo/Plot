import { pagePictureShapes } from "../document/move-plan.ts";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { picturePixels } from "./picture-pixels.ts";
import { pdfPageScan, type PdfScan } from "./pdf-scan-picture.ts";
import { planPartPng } from "./plan-part.ts";
import { ownKeyPlanBox } from "../document/plan-furniture.ts";
import path from "node:path";
import { largestFittingScale, printedScalesIn } from "../document/printed-scale.ts";
import { printedClaimArg, printedClaimHint } from "./printed-claim.ts";
import { graphicScaleOf } from "../document/graphic-scale.ts";
import { pdfBytesMeasure } from "../document/pdf-measure.ts";
import { smallPlanHint } from "../document/plan-paper-hint.ts";
import { drawingScaleForSheet, formatPhysicalScale, modernScaleLabel, pageScaleOf, physicalScaleOfLabel, sameUnderlaySource, scaleLabelOnPaper, scaleOfLabel, standardScales, type StandardScale } from "../document/scale.ts";
import { classifyUnderlay, decodeUnderlayBytes, encodeUnderlayBytes, type PlaceUnderlayInput } from "../document/underlay.ts";
import { planMeasure, underlayInkShare } from "./plan-tone.ts";
import { trimClip, trimWorthIt } from "../document/ink-box.ts";
import { clampTurn, findTilt, MAX_TURN_DEG } from "../document/scan-tilt.ts";
import { clampDarken, clampGround, clampSpeckIn, cleansTones, cleanScan, turnOnly, DEFAULT_ERASE_TOLERANCE, DEFAULT_SPECK_IN, encodeScanPng, hexColor, parseErase, flattenPhoto, MAX_SPECK_IN, measureGround, type ScanClean } from "../document/scan-clean.ts";
import { normalizeClip, type UnderlayClip } from "../document/underlay-clip.ts";
import { sameUnderlaySize } from "../document/underlay-carry.ts";
import { allSheets, drawingNumber, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
import { planTurnRefusal, turnedPdfBytes } from "../document/turn-plan.ts";
import { drawnPastViewport, leveledPlanBytes, levelTurnOf, planLevelRefusal } from "../document/level-plan.ts";
import { arg, ArgsError, bool, flag, need, num, parsePairArg, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { planScaleOf } from "../document/pathways.ts";
import { read, write, type Command, type Ctx } from "./command-types.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { planPastViewport, planView } from "./describe.ts";
import { AgentError, openJob } from "./session.ts";
import { onSheet, readPdfDrawing, readPdfText, registerOnSheet, type PageText, type Registration } from "./plan-text.ts";
import { legendOf, readPdfMarks, shxLinesOf, spotsOf, withLegendFrom, type MarkLegend, type PlanMark } from "./plan-marks.ts";
import { photoPage } from "./photo-page.ts";
import { giveFormPictures } from "../document/pdf-form-pictures.ts";
import { countPdfMarks } from "../document/pdf-marks.ts";

/**
 * The floor plan under a plan Sheet (its Underlay) and its Drawing Scale, as
 * Place Floor Plan and Set Scale do in the desk (CLI-E2E). The desk reads the
 * file in the browser; here Node reads it: a PDF's page size, page count and
 * printed scale through pdf.js's legacy build, an image's size from its header.
 */

type PdfPage = { getViewport(o: { scale: number }): { width: number; height: number; transform?: number[] }; getTextContent(): Promise<{ items: readonly { str?: string }[] }> };
type PdfFile = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> };
type Pdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfFile> } };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";

/** `filePage`: a page of a many-page PDF kept alone, as page 1 of 1; the page and count it had in the file he named. */
type Inspected = { input: PlaceUnderlayInput; printed: number | null; dpi?: number; filePage?: { page: number; pages: number } };

/**
 * The one page a Sheet shows, as its own PDF (Kent Place: a 44-page set stored
 * whole for each Sheet). Null when pdf-lib can't copy it:
 * the whole file goes in then, as before.
 */
async function onlyPage(bytes: Uint8Array, page: number): Promise<Uint8Array | null> {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const { loadBroughtPdf } = await import("../document/pdf-unlock.ts");
    const { copyPageKeepingLayers } = await import("../document/pdf-plan-layers.ts");
    const from = await loadBroughtPdf(bytes);
    const to = await PDFDocument.create({ updateMetadata: false });
    to.addPage(copyPageKeepingLayers(from, to, page - 1));
    const out = await to.save();
    return out.length < bytes.length ? out : null;
  } catch {
    return null;
  }
}

async function inspectPdf(file: string, bytes: Uint8Array, page: number, whole = false): Promise<Inspected> {
  const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
  let pdf: PdfFile;
  try {
    pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: bytes.slice(), disableAutoFetch: true, disableStream: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  } catch {
    throw new Error(`Plot can't read ${path.basename(file)} as a PDF.`);
  }
  try {
    if (page > pdf.numPages) throw new ArgsError(`${path.basename(file)} has ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"}. Pick --page 1 to ${pdf.numPages}.`);
    const one = await pdf.getPage(page);
    const view = one.getViewport({ scale: 1 });
    const text = (await one.getTextContent()).items.map((item) => item.str ?? "").join(" ");
    // AutoCAD SHX words live in hidden comments (plan-marks.ts shxLinesOf): read them for the scale note and the bar.
    const shx = await shxWordsOf(one, view);
    const single = pdf.numPages > 1 && !whole ? await onlyPage(bytes, page) : null;
    return {
      input: single
        ? { fileName: path.basename(file), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(single), page: 1, pageCount: 1, sourceWidth: view.width, sourceHeight: view.height }
        : { fileName: path.basename(file), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page, pageCount: pdf.numPages, sourceWidth: view.width, sourceHeight: view.height },
      // No scale note in the words (outlined text, or none): the scale the PDF stores for measuring, if any.
      printed: printedScalesIn(`${text} ${shx.map((line) => line.text).join(" ")}`)[0] ?? graphicScaleOf(shx) ?? (await pdfBytesMeasure(bytes, page - 1))?.paperInPerWorldIn ?? null,
      ...(single ? { filePage: { page, pages: pdf.numPages } } : {}),
    };
  } finally {
    await pdf.destroy();
  }
}

/** The scales a one-page PDF states, as `sheet plan` reads them: its notes, else the scale it stores for measuring. */
export async function pageScaleNotes(pdf: Uint8Array): Promise<readonly number[]> {
  const words = (await readPdfText(pdf, [1]))[0]?.lines.map((line) => line.text).join(" ") ?? "";
  const notes = printedScalesIn(words);
  const stored = notes.length ? undefined : (await pdfBytesMeasure(pdf, 0))?.paperInPerWorldIn;
  return stored ? [stored] : notes;
}

/** A page's AutoCAD SHX word runs, none when pdf.js can't read its comments. */
async function shxWordsOf(page: unknown, view: { transform?: number[] }): Promise<ReturnType<typeof shxLinesOf>> {
  try {
    const one = page as { getAnnotations?(o?: { intent?: string }): Promise<Parameters<typeof shxLinesOf>[0]> };
    return one.getAnnotations && view.transform ? shxLinesOf(await one.getAnnotations({ intent: "display" }), view.transform) : [];
  } catch {
    return [];
  }
}

/**
 * What placement says about a PDF page beyond its scale (KAL-671): the customer's marks on it, which show on
 * the Customer marks Layer, and a warning when it reads as a page of photos, not a floor plan (photo-page.ts).
 */
async function placedPdfLook(bytes: Uint8Array, page: number, asked: number): Promise<{ markCount: number; marks?: string; photos?: string }> {
  let markCount = 0;
  try {
    const { loadBroughtPdf } = await import("../document/pdf-unlock.ts");
    const doc = await loadBroughtPdf(bytes);
    await giveFormPictures(doc, page - 1);
    markCount = countPdfMarks(doc, page - 1);
  } catch {
    markCount = 0;
  }
  const photos = await photoPage(bytes, page);
  return {
    markCount,
    ...(markCount > 0 ? { marks: `Page ${asked} has ${markCount} mark${markCount === 1 ? "" : "s"} someone drew on the PDF, such as dots or comments. They show over the plan on the Customer marks Layer. Read them with plot plan text.` } : {}),
    ...(photos ? { photos: `Page ${asked} looks like a page of photos, not a floor plan: it holds ${photos} pictures and almost no lines. Check that you picked the right file and page.` } : {}),
  };
}

import { imageSize } from "../document/image-size.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";
export { imageSize };

async function inspectFile(file: string, page: number, whole = false): Promise<Inspected> {
  if (!existsSync(file)) throw new ArgsError(`There is no file ${file}. Give the floor plan's full path.`);
  const bytes = new Uint8Array(readFileSync(file));
  if (bytes.length === 0) throw new ArgsError(`${path.basename(file)} is empty.`);
  const ext = path.extname(file).toLowerCase();
  if (ext === ".dxf" || ext === ".dwg") {
    // A DXF goes on as a one-page PDF of its lines, which stores the scale it is drawn at (document/dxf-to-pdf.ts).
    // A DWG is read into a DXF first (document/dwg-read.ts).
    if (page !== 1) throw new ArgsError(`A ${ext.slice(1).toUpperCase()} has one page. Leave out --page.`);
    const { dxfToPdf } = await import("../document/dxf-to-pdf.ts");
    const { looksLikeDwg } = await import("../document/dxf-tags.ts");
    const dwg = looksLikeDwg(bytes) ? await import("../document/dwg-read.ts") : null;
    let skipped = 0;
    const fail = (error: unknown): never => {
      const words = dwg ? dwg.dwgWords(error, skipped).message : error instanceof Error ? error.message : "";
      throw new ArgsError(words || `Plot can't read ${path.basename(file)}.`);
    };
    const read = dwg ? await dwg.dwgToDxf(bytes).catch(fail) : null;
    skipped = read?.skipped ?? 0;
    const dxf = read?.dxf ?? bytes;
    const made = await dxfToPdf(dxf, path.basename(file)).catch(fail);
    return inspectPdf(file, made.bytes, 1, whole);
  }
  const mimeType = ext === ".pdf" ? "application/pdf" : ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "";
  if (!mimeType) throw new ArgsError("A floor plan is a PDF, DXF, DWG, PNG or JPEG file.");
  if (classifyUnderlay({ fileName: file, mimeType }) === "pdf") return inspectPdf(file, bytes, page, whole);
  if (page !== 1) throw new ArgsError("An image has one page. Leave out --page.");
  const size = imageSize(bytes);
  if (!size) throw new Error(`Plot can't read ${path.basename(file)} as an image.`);
  const dpi = imageDpi(bytes);
  return { input: { fileName: path.basename(file), mimeType, bytesBase64: encodeUnderlayBytes(bytes), page: 1, sourceWidth: size.width, sourceHeight: size.height }, printed: null, ...(dpi ? { dpi } : {}) };
}

/**
 * Pixels per inch a PNG (pHYs) or JPEG (JFIF) header states, or null: a scan saved at 300 dpi says so,
 * and that is what turns a printed scale into a size for a picture.
 */
export function imageDpi(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    for (let at = 8; at + 12 <= bytes.length; ) {
      const size = view.getUint32(at);
      const type = String.fromCharCode(bytes[at + 4]!, bytes[at + 5]!, bytes[at + 6]!, bytes[at + 7]!);
      if (type === "pHYs" && size >= 9) {
        const perMetre = view.getUint32(at + 8);
        return bytes[at + 16] === 1 && perMetre > 0 ? Math.round(perMetre * 0.0254 * 100) / 100 : null;
      }
      if (type === "IDAT" || type === "IEND") return null;
      at += 12 + size;
    }
    return null;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes.length > 18 && bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.slice(6, 10)) === "JFIF") {
    const units = bytes[13];
    const x = view.getUint16(14);
    if (!(x > 1)) return null;
    return units === 1 ? x : units === 2 ? Math.round(x * 2.54 * 100) / 100 : null;
  }
  return null;
}

/** The paper a job's set prints on, so a typed or picked scale reads true there (S11: Arch D). */
function paperOf(doc: PlotDocument): "half" | "arch-d" {
  return doc.printPaper === "ansiB" ? "half" : "arch-d";
}

function scaleArg(args: Args, name: string, paper: "half" | "arch-d"): number | undefined {
  const label = flag(args, name);
  if (label === undefined) return undefined;
  const value = scaleOfLabel(label.replace(/[”″]/g, '"').replace(/[’′]/g, "'"), paper);
  if (value === null) throw new ArgsError(`--${name} takes a scale like 1/8" = 1'-0", 1" = 20'-0" or 1:250, not "${label}".`);
  return value;
}

/**
 * --shrunk: the page shows the architect's sheet smaller than it printed, as a System Surveyor page does, so its
 * scale note is not the page's. 51% (or 0.51) is the page's inches per inch of the real sheet; 24x36 says the page
 * shows a whole 24 x 36 sheet, fitted. Hub job 163 gap 7 worked this out by hand from the title strip.
 */
function shrunkScale(args: Args, native: number | null, page: { w: number; h: number } | null): number | null {
  const given = flag(args, "shrunk");
  if (given === undefined) return native;
  if (native === null) throw new ArgsError("--shrunk goes with --printed (the scale printed on the architect's sheet), or a page that prints its scale.");
  const text = given.trim().toLowerCase();
  const percent = /^(\d+(?:\.\d+)?)\s*%$/.exec(text);
  const factor = /^\d*\.?\d+$/.test(text) ? Number(text) : null;
  const sheet = /^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)$/.exec(text);
  const k = percent ? Number(percent[1]) / 100 : factor ?? (sheet ? shrinkOfSheet(page, Number(sheet[1]), Number(sheet[2])) : NaN);
  if (!(k > 0 && k <= 4)) throw new ArgsError(`--shrunk takes how big the page shows the architect's sheet: a percent like 51%, a factor like 0.51, or the real sheet's size like 24x36. "${given}" is not one.`);
  return native * k;
}

/** How big a page shows a whole sheet of that size, fitted. */
function shrinkOfSheet(page: { w: number; h: number } | null, a: number, b: number): number {
  if (!page || !(a > 0 && b > 0)) return NaN;
  const [short, long] = a < b ? [a, b] : [b, a];
  const [ps, pl] = page.w < page.h ? [page.w, page.h] : [page.h, page.w];
  return Math.min(ps / short, pl / long);
}

/** --printed: the scale on the architect's page, physical inches, not a Plot Drawing Scale. */
function physicalScaleArg(args: Args, name: string): number | undefined {
  const label = flag(args, name);
  if (label === undefined) return undefined;
  const value = physicalScaleOfLabel(label.replace(/[”″]/g, '"').replace(/[’′]/g, "'"));
  if (value === null) throw new ArgsError(`--${name} takes a scale like 1/8" = 1'-0", 1" = 20'-0" or 1:250, not "${label}".`);
  return value;
}

const PLAN_USAGE ='plot sheet plan <job> <sheet> --file /full/path/plan.pdf [--page 2] [--printed "1/8\\" = 1\'-0\\"" [--dpi 300] [--shrunk 51%]] [--scale "3/32\\" = 1\'-0\\"" | --fit] [--at x,y] [--crop x0,y0,x1,y1] [--whole-file] | --crop auto | --fit (the plan already there, as it is) | --file new.png --swap | --crop x0,y0,x1,y1 | --uncrop | --remove';

/** The Sheet's own plan written to a scratch file, so `sheet plan` can place it again as it now is (turned, levelled). */
function planOnSheetFile(ctx: Ctx, args: Args): string {
  const sheet = findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, "the Sheet, like B01"));
  const plan = sheet.viewport.underlay;
  if (!plan) throw new ArgsError(`${arg(args, 1, "")} has no floor plan yet. Give --file, the floor plan PDF or image.`);
  if (plan.source.pageCount > 1) throw new ArgsError(`${arg(args, 1, "")}'s plan is one page of a ${plan.source.pageCount}-page file. Give --file and --page to place it again.`);
  const dir = mkdtempSync(path.join(tmpdir(), "plot-plan-"));
  const ext = plan.source.mimeType === "application/pdf" ? ".pdf" : plan.source.mimeType === "image/png" ? ".png" : ".jpg";
  const base = path.basename(plan.source.fileName, path.extname(plan.source.fileName)) || "plan";
  const file = path.join(dir, `${base}${ext}`);
  writeFileSync(file, decodeUnderlayBytes(plan.source.bytesBase64));
  return file;
}

/** --crop: the part of the page to keep, points from the page's top left as it shows (after /Rotate), as plan text gives them. */
function cropArg(args: Args): UnderlayClip | undefined {
  const words = flag(args, "crop");
  if (words === undefined) return undefined;
  const n = words.split(",").map((part) => Number(part.trim()));
  if (n.length !== 4 || n.some((value) => !Number.isFinite(value))) {
    throw new ArgsError(`--crop takes x0,y0,x1,y1: two corners in points from the page's top left, like 60,170,1380,1060. "${words}" is not that.`);
  }
  return { x0: n[0]!, y0: n[1]!, x1: n[2]!, y1: n[3]! };
}
const SCALE_USAGE = 'plot sheet scale <job> <sheet> --from x,y --to x,y --length "240\'" [--snap "3/32\\" = 1\'-0\\""] [--pages this|all]  |  plot sheet scale <job> <sheet> --nts [off]  |  plot sheet scale <job> <sheet> --scale "1\\" = 20\'-0\\"" (no floor plan) | --scale none (takes the scale off, floor plan or not)  |  plot sheet scale <job> <sheet> --printed "3/32\\" = 1\'-0\\"" | --printed none (the scale the PDF plan says it is, alone or with --from --to --length)';

export const PLAN_COMMANDS: Command[] = [
  {
    name: "sheet plan",
    usage: PLAN_USAGE,
    summary:
"Put a floor plan (PDF page, DXF, PNG or JPEG) under a plan Sheet, as Place Floor Plan does. A DXF (text or binary) goes on as a PDF of its model space that stores the scale it is drawn at, so it needs no --printed. A PDF that prints its scale (or --printed) goes on at the largest standard scale that fits, or at --scale (a plan with no printed scale that you know is about 1\" = 30'-0\": --printed and --scale both 1\" = 30'-0\", in one step; engineering scales work too; a PNG or JPEG scan takes --printed too, sized by --dpi, its pixels per inch, or the dpi its file states); --shrunk says the page shows the architect's sheet smaller than it printed, so its scale note is not the page's (a System Surveyor page over the architect's plan): 51% or 0.51 is how big the page shows it, 24x36 says the page shows a whole 24 x 36 sheet, and the printed scale is shrunk to match (if you can't tell how big, place with --fit and set the scale off two points with sheet scale); --fit fits the page with no scale (set one with sheet scale); on a Sheet that already has a Drawing Scale and a page of the same size, --fit keeps that scale and box and the reply warns so, with the box to measure from (sheet resize-plan --fit refits it, Devices and all). --at x,y puts its top left corner there (Viewport inches): place one big floor on two Sheets at the same scale, each --at its own part, and each Sheet's key plan shows the whole floor with that Sheet's part hatched. --crop x0,y0,x1,y1 keeps only that part of the page (points from its top left as it shows, as plan text gives them), as AutoCAD XCLIP; --crop auto, with no --file, trims the plan already there to its drawing, a little paper kept round it (a scan's blank border, a photo's table edge); with --file the cropped part picks the scale and is centered. --crop alone crops the plan already there, --uncrop shows the whole page again. The reply gives where it sits, the Drawing Scale, and crop and shown when cropped. A page of a many-page PDF goes in as that page alone, so the job does not carry the whole set; --whole-file keeps the whole PDF (then sheet scale --pages all reaches the other Sheets on the same set). --file new.png --swap puts another picture of the same view in place of the picture plan there (a cleaner, sharper or larger copy): the plan keeps its spot, size, crop (carried into the new pixels), Drawing Scale and look, and nothing drawn on it moves; the new picture must have the old one's shape. --fit, --printed or --scale with no --file places the plan already there again as it now is: a plan turned with sheet rotate-plan keeps its turn (the file placed again would put it back as the file is). --remove takes it off.",
    run: async (ctx, args) => {
      if (bool(args, "remove")) return write(ctx, args, (doc) => [{ type: "removeUnderlay", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id }], "Remove floor plan");
      // --crop auto: Trim margins, the plan already there cropped to its drawing (ink-box.ts).
      if (flag(args, "crop")?.trim().toLowerCase() === "auto") return cropOnly(ctx, args, await trimmedCrop(ctx, args));
      const crop = cropArg(args);
      if (bool(args, "uncrop") || (crop && flag(args, "file") === undefined)) return cropOnly(ctx, args, crop);
      // No --file with --fit, --scale or --printed: the plan already on the Sheet is placed again, as it now is. A plan
      // turned with rotate-plan keeps its turn; placing the original file again put it back sideways (Minalex, hub job 149 gap 1).
      const again = flag(args, "file") === undefined && (bool(args, "fit") || flag(args, "scale") !== undefined || flag(args, "printed") !== undefined) ? planOnSheetFile(ctx, args) : null;
      const file = again ?? path.resolve(need(args, "file", "the floor plan PDF or image"));
      if (bool(args, "swap")) return swapPicture(ctx, args, file);
      const page = num(args, "page") ?? 1;
      if (!Number.isInteger(page) || page < 1) throw new ArgsError("--page takes a page number, 1 or more.");
      const seen = await inspectFile(file, page, bool(args, "whole-file"));
      // A picture states no scale and is fitted: --scale and --printed did nothing and the reply said ok (Manchester Phase 3, 34).
      // With its pixels per inch (--dpi, or its header) and --printed it goes on at scale (St John's gap 10).
      const pictureDpi = seen.input.mimeType !== "application/pdf" ? (flag(args, "dpi") !== undefined ? num(args, "dpi") : seen.dpi) : undefined;
      if (seen.input.mimeType !== "application/pdf" && (flag(args, "scale") !== undefined || flag(args, "printed") !== undefined) && !(flag(args, "printed") !== undefined && pictureDpi)) {
        throw new ArgsError("A picture plan goes on fitted unless you say its pixels per inch: give --printed with --dpi (the scan's pixels per inch, like 300), or place the picture, then set its scale with plot sheet scale (--from --to --length). To put a sharper or cleaner copy of the same view in place of the picture already there, with every Device kept where it is, use --swap.");
      }
      const pagePerIn = seen.input.mimeType === "application/pdf" ? 72 : pictureDpi;
      const native = shrunkScale(args, physicalScaleArg(args, "printed") ?? seen.printed, pagePerIn ? { w: seen.input.sourceWidth / pagePerIn, h: seen.input.sourceHeight / pagePerIn } : null);
      scaleArg(args, "scale", "half");
      // The plan's own line tone, measured once here over the part that will show: a plan that is not black
      // (gray line work, a scan, a pre-screened PDF) then fades to the gray a black one does (underlay-display.ts).
      const oldPlan = findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, "the Sheet, like B01")).viewport.underlay;
      const shownClip = crop ?? (oldPlan?.clip && sameUnderlaySize(oldPlan.source, { width: seen.input.sourceWidth, height: seen.input.sourceHeight }) ? oldPlan.clip : null);
      const look = seen.input.mimeType === "application/pdf" ? await placedPdfLook(decodeUnderlayBytes(seen.input.bytesBase64), seen.input.page ?? 1, page) : null;
      let halfNote: string | undefined;
      const measured = await planMeasure({ mimeType: seen.input.mimeType, bytes: decodeUnderlayBytes(seen.input.bytesBase64), page: seen.input.page ?? 1, width: seen.input.sourceWidth, height: seen.input.sourceHeight, clip: shownClip });
      const steps = (doc: PlotDocument): PlotAction[] => {
        const paper = paperOf(doc);
        const wanted = scaleArg(args, "scale", paper);
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        if (sheet.kind !== "plan") throw new ArgsError(`${arg(args, 1, "")} is not a plan Sheet. A floor plan goes on a Section B Sheet.`);
        let input: PlaceUnderlayInput = { ...(native !== null ? { ...seen.input, printed: native } : seen.input), ...(measured?.levels ? { levels: measured.levels } : {}), ...(measured?.look === "photo" ? { tone: "photo" as const } : {}) };
        // The part he keeps drives the size: the largest standard scale that fits is the cropped plan's.
        // Placed again with no --crop, a page of the same size keeps the old crop (as the model does), and it sizes the plan too.
        const old = sheet.viewport.underlay;
        const carried = !crop && old?.clip && sameUnderlaySize(old.source, { width: input.sourceWidth, height: input.sourceHeight }) ? old.clip : null;
        const kept = crop ? checkedCrop(crop, input) : carried;
        if (kept) input = { ...input, clip: kept };
        const keptW = kept ? kept.x1 - kept.x0 : input.sourceWidth;
        const keptH = kept ? kept.y1 - kept.y0 : input.sourceHeight;
        // A picture at --printed: its pixels per inch (--dpi, or what its header says) give the page's paper size (St John's gap 10).
        const picture = input.mimeType !== "application/pdf";
        const dpi = picture ? (num(args, "dpi") ?? seen.dpi ?? null) : null;
        if (picture && dpi !== null && !(dpi > 0)) throw new ArgsError("--dpi takes the scan's pixels per inch, like 300.");
        if (picture && native !== null && dpi === null && !bool(args, "fit")) throw new ArgsError("That picture does not say its pixels per inch, so --printed can't size it. Give --dpi (the scan's pixels per inch, like 300), or set the scale off two points with plot sheet scale.");
        if (!bool(args, "fit") && (!picture || dpi !== null)) {
          const perIn = picture ? dpi! : 72;
          if (wanted !== undefined && native === null) throw new ArgsError("Plot can't find a printed scale on that page. Give --printed (the scale the architect drew it at) with --scale.");
          if (native !== null) {
            const view = viewportBoxInches(sheet);
            const fitting = wanted !== undefined
              ? { label: scaleLabelOnPaper(wanted, paper), paperInPerWorldIn: wanted }
              : largestFittingScale({ pageWidthIn: keptW / perIn, pageHeightIn: keptH / perIn, native, view, paper });
            // The other half of one floor already placed: the halves print at one scale, as Schneider's Package 2 sets
            // each floor's west and east plans at 3/64" = 1'-0" (p6 to p11). A crop 30 pt taller put level 3 east at
            // 1" = 30'-0" beside the west half's 3/64" (blind test 6 job 03 bug 7). The smaller scale fits both.
            const half = wanted === undefined && fitting ? halfScale(doc, sheet, native) : null;
            const target = half && fitting && half.paperInPerWorldIn < fitting.paperInPerWorldIn - 1e-12 ? { label: scaleLabelOnPaper(half.paperInPerWorldIn, paper), paperInPerWorldIn: half.paperInPerWorldIn } : fitting;
            if (half && fitting && half.paperInPerWorldIn > fitting.paperInPerWorldIn + 1e-12) halfNote = `${drawingNumber(half.sheet.id)}, the other part of this floor, is at ${scaleLabelOnPaper(half.paperInPerWorldIn, paper)}, but this crop fits only at ${fitting.label}. Put both at ${fitting.label}: plot sheet plan <job> ${drawingNumber(half.sheet.id)} --scale "${fitting.label}" with its --file, --page and --crop.`;
            // A --scale he gives wins over the old plan's scale, which a same-size page would otherwise keep (bughunt 13); so does a new crop, and --shrunk.
            if (target) input = { ...input, placeAt: { native, target: target.paperInPerWorldIn, label: target.label, ...(picture ? { perIn } : {}) }, ...(wanted !== undefined || kept || flag(args, "shrunk") !== undefined ? { keepScale: false } : {}) };
          }
        }
        // --at puts the plan's top left corner there (Viewport inches), so two Sheets can each show part of one big floor (the key plan then shows it whole).
        const at = flag(args, "at") !== undefined ? parsePairArg(args, "at", "the plan's top left corner, Viewport inches") : null;
        const place: PlotAction[] = [{ type: "placeUnderlay", sheetId: sheet.id, ...input }, ...(at ? [{ type: "nudgeUnderlay" as const, sheetId: sheet.id, xIn: at.x, yIn: at.y }] : [])];
        // The same page placed again (a new crop, a revised sheet): everything drawn on it rides to where the page
        // lands, and the plan keeps the look he gave it. A new crop used to re-centre the plan and leave the Devices
        // behind, 2.44 in off their symbols, and put the Display back to Faded (hub, Rahway Franklin B01, 2026-11-12).
        if (!old || !sameUnderlaySize(old.source, { width: input.sourceWidth, height: input.sourceHeight })) return place;
        const landed = place.reduce((next, action) => applyAction({ document: next, action }), doc);
        const now = allSheets(landed).find((one) => one.id === sheet.id)?.viewport.underlay?.placement;
        const was = old.placement;
        if (!now) return place;
        const k = now.widthIn / was.widthIn;
        const dx = now.xIn - was.xIn;
        const dy = now.yIn - was.yIn;
        const ride: PlotAction[] = [
          ...(Math.abs(k - 1) > 1e-6 ? [{ type: "resizePlan" as const, sheetId: sheet.id, k, pivot: { xIn: was.xIn, yIn: was.yIn } }] : []),
          ...(Math.hypot(dx, dy) > 1e-6 ? [{ type: "movePlan" as const, sheetId: sheet.id, dxIn: dx, dyIn: dy }] : []),
        ];
        const look: PlotAction[] = old.display ? [{ type: "setUnderlayDisplay", sheetId: sheet.id, display: underlayDisplayOf(old) }] : [];
        return [...ride, ...place, ...look];
      };
      const before = planView(findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, "the Sheet, like B01")));
      const result = write(ctx, args, steps, `Place floor plan ${seen.input.fileName}`);
      const job = planAfter(ctx, args, steps);
      // The desk asks about the scale when the new page is another size; here the reply says it is gone (bughunt 10).
      const lost = before?.drawingScale && job && !job.drawingScale;
      const note = lost ? `The new plan is another size, so ${drawingNumberOf(arg(args, 1, ""))} has no Drawing Scale now. Set one with plot sheet scale.` : undefined;
      const past = pastAfter(ctx, args, steps);
      // The same file placed again on a Sheet whose plan was turned: the turn is gone, say so.
      const turnedBack = !again && oldPlan && oldPlan.source.fileName === seen.input.fileName && oldPlan.source.width !== oldPlan.source.height && Math.abs(oldPlan.source.width - seen.input.sourceHeight) < 1 && Math.abs(oldPlan.source.height - seen.input.sourceWidth) < 1
        ? `${drawingNumberOf(arg(args, 1, ""))}'s plan was turned with sheet rotate-plan; placing ${seen.input.fileName} again put it back as the file is. To re-fit or rescale the turned plan, leave out --file (plot sheet plan <job> <sheet> --fit, or --printed/--scale), or rotate it again.`
        : undefined;
      // --fit on a page of the same size keeps the scaled box (underlay-carry.ts), so the plan does not move and
      // sheet scale points worked out from an earlier fit shrank the plan (Center Square, hub job 157 gap 4). Say so.
      const keptScale = bool(args, "fit") && before?.drawingScale && job?.drawingScale
        ? `--fit kept ${drawingNumberOf(arg(args, 1, ""))}'s Drawing Scale (${job.drawingScale}) and its box (${job.box.w} x ${job.box.h} in at ${job.box.x}, ${job.box.y}), because the page is the same size: it did not refit. Work out sheet scale's --from and --to points from this box, not from an earlier fit. To refit it to the Viewport with every Device riding along, use plot sheet resize-plan <job> ${drawingNumberOf(arg(args, 1, ""))} --fit.`
        : undefined;
      // A PDF page whose scale note Plot can't read went on fitted with no Drawing Scale and no word (OWNCS, blind test 2 job 08).
      const noScale = seen.input.mimeType === "application/pdf" && native === null && !bool(args, "fit") && !job?.drawingScale
        ? `Plot found no printed scale on page ${seen.filePage?.page ?? seen.input.page ?? 1}, so the plan is fitted with no Drawing Scale. Give --printed with the scale the architect drew it at, or set one with plot sheet scale.`
        : undefined;
      const warning = [past, turnedBack, keptScale, noScale, look?.photos, halfNote].filter(Boolean).join(" ");
      const alone = seen.filePage ? `${drawingNumberOf(arg(args, 1, ""))} holds page ${seen.filePage.page} of ${seen.filePage.pages} of ${seen.input.fileName} on its own, so the job keeps it as page 1 of 1.` : undefined;
      const notes = [note, alone, look?.marks].filter(Boolean).join(" ");
      // The page kept alone is page 1 of 1 in the job; the reply also names it as it is in the file he named (job 01 gap 5:
      // --page 2 said only page 1, so the agent could not tell it got the page it asked for).
      const plan = job && seen.filePage ? { ...job, filePage: seen.filePage.page, filePages: seen.filePage.pages } : job;
      // A plan that prints under 1/16" = 1'-0" on the set's paper gets the step to Arch D (KAL-612 fixes 136, set 8 jobs 01, 02).
      const placed = docAfter(ctx, args, steps);
      const small = smallPlanHint(placed, arg(args, 0, "the job"), [findSheetRef(placed, arg(args, 1, "the Sheet")).id]);
      return { ...result, printed: native === null ? null : formatPhysicalScale(native), plan, ...(look?.markCount ? { customerMarks: look.markCount } : {}), ...(notes ? { note: notes } : {}), ...(warning ? { warning } : {}), ...(small ? { paperHint: small.hint } : {}) };
    },
  },
  {
    name: "sheet rotate-plan",
    usage: "plot sheet rotate-plan <job> <sheet> [--ccw | --by -6.2 [--keep-routes]]",
    summary: "Rotate plan 90°: turn a plan Sheet's floor plan a quarter clockwise (--ccw the other way) about the middle of the part that shows, with every Device, Shape, Marker, run, camera heading and the north arrow on it, as Rotate plan on the plan's menu does. --by turns it by any angle instead, clockwise (minus is counterclockwise), to level a plan scanned or drawn off square: the part that shows is set turned on a new page, a picture plan becomes a PDF page, the crop becomes the page, and it works on a Sheet of traced walls with no plan at all. A turn of 45° or less levels: Text set square to the Sheet stays square, and a cable route that was square to the Sheet is squared again between its two ends (--keep-routes leaves routes as turned). The turn does not re-fit the plan; the reply warns when something drawn on it now lies past the Viewport, with the sheet move-plan that brings it back. A long strip of a plan then fits the sheet at a larger scale. A PDF plan only.",
    run: async (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const sheet = findSheetRef(job.document, arg(args, 1, "the Sheet, like B01"));
      // --by: any angle, clockwise (minus is counterclockwise), to level a plan scanned or drawn off square.
      const by = num(args, "by");
      if (by !== undefined) {
        const turn = levelTurnOf(by);
        const refused = planLevelRefusal(sheet);
        if (refused) throw new AgentError(refused);
        const baked = sheet.viewport.underlay ? await leveledPlanBytes(sheet.viewport.underlay, turn) : undefined;
        const steps = (): PlotAction[] => [{ type: "levelPlan", sheetId: sheet.id, deg: turn, ...(baked ? { baked } : {}), ...(bool(args, "keep-routes") ? { keepRoutes: true as const } : {}) }];
        const result = write(ctx, args, steps, "Turn plan");
        const after = docAfter(ctx, args, steps);
        const past = drawnPastViewport(findSheetRef(after, sheet.id), after.devices);
        return { ...result, turned: turn > 0 ? `${turn}° clockwise` : `${-turn}° counterclockwise`, plan: planAfter(ctx, args, steps), ...(past ? { warning: past } : {}) };
      }
      const refusal = planTurnRefusal(sheet);
      if (refusal) throw new AgentError(refusal);
      const deg = bool(args, "ccw") ? -90 : 90;
      const bytesBase64 = await turnedPdfBytes(sheet.viewport.underlay!, deg);
      const steps = (): PlotAction[] => [{ type: "turnPlan", sheetId: sheet.id, deg, bytesBase64 }];
      const result = write(ctx, args, steps, "Rotate plan");
      return { ...result, turned: deg === 90 ? "clockwise" : "counterclockwise", plan: planAfter(ctx, args, steps) };
    },
  },
  {
    name: "sheet key-plan",
    usage: "plot sheet key-plan <job> <sheet> (--from-plan x0,y0,x1,y1 [--mark x0,y0,x1,y1] | --file /full/path/key.png) [--width 2.2]  |  plot sheet key-plan <job> <sheet> --plot",
    summary:
      "Give a plan Sheet a key plan picture of its own in place of Plot's: the architect's key plan, which shows the building's real outline with this area marked. --from-plan cuts it from this Sheet's own PDF plan page, two corners in points from the page's top left as it shows (the numbers plan text and sheet plan --crop use; it may lie outside the crop); on a picture plan (PNG or JPEG) the corners are the picture's own pixels, so the whole picture with --mark on this Sheet's crop makes a key plan of the building; --mark hatches the part this Sheet shows on that cut (two corners in the same page points, inside the cut), for a key plan that marks another area or none; --file takes a PNG or JPEG. It stands where Plot's key plan would, framed and titled KEY PLAN, --width inches wide (2.2 unless said), beside the north arrow and bar scale. Run it again to change the picture; --plot takes it away and Plot draws its own key plan again. If the north arrow's corner changes later, run it again so the picture follows. One undo step.",
    run: async (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const sheet = findSheetRef(job.document, arg(args, 1, "the Sheet, like B01"));
      if (sheet.kind !== "plan") throw new AgentError(`${arg(args, 1, "")} is not a plan Sheet, so it has no key plan.`);
      const old = sheet.keyPlanOwn?.shapeId;
      const clear: PlotAction[] = old && sheet.shapes.some((shape) => shape.id === old) ? [{ type: "deleteShapes", sheetId: sheet.id, shapeIds: [old] }] : [];
      if (bool(args, "plot")) {
        if (!sheet.keyPlanOwn) throw new AgentError(`${arg(args, 1, "")} already shows Plot's own key plan. Nothing changed.`);
        return write(ctx, args, () => [...clear, { type: "setOwnKeyPlan", sheetId: sheet.id, size: null }], "Key plan");
      }
      const from = flag(args, "from-plan");
      const file = flag(args, "file");
      if ((from === undefined) === (file === undefined)) throw new ArgsError("Give the picture: --from-plan x0,y0,x1,y1 (cut from this Sheet's plan page) or --file /full/path/key.png. --plot goes back to Plot's key plan.");
      let picture: { mimeType: string; bytesBase64: string; widthPx: number; heightPx: number };
      const marked = flag(args, "mark");
      const m = marked === undefined ? null : marked.split(",").map((v) => Number(v.trim()));
      if (m && (m.length !== 4 || m.some((v) => !Number.isFinite(v)))) throw new ArgsError(`--mark takes two corners, x0,y0,x1,y1 in page points, not "${marked}".`);
      if (m && from === undefined) throw new ArgsError("--mark hatches this Sheet's part on a key plan cut with --from-plan. A picture from --file comes marked as it is.");
      const mark = m ? { x0: m[0]!, y0: m[1]!, x1: m[2]!, y1: m[3]! } : undefined;
      if (from !== undefined) {
        const n = from.split(",").map((v) => Number(v.trim()));
        if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) throw new ArgsError(`--from-plan takes two corners, x0,y0,x1,y1 in points, not "${from}".`);
        if (!sheet.viewport.underlay) throw new AgentError(`${arg(args, 1, "")} has no floor plan to cut a key plan from. Give --file.`);
        try {
          picture = await planPartPng(sheet.viewport.underlay, { x0: n[0]!, y0: n[1]!, x1: n[2]!, y1: n[3]! }, mark);
        } catch (error) {
          throw new AgentError(error instanceof Error ? error.message : "Plot can't cut that part of the plan.");
        }
      } else {
        picture = await keyPictureFile(file!);
      }
      const wide = num(args, "width") ?? 2.2;
      if (!(wide >= 0.5 && wide <= 6)) throw new ArgsError("--width is the key plan's width in inches, 0.5 to 6.");
      // No taller than 1.8 in: a tall cut takes a narrower place and keeps its shape.
      const tall = Math.min(1.8, (wide * picture.heightPx) / picture.widthPx);
      const size = { widthIn: (tall * picture.widthPx) / picture.heightPx, heightIn: tall };
      const shapeId = randomUUID();
      const steps = (doc: PlotDocument): PlotAction[] => {
        const first: PlotAction[] = [...clear, { type: "setOwnKeyPlan", sheetId: sheet.id, size: { ...size, shapeId } }];
        // Where the place lands, asked before the picture is there (a place whose picture is gone counts as none).
        const after = [...clear, { type: "setOwnKeyPlan" as const, sheetId: sheet.id, size }].reduce((now, action) => applyAction({ document: now, action }), doc);
        const box = ownKeyPlanBox(after, findSheetRef(after, sheet.id));
        if (!box) throw new AgentError("Plot found no place for the key plan on this Sheet.");
        return [...first, { type: "drawPicture", sheetId: sheet.id, a: { xIn: box.xIn, yIn: box.yIn }, b: { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn }, ...picture, id: shapeId }];
      };
      const result = write(ctx, args, steps, "Key plan");
      return { ...result, keyPlan: read(ctx, args, (doc) => ownKeyPlanBox(doc, findSheetRef(doc, sheet.id))) };
    },
  },
  {
    name: "sheet move-plan",
    usage: "plot sheet move-plan <job> <sheet> --by 1.5,-0.5",
    summary: "Move plan: slide a plan Sheet's floor plan with every Device, Shape, Marker and run on it, by inches across and down (minus is left and up), as Move plan on the plan's menu does. A locked Layer stays put.",
    run: (ctx, args) => {
      const by = parsePairArg(args, "by", "inches across and down, like 1.5,-0.5");
      const steps = (doc: PlotDocument): PlotAction[] => [{ type: "movePlan", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id, dxIn: by.x, dyIn: by.y }];
      const result = write(ctx, args, steps, "Move plan");
      const past = pastAfter(ctx, args, steps);
      return { ...result, plan: planAfter(ctx, args, steps), ...(past ? { warning: past } : {}) };
    },
  },
  {
    name: "sheet clean-scan",
    usage: "plot sheet clean-scan <job> <sheet[,sheet]|all> [--ground auto|50..100] [--speck 0.015] [--darken 0..100] [--photo on|off] [--erase-color ff0000,00a0ff|none] [--tolerance 60] [--straighten auto|-15..15]  |  plot sheet clean-scan <job> <sheet[,sheet]|all> --off",
    summary:
      "Clean scan: tidy a scanned or photographed floor plan (a picture plan, PNG or JPEG, or a PDF page that is one scanned picture) so it reads as a line plan. A scanned PDF page gives up its picture, turned as the page shows, and the plan becomes that picture on the same spot with the same crop and scale (a PDF that draws lines or words is a drawn plan: the reply says so, and its look is set with sheet display). Three things, each kept as a setting: --ground makes the paper white (auto measures the paper's own tone; a percent sets the white point by hand, everything that light or lighter turns white and gray line work stays gray); --speck wipes each mark smaller than that many inches on the Sheet that has clear paper all round it (0.015 by default, 0 wipes none; a dot with ink close by, like a decimal point or a dotted line, stays); --darken (0 to 100) moves thin gray lines toward black. --photo on is for a phone photo or a scan marked with highlighter: yellow paper and highlighter turn white, and shade and curl even out, before the three steps (--photo off goes back to plain). --erase-color wipes old markup baked into the picture (Survey tags, cones, callouts in their own colors): every pixel within --tolerance (0 to 255, 60 by default) of one of those colors is filled from the paper and line colors round it, first of all; none takes the setting off. Nothing is lost: the job keeps the picture as it was scanned beside the cleaned one, so the command can be run again with other numbers (it always starts from the scan) and --off puts the scan back. The picture keeps its size, so the crop, the Drawing Scale and every Device stay where they are. --straighten turns a crooked scan level: auto reads the tilt off the plan's walls, a number turns it that many degrees (plus turns right, minus left), 0 takes the turn off; given alone on a plan never cleaned, it leaves the tones as scanned. One undo step. With no flag on a plan already cleaned, gives its settings. all means every Sheet with a picture plan or a scanned PDF plan. Pen marks and stamps are not specks: cover those with shape wipeout.",
    run: async (ctx, args) => {
      const off = bool(args, "off");
      const groundWord = flag(args, "ground")?.trim().toLowerCase();
      const ground = groundWord === undefined || groundWord === "auto" ? undefined : Number(groundWord);
      if (ground !== undefined && !(ground >= 50 && ground <= 100)) throw new ArgsError(`--ground takes auto or a percent from 50 to 100, not "${groundWord}".`);
      const speck = num(args, "speck");
      if (speck !== undefined && !(speck >= 0 && speck <= MAX_SPECK_IN)) throw new ArgsError(`--speck takes inches on the Sheet from 0 to ${MAX_SPECK_IN}, like ${DEFAULT_SPECK_IN}.`);
      const darken = num(args, "darken");
      if (darken !== undefined && !(darken >= 0 && darken <= 100)) throw new ArgsError("--darken takes a percent from 0 to 100.");
      const photoWord = flag(args, "photo")?.trim().toLowerCase();
      if (photoWord !== undefined && photoWord !== "on" && photoWord !== "off") throw new ArgsError(`--photo takes on or off, not "${photoWord}".`);
      // Old markup baked into a picture plan (jobs 16 gap 11, 22 gap 1, 74 gap 1, 20 gap 11): wiped by colour, kept as a setting.
      const eraseWord = flag(args, "erase-color");
      const tolerance = num(args, "tolerance");
      if (tolerance !== undefined && !(tolerance >= 0 && tolerance <= 255)) throw new ArgsError("--tolerance takes 0 to 255: how far from each erase color a pixel may be and still go.");
      const eraseColorsGiven = eraseWord === undefined || /^none$/i.test(eraseWord.trim()) ? [] : eraseWord.split(",").map((w) => w.trim()).filter(Boolean);
      const badColor = eraseColorsGiven.find((w) => !hexColor(w));
      if (badColor) throw new ArgsError(`--erase-color takes colors as hex, like "#ff0000,#00a0ff". "${badColor}" is not one.`);
      if (eraseWord !== undefined && eraseWord.trim() === "true") throw new ArgsError('Give --erase-color the colors to wipe, like "#ff0000,#00a0ff", or none.');
      // Straighten (scan-tilt.ts): a crooked scan turned level, by the walls or by degrees.
      const turnWord = flag(args, "straighten")?.trim().toLowerCase();
      const turnGiven = turnWord === undefined || turnWord === "auto" ? undefined : Number(turnWord.replace(/°$/, ""));
      if (turnWord !== undefined && turnWord !== "auto" && !(turnGiven !== undefined && Number.isFinite(turnGiven) && Math.abs(turnGiven) <= MAX_TURN_DEG)) throw new ArgsError(`--straighten takes auto or degrees from -${MAX_TURN_DEG} to ${MAX_TURN_DEG}, like 1.5, not "${turnWord}".`);
      const toneAsked = groundWord !== undefined || speck !== undefined || darken !== undefined || photoWord !== undefined || eraseWord !== undefined || tolerance !== undefined;
      const asked = toneAsked || turnWord !== undefined;
      if (off && asked) throw new ArgsError("--off goes alone: it puts the scan back as it came in.");
      const ref = arg(args, 1, "the Sheet, like B01, a list like B01,B02, or all");
      const all = ref.trim().toLowerCase() === "all";
      const before = openJob(ctx.root, arg(args, 0, "the job")).document;
      // A PDF plan that is one scanned picture (Cape May PD, Fort Lee BOE) is cleaned too: its picture comes out of
      // the page, turned as the page shows, and the plan becomes that picture on the same spot.
      const pdfScans = new Map<string, PdfScan | string>();
      if (!off) {
        const named = all ? allSheets(before) : ref.split(",").map((one) => findSheetRef(before, one.trim()));
        for (const sheet of named) {
          const underlay = sheet.viewport.underlay;
          if (underlay?.source.kind !== "pdf") continue;
          const read = await pdfPageScan(decodeUnderlayBytes(underlay.source.bytesBase64), underlay.source.page);
          pdfScans.set(sheet.id, "scan" in read ? read.scan : read.reason);
        }
      }
      const fromPdf = (s: Sheet): PdfScan | null => {
        const got = s.viewport.underlay?.source.kind === "pdf" ? pdfScans.get(s.id) : undefined;
        return got && typeof got !== "string" ? got : null;
      };
      const sheetsOf = (doc: PlotDocument) => {
        const list = all ? allSheets(doc).filter((s) => s.viewport.underlay?.source.kind === "image" || fromPdf(s)) : ref.split(",").map((one) => findSheetRef(doc, one.trim()));
        const bare = list.find((s) => s.viewport.underlay?.source.kind !== "image" && !fromPdf(s));
        if (bare) {
          const why = pdfScans.get(bare.id);
          if (typeof why === "string") throw new ArgsError(`${drawingNumber(bare.id)}'s PDF plan is not a scan Clean scan can take: ${why}. A PDF plan's look is set with sheet display (--contrast, --weight).`);
          throw new ArgsError(`${drawingNumber(bare.id)} has no picture plan${off ? "" : " or scanned PDF plan"}. Clean scan is for a scan or a photo (PNG or JPEG, or a PDF that is one scanned picture); a PDF plan's look is set with sheet display.`);
        }
        if (!list.length) throw new ArgsError("No Sheet in this job has a picture plan or a scanned PDF plan.");
        return list;
      };
      const rows = (doc: PlotDocument) =>
        sheetsOf(doc).map((s) => {
          const clean = s.viewport.underlay!.source.clean;
          return { sheet: drawingNumber(s.id), cleaned: Boolean(s.viewport.underlay!.source.asScanned), ...(clean ? { ground: Math.round(clean.ground * 100), speck: clean.speckIn, darken: Math.round(clean.darken * 100), ...(clean.photo ? { photo: true } : {}), ...(clean.erase ? { erase: clean.erase.colors, tolerance: clean.erase.tolerance } : {}), ...(clean.turnDeg ? { straighten: clean.turnDeg } : {}) } : {}) };
        });
      if (off) {
        const on = sheetsOf(before).filter((s) => s.viewport.underlay!.source.asScanned);
        if (!on.length) throw new ArgsError("Clean scan is not on for any Sheet named, so there is no scan to put back.");
        const ids = new Set(on.map((s) => s.id));
        const result = write(ctx, args, (doc) => sheetsOf(doc).filter((s) => ids.has(s.id)).map((s) => ({ type: "restoreUnderlayScan" as const, sheetId: s.id })), "Clean scan off");
        return { ...result, cleaned: rows(openJob(ctx.root, arg(args, 0, "the job")).document) };
      }
      if (!asked && sheetsOf(before).every((s) => s.viewport.underlay!.source.asScanned)) return read(ctx, args, rows);
      // Each picture is cleaned once, from the scan, however many Sheets show a part of it (Alpine B03 and B04 share one).
      const made = new Map<string, { bytesBase64: string; clean: ScanClean; specks: number; erased?: number } | null>();
      const report: Record<string, unknown>[] = [];
      const unread: string[] = [];
      const taken = new Map<string, string>();
      for (const sheet of sheetsOf(before)) {
        const underlay = sheet.viewport.underlay!;
        const pdfScan = fromPdf(sheet);
        const scan = underlay.source.asScanned ?? { mimeType: underlay.source.mimeType, bytesBase64: underlay.source.bytesBase64 };
        const pxPerIn = (pdfScan ? pdfScan.width : underlay.source.width) / Math.max(underlay.placement.widthIn, 1e-9);
        const was = pdfScan ? undefined : underlay.source.clean;
        const key = pdfScan ? `pdf:${sheet.id}` : `${scan.bytesBase64.length}:${scan.bytesBase64.slice(0, 64)}:${scan.bytesBase64.slice(-64)}:${Math.round(pxPerIn)}`;
        if (pdfScan) taken.set(sheet.id, encodeUnderlayBytes(scanPng(pdfScan)));
        if (!made.has(key)) {
          const picture = pdfScan ?? (await picturePixels(scan.mimeType, decodeUnderlayBytes(scan.bytesBase64)));
          if (!picture) made.set(key, null);
          else {
            // A flag not given keeps what the plan had; a plan never cleaned takes the measured ground and the usual speck.
            // Straighten alone on a plan never cleaned leaves every tone as scanned.
            const turnDeg = turnWord === "auto" ? findTilt(picture) : turnGiven !== undefined ? clampTurn(turnGiven) : clampTurn(was?.turnDeg ?? 0);
            const turnOnlyFirst = !toneAsked && (!was || !cleansTones(was));
            const photo = photoWord !== undefined ? photoWord === "on" : was?.photo === true;
            // A plan only straightened has its paper as scanned: the first tone clean measures it.
            // The photo mode's paper is white already: the ground is measured on the flattened picture (a new mode, a new ground).
            const remeasure = groundWord === "auto" || !was || !cleansTones(was) || (photoWord !== undefined && photo !== (was.photo === true));
            const clean: ScanClean = turnOnlyFirst ? turnOnly(turnDeg) : {
              ...(turnDeg ? { turnDeg } : {}),
              ...(photo ? { photo: true } : {}),
              ground: ground !== undefined ? clampGround(ground / 100) : remeasure ? measureGround(photo ? flattenPhoto(picture) : picture) : was.ground,
              speckIn: clampSpeckIn(speck ?? was?.speckIn ?? DEFAULT_SPECK_IN),
              darken: clampDarken(darken !== undefined ? darken / 100 : (was?.darken ?? 0)),
              ...(() => {
                const erase = eraseWord !== undefined
                  ? parseErase({ colors: eraseColorsGiven, tolerance: tolerance ?? was?.erase?.tolerance ?? DEFAULT_ERASE_TOLERANCE })
                  : was?.erase && tolerance !== undefined ? { ...was.erase, tolerance: Math.round(tolerance) } : was?.erase;
                return erase ? { erase } : {};
              })(),
            };
            const cleaned = cleanScan(picture, pxPerIn, clean);
            made.set(key, { bytesBase64: encodeUnderlayBytes(encodeScanPng(cleaned)), clean, specks: cleaned.specks, ...(cleaned.erased !== undefined ? { erased: cleaned.erased } : {}) });
          }
        }
        const done = made.get(key);
        if (!done) unread.push(drawingNumber(sheet.id));
        else report.push({ sheet: drawingNumber(sheet.id), ...(pdfScan ? { fromPdf: `${pdfScan.width} x ${pdfScan.height} scan taken out of the PDF page; the plan is that picture now` } : {}), ground: Math.round(done.clean.ground * 100), speck: done.clean.speckIn, darken: Math.round(done.clean.darken * 100), ...(done.clean.photo ? { photo: true } : {}), specksWiped: done.specks, ...(done.clean.erase ? { erase: done.clean.erase.colors, tolerance: done.clean.erase.tolerance, pixelsErased: done.erased ?? 0 } : {}), ...(done.clean.turnDeg ? { straighten: done.clean.turnDeg } : {}) });
      }
      if (!report.length) throw new ArgsError(`Plot could not read ${unread.join(", ")} as a PNG or JPEG here, so nothing was cleaned.`);
      const steps = (doc: PlotDocument): PlotAction[] =>
        sheetsOf(doc).flatMap((sheet): PlotAction[] => {
          const underlay = sheet.viewport.underlay!;
          const pdfScan = fromPdf(sheet);
          if (pdfScan) {
            const done = made.get(`pdf:${sheet.id}`);
            const base = underlay.source.fileName.replace(/\.pdf$/i, "");
            const swap: PlotAction = { type: "swapUnderlayPicture", sheetId: sheet.id, fileName: `${base}-scan.png`, mimeType: "image/png", bytesBase64: taken.get(sheet.id)!, sourceWidth: pdfScan.width, sourceHeight: pdfScan.height, fromPdfScan: true };
            return done ? [swap, { type: "cleanUnderlayScan", sheetId: sheet.id, mimeType: "image/png", bytesBase64: done.bytesBase64, clean: done.clean }] : [];
          }
          const scan = underlay.source.asScanned ?? underlay.source;
          const pxPerIn = underlay.source.width / Math.max(underlay.placement.widthIn, 1e-9);
          const done = made.get(`${scan.bytesBase64.length}:${scan.bytesBase64.slice(0, 64)}:${scan.bytesBase64.slice(-64)}:${Math.round(pxPerIn)}`);
          return done ? [{ type: "cleanUnderlayScan" as const, sheetId: sheet.id, mimeType: "image/png", bytesBase64: done.bytesBase64, clean: done.clean }] : [];
        });
      const result = write(ctx, args, steps, "Clean scan");
      // Faded and Photo print the plan through their own gray, so a darker line in the picture barely shows in
      // print: Mountainside's map pictures looked the same at --darken 50 and 100 (hub trial, Nov 12).
      const screened = darken !== undefined && darken > 0 ? sheetsOf(before).filter((s) => underlayDisplayOf(s.viewport.underlay).tone !== "color").map((s) => drawingNumber(s.id)) : [];
      const notes = [
        ...(unread.length ? [`Plot could not read ${unread.join(", ")} as a PNG or JPEG here, so ${unread.length === 1 ? "it stays" : "they stay"} as scanned.`] : []),
        ...(screened.length ? [`${screened.join(", ")} ${screened.length === 1 ? "prints" : "print"} Faded or Photo, which sets the plan's own gray in print, so --darken shows little there. For darker lines in print use sheet display --contrast (Faded), or --tone color to print the cleaned picture as it is.`] : []),
      ];
      return { ...result, cleaned: report, ...(notes.length ? { note: notes.join(" ") } : {}) };
    },
  },
  {
    name: "sheet resize-plan",
    usage: "plot sheet resize-plan <job> <sheet> --by 1.25 [--about x,y]  |  plot sheet resize-plan <job> <sheet> --fit",
    summary: "Resize plan: make a plan Sheet's floor plan larger or smaller with every Device, Shape, Marker and run on it, so each stays on its room. --by is the ratio (1.25 is a quarter larger), about the middle of the part that shows or --about x,y (Viewport inches). --fit sizes the part that shows to fill the Viewport and centers it. For a picture plan with no scale placed too small; a plan with a Drawing Scale keeps it true and reads at the new scale (for a standard scale use sheet scale --snap). Symbols and words keep their paper size.",
    run: (ctx, args) => {
      const fit = bool(args, "fit");
      const k = num(args, "by");
      if (fit === (k !== undefined)) throw new ArgsError("Give --by with a ratio like 1.25, or --fit.");
      const about = flag(args, "about") !== undefined ? parsePairArg(args, "about", "the point to resize about, x,y") : null;
      if (fit && about) throw new ArgsError("--fit centers the plan; leave out --about.");
      const steps = (doc: PlotDocument): PlotAction[] => [{ type: "resizePlan", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id, ...(fit ? { fit: true as const } : { k: k! }), ...(about ? { pivot: { xIn: about.x, yIn: about.y } } : {}) }];
      const result = write(ctx, args, steps, "Resize plan");
      const past = pastAfter(ctx, args, steps);
      return { ...result, plan: planAfter(ctx, args, steps), ...(past ? { warning: past } : {}) };
    },
  },
  {
    name: "sheet elevation",
    usage: "plot sheet elevation <job> <sheet> on|off",
    summary: "Mark a plan Sheet's picture as an elevation or a photo of a building front, not a floor plan (a survey's street photo), one undo step. Its cameras draw no cones and job check asks for none, and no north arrow or bar scale is asked for; Devices still place, tag and cable (type their cable lengths, as it has no plan scale). off makes it a floor plan again.",
    run: (ctx, args) => {
      const word = (args.positional[2] ?? "on").trim().toLowerCase();
      if (!["on", "off"].includes(word)) throw new ArgsError(`Say on or off, not "${word}".`);
      const on = word === "on";
      const result = write(ctx, args, (doc) => [{ type: "setSheetElevation", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id, on }], on ? "Mark Sheet an elevation" : "Sheet is a floor plan again");
      return { ...result, note: on ? "Its cameras draw no cones, and job check asks for no cone, north arrow or bar scale on it." : "It is a floor plan again: cones draw, and job check asks for its north arrow and bar scale." };
    },
  },
  {
    name: "sheet scale",
    usage: SCALE_USAGE,
    summary:
      "Set a plan Sheet's Drawing Scale off two points on its floor plan a known length apart (Viewport inches, from sheet list's plan box), as Set Scale does. --snap resizes the plan so that length reads at a standard scale. A measured scale within 2% of a standard one rounds to it on a plan with nothing on it yet (the reply's roundedFrom gives the measured one); --snap off keeps it as measured. A scale that is no standard one prints as measured, and the reply's note says so. --pages all sets every page of the same PDF. Other Sheets that show the same page take the scale too, unless one reads as another drawing there (another scale before this step, or a measured whole page beside a crop): the reply names each Sheet it changed or left alone. A Sheet with no floor plan (a small site job: a pole in a lot) takes --scale with a scale as printed on 11x17, like 1\" = 20'-0\": Devices, pathways and cable lengths measure at it and the title block prints it. A scale is always written as it prints, not per Viewport inch: Viewport inches (what --at, --from and --to count) are about 2.18 to a printed inch on 11x17, so 1\" = 40'-0\" is 18.33 ft per Viewport inch, and the reply's feetPerInch is that Viewport figure. --scale none clears it (cones and measured lengths on that Sheet go with it). For a plan that is not drawn to scale use --nts instead: the Sheet keeps its working scale for cones and lengths, prints NTS with no bar scale, and the Cable Schedule marks its lengths approximate (±21 ft); --nts off undoes it.",
    run: (ctx, args) => {
      const nts = flag(args, "nts");
      if (nts !== undefined) {
        if (["scale", "from", "to", "length", "snap", "pages"].some((name) => flag(args, name) !== undefined)) throw new ArgsError("--nts goes alone: plot sheet scale <job> <sheet> --nts, or --nts off.");
        const on = !/^(off|false|no)$/i.test(nts.trim());
        if (on && !/^(|on|true|yes)$/i.test(nts.trim())) throw new ArgsError(`--nts takes on or off, not "${nts}".`);
        const result = write(ctx, args, (doc) => [{ type: "setSheetNotToScale", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id, on }], on ? "Mark plan not to scale" : "Plan prints its scale again");
        const number = drawingNumberOf(arg(args, 1, ""));
        // A plan with no scale at all (Black Horse Pike's roof aerial, job 169 gap 7): NTS is recorded, so Issue stops
        // asking for a scale, but nothing measures on it.
        const scaled = !!drawingScaleForSheet(findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, "")));
        const onNote = scaled
          ? `${number} prints NTS with no bar scale. Its working scale stays, so cones and cable lengths still measure; the Cable Schedule marks those lengths approximate (±).`
          : `${number} prints NTS with no bar scale, and Issue no longer asks for its scale. It has no working scale, so type the cable lengths of Devices on it: \`device set <job> ${number} --cableLength 200\` gives every cable on it one length.`;
        return { ...result, notToScale: on, note: on ? onNote : `${number} prints its scale and bar scale again.` };
      }
      const printedWord = flag(args, "printed");
      const printedClaim = printedWord === undefined ? undefined : printedClaimArg(printedWord);
      if (printedWord !== undefined && flag(args, "from") === undefined && flag(args, "to") === undefined && flag(args, "length") === undefined) {
        if (flag(args, "scale") !== undefined || flag(args, "snap") !== undefined || flag(args, "pages") !== undefined) throw new ArgsError("--printed goes alone, or with --from, --to and --length.");
        return printedOnly(ctx, args, printedClaim ?? null);
      }
      const typed = flag(args, "scale");
      if (typed !== undefined) {
        if (["from", "to", "length", "snap", "pages"].some((name) => flag(args, name) !== undefined)) throw new ArgsError("--scale is for a Sheet with no floor plan; give it alone, or --from, --to and --length.");
        const label = /^none$/i.test(typed.trim()) ? null : typed;
        const steps = (doc: PlotDocument): PlotAction[] => {
          const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
          if (sheet.viewport.underlay && label !== null) throw new ArgsError(`${arg(args, 1, "")} has a floor plan: set its scale off two points on it, --from x,y --to x,y --length "240'". --scale none takes its scale off.`);
          if (label !== null && !scaleOfLabel(modernScaleLabel(label.trim()))) throw new ArgsError(`--scale takes a scale as printed on 11x17, like 1" = 20'-0" or 1/8" = 1'-0". "${typed}" is not one.`);
          return [{ type: "setDrawingScale", sheetId: sheet.id, label }];
        };
        const result = write(ctx, args, steps, "Set Drawing Scale");
        const sheet = findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, ""));
        return { ...result, drawingScale: sheet.viewport.drawingScale, ...(sheet.viewport.underlay && label === null ? { note: `${drawingNumberOf(arg(args, 1, ""))} has no scale now: its bar scale is gone and cable lengths measured on it print blank until you set a scale again.` } : {}) };
      }
      const a = parsePairArg(args, "from", "the first point, x,y");
      const b = parsePairArg(args, "to", "the second point, x,y");
      const length = need(args, "length", "the real length between the points, like 40' or 12'-6\"");
      // --snap off keeps the measured scale as it is, even within 2% of a standard one.
      const snapOff = /^(off|none|no)$/i.test(flag(args, "snap")?.trim() ?? "");
      if (!snapOff) scaleArg(args, "snap", "half");
      const round: { to: { from: string; to: string } | null } = { to: null };
      const pages = flag(args, "pages") ?? "this";
      if (pages !== "this" && pages !== "all") throw new ArgsError("--pages takes this or all.");
      const steps = (doc: PlotDocument): PlotAction[] => {
        // --snap reads true on the paper the set prints on: 1/8" = 1'-0" on Arch D is Arch D's 1/8" (S11).
        const paper = paperOf(doc);
        const snap = snapOff ? undefined : scaleArg(args, "snap", paper);
        if (snap !== undefined && !standardScales("architectural", paper).concat(standardScales("engineering", paper)).some((s) => Math.abs(s.paperInPerWorldIn - snap) < 1e-9)) {
          throw new ArgsError("--snap takes a standard scale, like 1/8\" = 1'-0\" or 1\" = 20'-0\".");
        }
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        if (!sheet.viewport.underlay) throw new ArgsError(`${arg(args, 1, "")} has no floor plan. Place one first (plot sheet plan), or give the Sheet a scale with no plan: --scale "1\" = 20'-0\"".`);
        // On a plan with nothing on it yet, a snap resizes the plan about its own middle, as the desk's Set Scale does, so a
        // plan fitted to its Viewport stays centered (Hawthorne, blind test set 3 job 04 bug 4: the designer snapped each
        // plan before placing anything, and it shrank toward the two picked points, off to the side). Once Devices, runs or
        // marks sit on it, the snap keeps the measured line in place and takes them along about it (S3).
        const p = sheet.viewport.underlay.placement;
        const empty = !doc.devices.some((d) => d.placement.kind === "placed" && d.placement.sheetId === sheet.id)
          && sheet.shapes.length === pagePictureShapes(sheet).size && sheet.markers.length === 0 && !(sheet.pathways ?? []).length;
        const about = empty ? { snapAbout: { xIn: p.xIn + p.widthIn / 2, yIn: p.yIn + p.heightIn / 2 } } : {};
        const action: PlotAction = { type: "calibrateDrawingScale", sheetId: sheet.id, a: { xIn: a.x, yIn: a.y }, b: { xIn: b.x, yIn: b.y }, length, apply: { kind: pages === "all" ? "allPages" : "thisPage" }, ...(snap !== undefined ? { snapTo: snap, ...about } : {}) };
        // Two points picked on a scan are rarely exact: a measured scale within 2% of a standard one rounds to it, on a plan
        // with nothing on it yet, so the title block prints 1" = 20'-0", not 1" = 20'-4 1/4" (blind test set 5 job 04).
        const near = snap === undefined && !snapOff && empty ? nearStandardScale(applyAction({ document: doc, action }), sheet.id, paper) : null;
        round.to = near ? { from: near.from, to: near.to.label } : null;
        const claim: PlotAction[] = printedClaim !== undefined ? [{ type: "setUnderlayPrinted", sheetId: sheet.id, printed: printedClaim }] : [];
        return [near ? { ...action, snapTo: near.to.paperInPerWorldIn, ...about } as PlotAction : action, ...claim];
      };
      const was = openJob(ctx.root, arg(args, 0, "the job")).document;
      const result = write(ctx, args, steps, "Set Drawing Scale");
      const shared = samePageWords(was, docAfter(ctx, args, steps), arg(args, 1, ""));
      const warning = [pastAfter(ctx, args, steps), shared.changed].filter(Boolean).join(" ");
      const plan = planAfter(ctx, args, steps);
      const rounded = round.to;
      const measured = scaleWords(plan?.drawingScale, rounded, drawingNumberOf(arg(args, 1, "")), paperOf(docAfter(ctx, args, steps)));
      const note = [shared.kept, measured].filter(Boolean).join(" ");
      const printedHint = printedClaimHint(drawingNumberOf(arg(args, 1, "")), findSheetRef(docAfter(ctx, args, steps), arg(args, 1, "")));
      return { ...result, plan, ...(rounded ? { roundedFrom: rounded.from } : {}), ...(warning ? { warning } : {}), ...(note ? { note } : {}), ...(printedHint ? { printedHint } : {}) };
    },
  },
];

/** `sheet scale --printed` alone: the scale the plan says it is, fixed or dropped, with nothing placed again. */
function printedOnly(ctx: Ctx, args: Args, printed: number | null) {
  const steps = (doc: PlotDocument): PlotAction[] => {
    const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
    const underlay = sheet.viewport.underlay;
    if (!underlay || underlay.source.kind !== "pdf") throw new ArgsError(`${drawingNumberOf(arg(args, 1, ""))} has no PDF floor plan, so it says no scale of its own. Use --scale, or --from, --to and --length.`);
    return [{ type: "setUnderlayPrinted", sheetId: sheet.id, printed }];
  };
  const result = write(ctx, args, steps, "Change the scale the plan says");
  const sheet = findSheetRef(docAfter(ctx, args, steps), arg(args, 1, ""));
  const number = drawingNumberOf(arg(args, 1, ""));
  const still = printedClaimHint(number, sheet);
  const said = printed === null ? `${number}'s plan says no scale now, so Issue no longer checks its Drawing Scale against one.` : `${number}'s plan says ${formatPhysicalScale(printed)} now.`;
  return { ...result, plan: planView(sheet, paperOf(docAfter(ctx, args, steps))), note: still ? `${said} ${still}` : said };
}

const TEXT_USAGE = 'plot plan text <file.pdf> [--page 4] [--find "^C-\\d"] [--box x,y,w,h] [--strokes [--color 16324f]] [--job <job> --sheet B01]';

/**
 * `plot plan text` (slice 20): the words on a page of any PDF, an old set or
 * the architect's plan, with their spots, so an agent finds device tags, room
 * names and schedule rows. With --job and --sheet each line also gets `at`,
 * its spot on that Sheet in Viewport inches, lined up by the room names the
 * page and the Sheet's floor plan share (or by the paper, for a Plot page).
 */
async function planText(ctx: Ctx, args: Args) {
  const file = path.resolve(arg(args, 0, "the PDF file, like /full/path/old-set.pdf"));
  if (!existsSync(file)) throw new ArgsError(`There is no file ${file}. Give the PDF's full path.`);
  const page = num(args, "page") ?? 1;
  if (!Number.isInteger(page) || page < 1) throw new ArgsError("--page takes a page number, 1 or more.");
  const pattern = flag(args, "find");
  let find: RegExp | null = null;
  try {
    find = pattern === undefined ? null : new RegExp(pattern, "i");
  } catch {
    throw new ArgsError(`--find takes a pattern, like "^C-\\d" or "classroom". "${pattern}" is not one.`);
  }
  const boxWords = flag(args, "box");
  const box = boxWords === undefined ? null : boxWords.split(",").map(Number);
  if (box && (box.length !== 4 || box.some((n) => !Number.isFinite(n)))) throw new ArgsError("--box takes x,y,w,h in inches from the page's top left, like 0,0,8,6.");
  const jobRef = flag(args, "job");
  const sheetRef = flag(args, "sheet");
  if ((jobRef === undefined) !== (sheetRef === undefined)) throw new ArgsError("Give --job and --sheet together: the Sheet the words go on.");
  let text: PageText;
  try {
    [text] = (await readPdfText(new Uint8Array(readFileSync(file)), [page])) as [PageText];
  } catch (error) {
    if (error instanceof RangeError) {
      const count = Number(error.message.split(" of ")[1]);
      throw new ArgsError(`${path.basename(file)} has ${count} page${count === 1 ? "" : "s"}. Pick --page 1 to ${count}.`);
    }
    throw new Error(`Plot can't read ${path.basename(file)} as a PDF.`);
  }
  let registration: Registration | null = null;
  if (jobRef !== undefined) {
    const sheet = findSheetRef(openJob(ctx.root, jobRef).document, sheetRef!);
    registration = await registerOnSheet(text, sheet);
    if (!registration) throw new AgentError(`Plot can't line page ${page} up with ${sheetRef!.toUpperCase()}: they share no room names, and the page is not ${sheetRef!.toUpperCase()}'s paper size. Place the same floor plan on ${sheetRef!.toUpperCase()} first (plot sheet plan).`);
  }
  const lines = text.lines
    .filter((line) => !find || find.test(line.text))
    .filter((line) => !box || (line.cx >= box[0]! * 72 && line.cx <= (box[0]! + box[2]!) * 72 && line.cy >= box[1]! * 72 && line.cy <= (box[1]! + box[3]!) * 72))
    .map((line) => (registration ? { ...line, at: onSheet(registration, line.cx, line.cy) } : line));
  const drawing = bool(args, "strokes") ? await strokesOn(file, page, args, box, registration) : null;
  const marks = await marksOn(file, page, text, box, registration);
  const shx = text.lines.filter((line) => line.shx).length;
  const bar = graphicScaleOf(text.lines);
  const scaleNote = printedScalesIn(text.lines.map((line) => line.text).join(" "))[0] ?? bar;
  const note = shx > 0
    ? `Page ${page} draws its words as lines (AutoCAD SHX fonts), not as text. Plot read ${shx} runs of words from the hidden notes AutoCAD keeps with them (each marked shx). A run's spot is its box, and one run can hold several lines.`
    : text.lines.length === 0
      ? `Plot found no words on page ${page}. Its words are drawn as lines or are part of a picture, so Plot can't read them. Read them off a picture of the page.`
      : undefined;
  return {
    file,
    page,
    pages: text.pageCount,
    size: { widthPt: text.widthPt, heightPt: text.heightPt, widthIn: Math.round((text.widthPt / 72) * 100) / 100, heightIn: Math.round((text.heightPt / 72) * 100) / 100 },
    units: "points from the page's top left (72 to the inch); x, y: a line's left end and baseline; cx, cy: its middle" + (registration ? `; at: its middle on ${sheetRef!.toUpperCase()}, Viewport inches` : ""),
    ...(registration ? { sheet: { sheet: sheetRef!.toUpperCase(), linedUpBy: registration.by, words: registration.words, worstMissIn: registration.worstIn, inchesPerPoint: Math.round(registration.scale * 1e6) / 1e6, offsetIn: { x: Math.round(registration.dx * 1e4) / 1e4, y: Math.round(registration.dy * 1e4) / 1e4 } } } : {}),
    count: lines.length,
    ...(scaleNote ? { printed: formatPhysicalScale(scaleNote), ...(bar && scaleNote === bar ? { printedFrom: "the graphic scale bar's numbers" } : {}) } : {}),
    ...(note ? { note } : {}),
    lines,
    ...(drawing ?? {}),
    ...(marks ? { marks } : {}),
  };
}

/**
 * The customer's marks on the page (plan-marks.ts): every mark, then the spots they make and the legend that
 * names them, so "6 Key Fob Reader spots" reads off the reply. Null when the page has none.
 */
async function marksOn(file: string, page: number, text: PageText, box: number[] | null, registration: Registration | null) {
  const inBox = (x: number, y: number) => !box || (x >= box[0]! * 72 && x <= (box[0]! + box[2]!) * 72 && y >= box[1]! * 72 && y <= (box[1]! + box[3]!) * 72);
  const bytes = new Uint8Array(readFileSync(file));
  const all = (await readPdfMarks(bytes, page)).filter((mark) => inBox(mark.cx, mark.cy));
  if (all.length === 0) return null;
  const { legend, spots: own } = pageLegend(all, text);
  // A spot this page's legend does not name takes its meaning from a legend on another page of the file (job 01 gap 4).
  const others = own.some((spot) => !spot.text && !spot.means) && text.pageCount > 1 ? await otherLegends(bytes, page, text.pageCount) : [];
  const spots = withLegendFrom(own, others);
  const at = <T extends { cx: number; cy: number }>(one: T) => (registration ? { ...one, at: onSheet(registration, one.cx, one.cy) } : one);
  return { count: all.length, legend: legend.map(at), spots: spots.map(at), items: all.map(at) };
}

/** One page's legend and spots, read off its marks and its words (and the words in its text boxes). */
function pageLegend(all: readonly PlanMark[], text: PageText) {
  const words = [
    ...text.lines.filter((line) => !line.angle).map((line) => ({ text: line.text, x: line.x, cy: line.cy, size: line.size })),
    ...all.filter((mark) => mark.kind === "FreeText" && mark.text).map((mark) => ({ text: mark.text!, x: mark.x, cy: mark.cy, size: mark.h })),
  ];
  return legendOf(spotsOf(all), words);
}

/** The legends on the file's other pages, nearest page first. A set of drawings keys its marks once, on a page near the front. */
async function otherLegends(bytes: Uint8Array, page: number, pageCount: number): Promise<{ page: number; legend: MarkLegend[] }[]> {
  const pages = Array.from({ length: Math.min(pageCount, 40) }, (_, k) => k + 1).filter((n) => n !== page).sort((a, b) => Math.abs(a - page) - Math.abs(b - page) || a - b);
  const out: { page: number; legend: MarkLegend[] }[] = [];
  for (const other of pages) {
    const marks = await readPdfMarks(bytes, other);
    if (marks.length === 0) continue;
    const [text] = (await readPdfText(bytes, [other])) as [PageText];
    const { legend } = pageLegend(marks, text);
    if (legend.length) out.push({ page: other, legend });
  }
  return out;
}

/** --strokes: the page's stroked lines, kept by color and box, with their corners on the Sheet when registered. */
async function strokesOn(file: string, page: number, args: Args, box: number[] | null, registration: Registration | null) {
  const color = flag(args, "color")?.replace("#", "").toLowerCase();
  const inBox = ([x, y]: [number, number]) => !box || (x >= box[0]! * 72 && x <= (box[0]! + box[2]!) * 72 && y >= box[1]! * 72 && y <= (box[1]! + box[3]!) * 72);
  // The clip box is for the notes measure (notes-settle-cli.ts); the reply leaves it out, as before.
  const read = await readPdfDrawing(new Uint8Array(readFileSync(file)), page);
  const all = { ...read, strokes: read.strokes.map(({ clip: _c, ...one }) => one), fills: read.fills.map(({ clip: _c, ...one }) => one) };
  const strokes = all.strokes
    .filter((stroke) => (!color || stroke.color === color) && stroke.points.some(inBox))
    .map((stroke) => (registration ? { ...stroke, at: stroke.points.map(([x, y]) => onSheet(registration, x, y)) } : stroke));
  const fills = all.fills
    .filter((fill) => !fill.inPlaced && (!color || fill.color === color) && fill.points.some(inBox))
    .map((fill) => (registration ? { ...fill, at: fill.points.map(([x, y]) => onSheet(registration, x, y)) } : fill));
  const images = all.images.map((image) => (registration ? { ...image, at: { ...onSheet(registration, image.x, image.y), w: Math.round(image.w * registration.scale * 1000) / 1000, h: Math.round(image.h * registration.scale * 1000) / 1000 } } : image));
  return { strokes, fills, images };
}

PLAN_COMMANDS.push({
  name: "plan text",
  usage: TEXT_USAGE,
  summary:
    "The words on a PDF page (an old set, the architect's plan) and where each sits, in points from the page's top left: find device tags, room names and schedule rows. --find keeps the lines that match, --box only those inside x,y,w,h inches. --strokes adds the stroked lines (color, width, dash, corners; --color keeps one color: trace a home run or conduit), the solid shapes drawn over any placed plan (an arrowhead's tip is a home run's end) and each picture's box (where an aerial sits). marks lists what someone drew on the PDF in a viewer (dots, clouds, text boxes, comments): each mark's kind, color, box, words and author, the spots they make, and the legend that names them (spots[].means). --job and --sheet add each spot on that Sheet (Viewport inches), lined up by the room names the page and the Sheet's floor plan share.",
  run: (ctx, args) => planText(ctx, args),
});

/** The crop on this page, or a plain refusal when it misses the page. */
function checkedCrop(crop: UnderlayClip, input: { sourceWidth: number; sourceHeight: number }): UnderlayClip | null {
  try {
    return normalizeClip(crop, { width: input.sourceWidth, height: input.sourceHeight });
  } catch {
    const w = Math.round(input.sourceWidth), h = Math.round(input.sourceHeight);
    throw new ArgsError(`--crop must frame part of the page, which is ${w} by ${h} points (0,0 is its top left as it shows).`);
  }
}

/** --crop auto: the crop that trims the plan already on the Sheet to its drawing, or a plain refusal. */
async function trimmedCrop(ctx: Ctx, args: Args): Promise<UnderlayClip> {
  if (flag(args, "file") !== undefined) throw new ArgsError("--crop auto trims the plan already on the Sheet. Place the plan first, then run --crop auto with no --file.");
  const ref = arg(args, 1, "the Sheet, like B01");
  const underlay = findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, ref).viewport.underlay;
  if (!underlay) throw new ArgsError(`${drawingNumberOf(ref)} has no floor plan. Place one first: plot sheet plan --file.`);
  const share = await underlayInkShare(underlay);
  if (!share) throw new ArgsError(`Plot can't find a drawing on ${drawingNumberOf(ref)}'s page. Give --crop the corners instead.`);
  const clip = trimClip(share, underlay.source);
  if (!clip || !trimWorthIt(clip, underlay.source)) throw new ArgsError(`The drawing fills ${drawingNumberOf(ref)}'s page: there are no margins to trim.`);
  return clip;
}

/** --crop with no --file crops the plan already there; --uncrop shows it all again. */
function cropOnly(ctx: Ctx, args: Args, crop: UnderlayClip | undefined) {
  // These place a plan, so they need its file. Dropped without a word, the reply read ok and only the crop changed (hub, 2026-11-12).
  const dropped = ["scale", "at", "printed", "page"].filter((name) => flag(args, name) !== undefined).concat(["fit", "whole-file"].filter((name) => bool(args, name)));
  if (dropped.length > 0) {
    throw new ArgsError(`${dropped.map((name) => `--${name}`).join(" and ")} ${dropped.length === 1 ? "goes" : "go"} with --file: they place a plan. With no --file, --crop only crops the plan already there, and nothing changed. Give --file again to place it at that scale or spot (what is drawn on it rides along), or slide it with plot sheet move-plan --by.`);
  }
  const steps = (doc: PlotDocument): PlotAction[] => {
    const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
    const underlay = sheet.viewport.underlay;
    if (!underlay) throw new ArgsError(`${arg(args, 1, "").toUpperCase()} has no floor plan. Place one first: plot sheet plan --file.`);
    if (!crop) {
      if (!underlay.clip) throw new ArgsError(`${arg(args, 1, "").toUpperCase()}'s floor plan has no crop.`);
      return [{ type: "clearUnderlayClip", sheetId: sheet.id }];
    }
    const kept = checkedCrop(crop, { sourceWidth: underlay.source.width, sourceHeight: underlay.source.height });
    if (!kept) throw new ArgsError("That --crop holds the whole page. Use --uncrop to show it all.");
    return [{ type: "setUnderlayClip", sheetId: sheet.id, clip: kept }];
  };
  const result = write(ctx, args, steps, crop ? "Crop floor plan" : "Remove floor plan crop");
  return { ...result, plan: planAfter(ctx, args, steps) };
}

/** "B01" as typed, upper case, for the reply's words. */
function drawingNumberOf(ref: string): string {
  return ref.trim().toUpperCase();
}

/** The job after the step: read back from disk, or on a dry run (which writes nothing) worked out from the steps. */
function docAfter(ctx: Ctx, args: Args, steps: (doc: PlotDocument) => PlotAction[]): PlotDocument {
  const job = openJob(ctx.root, arg(args, 0, "the job"));
  if (!bool(args, "dry-run")) return job.document;
  return steps(job.document).reduce((document, action) => applyAction({ document, action }), job.document);
}

/** The plan after the step (planOf in describe.ts), its scale in the words of the set's paper. */
function planAfter(ctx: Ctx, args: Args, steps: (doc: PlotDocument) => PlotAction[]) {
  const doc = docAfter(ctx, args, steps);
  return planView(findSheetRef(doc, arg(args, 1, "the Sheet")), paperOf(doc));
}

/**
 * sheet plan --swap: another picture of the same view in place of the picture plan there, nothing moved
 * (Manchester Phase 3 34, St Leos and Hazlet swapped the bytes in the .plt by hand to keep their Devices).
 */
async function swapPicture(ctx: Ctx, args: Args, file: string) {
  const alone = ["crop", "uncrop", "at", "scale", "printed", "fit", "page", "whole-file"].filter((name) => flag(args, name) !== undefined);
  if (alone.length) throw new ArgsError(`--swap keeps the plan's spot, size, crop and scale, so it takes no --${alone.join(", --")}.`);
  const seen = await inspectFile(file, 1);
  if (seen.input.mimeType === "application/pdf") throw new ArgsError("--swap puts a PNG or JPEG in place of a picture plan. A new PDF goes on with plot sheet plan --file.");
  const steps = (doc: PlotDocument): PlotAction[] => {
    const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
    const old = sheet.viewport.underlay;
    if (!old) throw new ArgsError(`${drawingNumberOf(arg(args, 1, ""))} has no floor plan to swap. Place one with plot sheet plan --file.`);
    if (old.source.kind !== "image") throw new ArgsError(`${drawingNumberOf(arg(args, 1, ""))}'s plan is a PDF page. --swap is for a picture plan; place the new file with plot sheet plan --file.`);
    const { fileName, mimeType, bytesBase64, sourceWidth, sourceHeight } = seen.input;
    return [{ type: "swapUnderlayPicture", sheetId: sheet.id, fileName, mimeType, bytesBase64, sourceWidth, sourceHeight }];
  };
  const was = findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, "the Sheet, like B01")).viewport.underlay?.source;
  const result = write(ctx, args, steps, `Swap plan picture for ${seen.input.fileName}`);
  const plan = planAfter(ctx, args, steps);
  const k = was ? Math.round((seen.input.sourceWidth / was.width) * 100) / 100 : 1;
  return { ...result, plan, note: `The plan's picture is now ${seen.input.fileName} (${seen.input.sourceWidth} x ${seen.input.sourceHeight}, ${k} times the old pixels across). Its spot, size, crop, scale and look are as they were, and nothing on it moved.` };
}

/** A scan taken out of a PDF as a PNG: one channel when it is all grays, as most scans are. */
function scanPng(scan: PdfScan): Uint8Array {
  const { width, height, rgb } = scan;
  let gray = true;
  for (let i = 0; i < rgb.length && gray; i += 3) gray = rgb[i] === rgb[i + 1] && rgb[i] === rgb[i + 2];
  if (!gray) return encodeScanPng({ width, height, channels: 3, pixels: rgb });
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i += 1) pixels[i] = rgb[i * 3]!;
  return encodeScanPng({ width, height, channels: 1, pixels });
}

/** Words when the plan now runs past the Viewport, or null. */
/** A key plan picture file: a PNG or JPEG, with its pixel size. */
async function keyPictureFile(given: string): Promise<{ mimeType: string; bytesBase64: string; widthPx: number; heightPx: number }> {
  if (given === "true" || !given.trim()) throw new ArgsError("Give the picture: --file /full/path/key.png (a PNG or a JPEG).");
  const file = path.resolve(given);
  if (!existsSync(file)) throw new ArgsError(`There is no file at ${file}`);
  const bytes = new Uint8Array(readFileSync(file));
  const png = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (!png && !(bytes[0] === 0xff && bytes[1] === 0xd8)) throw new ArgsError(`${path.basename(file)} is not a PNG or a JPEG.`);
  const mimeType = png ? "image/png" : "image/jpeg";
  const pixels = await picturePixels(mimeType, bytes);
  if (!pixels) throw new ArgsError(`Plot can't read ${path.basename(file)}.`);
  return { mimeType, bytesBase64: encodeUnderlayBytes(bytes), widthPx: pixels.width, heightPx: pixels.height };
}

/**
 * sheet scale: what happened to the other Sheets that show the same PDF page. A scale that carried over changed
 * them with no word, and one that showed another drawing on that page lost its own (hub jobs 163 gap 9, 164 gap 1).
 */
function samePageWords(before: PlotDocument, after: PlotDocument, ref: string): { changed?: string; kept?: string } {
  const target = findSheetRef(after, ref);
  const src = target.viewport.underlay;
  if (!src) return {};
  const others = allSheets(after).filter((sheet) => sheet.id !== target.id && sheet.viewport.underlay && sameUnderlaySource(sheet.viewport.underlay.source, src.source) && sheet.viewport.underlay.source.page === src.source.page);
  const was = new Map(allSheets(before).map((sheet) => [sheet.id, sheet.viewport.drawingScale]));
  const changed = others.filter((sheet) => sheet.viewport.drawingScale !== was.get(sheet.id));
  // Real inches per page point, so a Sheet that shows the page at another size but the same scale is not "kept".
  const perPoint = (sheet: Sheet): number | null => {
    const underlay = sheet.viewport.underlay!;
    const scale = pageScaleOf(underlay);
    return scale ? underlay.placement.widthIn / scale.paperInPerWorldIn : null;
  };
  const mine = perPoint(target);
  const kept = others.filter((sheet) => {
    const theirs = perPoint(sheet);
    return sheet.viewport.drawingScale === was.get(sheet.id) && theirs !== null && mine !== null && Math.abs(theirs / mine - 1) > 0.01;
  });
  const name = (sheets: readonly Sheet[]) => sheets.map((sheet) => drawingNumber(sheet.id)).join(", ");
  const me = drawingNumber(target.id);
  return {
    ...(changed.length ? { changed: `This also changed the scale of ${name(changed)}, which ${changed.length === 1 ? "shows" : "show"} the same PDF page as ${me}: ${changed.map((sheet) => `${drawingNumber(sheet.id)} was ${was.get(sheet.id) ?? "not scaled"}, now ${sheet.viewport.drawingScale}`).join("; ")}. If ${changed.length === 1 ? "it shows" : "they show"} another drawing on that page, set ${changed.length === 1 ? "its" : "each"} scale again from two points on ${changed.length === 1 ? "it" : "each one"}.` } : {}),
    ...(kept.length ? { kept: `${name(kept)} ${kept.length === 1 ? "shows" : "show"} the same PDF page as ${me} but kept ${kept.length === 1 ? "its" : "their"} own scale, as ${kept.length === 1 ? "it reads as another drawing" : "they read as other drawings"} on that page. To give ${kept.length === 1 ? "it" : "them"} this scale too, run sheet scale on ${kept.length === 1 ? "it" : "each one"}.` } : {}),
  };
}

/** The standard scales a plan may print on this paper, architect's and engineer's. */
function printableScales(paper: "half" | "arch-d"): readonly StandardScale[] {
  return [...standardScales("architectural", paper), ...standardScales("engineering", paper)];
}

/** The standard scale nearest a canvas scale, and how far off it is (as a ratio, 0.02 for 2%). */
function nearestPrintable(paperInPerWorldIn: number, paper: "half" | "arch-d"): { scale: StandardScale; off: number } | null {
  let best: { scale: StandardScale; off: number } | null = null;
  for (const scale of printableScales(paper)) {
    const off = Math.abs(Math.log(paperInPerWorldIn / scale.paperInPerWorldIn));
    if (!best || off < best.off) best = { scale, off };
  }
  return best ? { scale: best.scale, off: Math.exp(best.off) - 1 } : null;
}

/** How close a measured scale must be to a standard one to round to it: about what two points picked on a scan miss by. */
export const MEASURED_ROUND = 0.02;

/** A measured scale within 2% of a standard one (but not already printing as it), with the words it measured. */
function nearStandardScale(doc: PlotDocument, sheetId: string, paper: "half" | "arch-d"): { from: string; to: StandardScale } | null {
  const underlay = allSheets(doc).find((sheet) => sheet.id === sheetId)?.viewport.underlay;
  const measured = underlay ? pageScaleOf(underlay)?.paperInPerWorldIn : undefined;
  if (!measured || !(measured > 0)) return null;
  const near = nearestPrintable(measured, paper);
  if (!near || near.off > MEASURED_ROUND || near.off < 0.002) return null;
  return { from: scaleLabelOnPaper(measured, paper), to: near.scale };
}

/** What sheet scale says about a measured scale: rounded to a standard one, or printed as it is. */
function scaleWords(label: string | null | undefined, rounded: { from: string; to: string } | null, number: string, paper: "half" | "arch-d"): string {
  if (rounded) return `${number} measured ${rounded.from}, within 2% of ${rounded.to}, so Plot resized the plan to read ${rounded.to}. To keep the measured scale: plot undo <job>, then run this again with --snap off.`;
  const scale = label ? scaleOfLabel(label, paper) : null;
  if (!label || !scale || printableScales(paper).some((one) => one.label === label)) return "";
  const near = nearestPrintable(scale, paper);
  return `${number} reads ${label}: a scale measured from two points, not a standard one, and the title block prints it as it is.${near ? ` To print a standard scale, add --snap "${near.scale.label.replace(/"/g, '\\"')}" (the plan resizes to it), or mark the plan --nts.` : ""}`;
}

function pastAfter(ctx: Ctx, args: Args, steps: (doc: PlotDocument) => PlotAction[]): string | null {
  return planPastViewport(findSheetRef(docAfter(ctx, args, steps), arg(args, 1, "the Sheet")));
}

/** Another plan Sheet of the same floor and building with a scaled plan on it: the other half of one floor, and its scale. */
function halfScale(doc: PlotDocument, sheet: Sheet, printed: number): { sheet: Sheet; paperInPerWorldIn: number } | null {
  const same = (a: string | undefined, b: string | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  for (const other of allSheets(doc)) {
    if (other.id === sheet.id || other.kind !== "plan" || other.buildingFloor !== sheet.buildingFloor || !same(other.building, sheet.building) || !other.viewport.underlay) continue;
    // Only a page the architect drew at the same scale: an enlarged plan of part of the floor keeps its own.
    const theirs = other.viewport.underlay.source.printed;
    if (!theirs || Math.abs(theirs - printed) > printed * 0.01) continue;
    const scale = planScaleOf(other);
    if (scale && scale > 0) return { sheet: other, paperInPerWorldIn: scale };
  }
  return null;
}
