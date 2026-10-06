import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { largestFittingScale, printedScalesIn } from "../document/printed-scale.ts";
import { formatDrawingScale, formatPhysicalScale, physicalScaleOfLabel, scaleOfLabel, standardScales } from "../document/scale.ts";
import { classifyUnderlay, encodeUnderlayBytes, type PlaceUnderlayInput } from "../document/underlay.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, need, num, parsePairArg, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { write, type Command, type Ctx } from "./command-types.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { planView } from "./describe.ts";
import { openJob } from "./session.ts";

/**
 * The floor plan under a plan Sheet (its Underlay) and its Drawing Scale, as
 * Place Floor Plan and Set Scale do in the desk (CLI-E2E). The desk reads the
 * file in the browser; here Node reads it: a PDF's page size, page count and
 * printed scale through pdf.js's legacy build, an image's size from its header.
 */

type PdfPage = { getViewport(o: { scale: number }): { width: number; height: number }; getTextContent(): Promise<{ items: readonly { str?: string }[] }> };
type PdfFile = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> };
type Pdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfFile> } };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";

type Inspected = { input: PlaceUnderlayInput; printed: number | null };

async function inspectPdf(file: string, bytes: Uint8Array, page: number): Promise<Inspected> {
  const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
  let pdf: PdfFile;
  try {
    pdf = await pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  } catch {
    throw new Error(`Plot can't read ${path.basename(file)} as a PDF.`);
  }
  try {
    if (page > pdf.numPages) throw new ArgsError(`${path.basename(file)} has ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"}. Pick --page 1 to ${pdf.numPages}.`);
    const one = await pdf.getPage(page);
    const view = one.getViewport({ scale: 1 });
    const text = (await one.getTextContent()).items.map((item) => item.str ?? "").join(" ");
    return {
      input: { fileName: path.basename(file), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page, pageCount: pdf.numPages, sourceWidth: view.width, sourceHeight: view.height },
      printed: printedScalesIn(text)[0] ?? null,
    };
  } finally {
    await pdf.destroy();
  }
}

/** Width and height in pixels from a PNG or JPEG header. */
export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1]!;
      const size = view.getUint16(at + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
      at += 2 + size;
    }
  }
  return null;
}

async function inspectFile(file: string, page: number): Promise<Inspected> {
  if (!existsSync(file)) throw new ArgsError(`There is no file ${file}. Give the floor plan's full path.`);
  const bytes = new Uint8Array(readFileSync(file));
  if (bytes.length === 0) throw new ArgsError(`${path.basename(file)} is empty.`);
  const ext = path.extname(file).toLowerCase();
  const mimeType = ext === ".pdf" ? "application/pdf" : ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "";
  if (!mimeType) throw new ArgsError("A floor plan is a PDF, PNG or JPEG file.");
  if (classifyUnderlay({ fileName: file, mimeType }) === "pdf") return inspectPdf(file, bytes, page);
  if (page !== 1) throw new ArgsError("An image has one page. Leave out --page.");
  const size = imageSize(bytes);
  if (!size) throw new Error(`Plot can't read ${path.basename(file)} as an image.`);
  return { input: { fileName: path.basename(file), mimeType, bytesBase64: encodeUnderlayBytes(bytes), page: 1, sourceWidth: size.width, sourceHeight: size.height }, printed: null };
}

function scaleArg(args: Args, name: string): number | undefined {
  const label = flag(args, name);
  if (label === undefined) return undefined;
  const value = scaleOfLabel(label.replace(/[”″]/g, '"').replace(/[’′]/g, "'"));
  if (value === null) throw new ArgsError(`--${name} takes a scale like 1/8" = 1'-0" or 1" = 20'-0", not "${label}".`);
  return value;
}

/** --printed: the scale on the architect's page, physical inches, not a Plot Drawing Scale. */
function physicalScaleArg(args: Args, name: string): number | undefined {
  const label = flag(args, name);
  if (label === undefined) return undefined;
  const value = physicalScaleOfLabel(label.replace(/[”″]/g, '"').replace(/[’′]/g, "'"));
  if (value === null) throw new ArgsError(`--${name} takes a scale like 1/8" = 1'-0" or 1" = 20'-0", not "${label}".`);
  return value;
}

const PLAN_USAGE ='plot sheet plan <job> <sheet> --file /full/path/plan.pdf [--page 2] [--printed "1/8\\" = 1\'-0\\""] [--scale "3/32\\" = 1\'-0\\"" | --fit] [--at x,y] | --remove';
const SCALE_USAGE = 'plot sheet scale <job> <sheet> --from x,y --to x,y --length "240\'" [--snap "3/32\\" = 1\'-0\\""] [--pages this|all]';

export const PLAN_COMMANDS: Command[] = [
  {
    name: "sheet plan",
    usage: PLAN_USAGE,
    summary:
      "Put a floor plan (PDF page, PNG or JPEG) under a plan Sheet, as Place Floor Plan does. A PDF that prints its scale (or --printed) goes on at the largest standard scale that fits, or at --scale; --fit fits the page with no scale (set one with sheet scale). --at x,y puts its top left corner there (Viewport inches): place one big floor on two Sheets at the same scale, each --at its own part, and each Sheet's key plan shows the whole floor with that Sheet's part hatched. The reply gives where it sits and the Drawing Scale. --remove takes it off.",
    run: async (ctx, args) => {
      if (bool(args, "remove")) return write(ctx, args, (doc) => [{ type: "removeUnderlay", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id }], "Remove floor plan");
      const file = path.resolve(need(args, "file", "the floor plan PDF or image"));
      const page = num(args, "page") ?? 1;
      if (!Number.isInteger(page) || page < 1) throw new ArgsError("--page takes a page number, 1 or more.");
      const seen = await inspectFile(file, page);
      const native = physicalScaleArg(args, "printed") ?? seen.printed;
      const wanted = scaleArg(args, "scale");
      const steps = (doc: PlotDocument): PlotAction[] => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        if (sheet.kind !== "plan") throw new ArgsError(`${arg(args, 1, "")} is not a plan Sheet. A floor plan goes on a Section B Sheet.`);
        let input = seen.input;
        if (!bool(args, "fit") && input.mimeType === "application/pdf") {
          if (wanted !== undefined && native === null) throw new ArgsError("Plot can't find a printed scale on that page. Give --printed (the scale the architect drew it at) with --scale.");
          if (native !== null) {
            const view = viewportBoxInches(sheet);
            const target = wanted !== undefined
              ? { label: formatDrawingScale(wanted), paperInPerWorldIn: wanted }
              : largestFittingScale({ pageWidthIn: input.sourceWidth / 72, pageHeightIn: input.sourceHeight / 72, native, view });
            if (target) input = { ...input, placeAt: { native, target: target.paperInPerWorldIn, label: target.label } };
          }
        }
        // --at puts the plan's top left corner there (Viewport inches), so two Sheets can each show part of one big floor (the key plan then shows it whole).
        const at = flag(args, "at") !== undefined ? parsePairArg(args, "at", "the plan's top left corner, Viewport inches") : null;
        return [{ type: "placeUnderlay", sheetId: sheet.id, ...input }, ...(at ? [{ type: "nudgeUnderlay" as const, sheetId: sheet.id, xIn: at.x, yIn: at.y }] : [])];
      };
      const before = planView(findSheetRef(openJob(ctx.root, arg(args, 0, "the job")).document, arg(args, 1, "the Sheet, like B01")));
      const result = write(ctx, args, steps, `Place floor plan ${seen.input.fileName}`);
      const job = planAfter(ctx, args, steps);
      // The desk asks about the scale when the new page is another size; here the reply says it is gone (bughunt 10).
      const lost = before?.drawingScale && job && !job.drawingScale;
      const note = lost ? `The new plan is another size, so ${drawingNumberOf(arg(args, 1, ""))} has no Drawing Scale now. Set one with plot sheet scale.` : undefined;
      return { ...result, printed: native === null ? null : formatPhysicalScale(native), plan: job, ...(note ? { note } : {}) };
    },
  },
  {
    name: "sheet scale",
    usage: SCALE_USAGE,
    summary:
      "Set a plan Sheet's Drawing Scale off two points on its floor plan a known length apart (Viewport inches, from sheet list's plan box), as Set Scale does. --snap resizes the plan so that length reads at a standard scale. --pages all sets every page of the same PDF.",
    run: (ctx, args) => {
      const a = parsePairArg(args, "from", "the first point, x,y");
      const b = parsePairArg(args, "to", "the second point, x,y");
      const length = need(args, "length", "the real length between the points, like 40' or 12'-6\"");
      const snap = scaleArg(args, "snap");
      if (snap !== undefined && !standardScales("architectural").concat(standardScales("engineering")).some((s) => Math.abs(s.paperInPerWorldIn - snap) < 1e-9)) {
        throw new ArgsError("--snap takes a standard scale, like 1/8\" = 1'-0\" or 1\" = 20'-0\".");
      }
      const pages = flag(args, "pages") ?? "this";
      if (pages !== "this" && pages !== "all") throw new ArgsError("--pages takes this or all.");
      const steps = (doc: PlotDocument): PlotAction[] => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        if (!sheet.viewport.underlay) throw new ArgsError(`${arg(args, 1, "")} has no floor plan. Place one first: plot sheet plan.`);
        return [{ type: "calibrateDrawingScale", sheetId: sheet.id, a: { xIn: a.x, yIn: a.y }, b: { xIn: b.x, yIn: b.y }, length, apply: { kind: pages === "all" ? "allPages" : "thisPage" }, ...(snap !== undefined ? { snapTo: snap } : {}) }];
      };
      const result = write(ctx, args, steps, "Set Drawing Scale");
      return { ...result, plan: planAfter(ctx, args, steps) };
    },
  },
];

/** "B01" as typed, upper case, for the reply's words. */
function drawingNumberOf(ref: string): string {
  return ref.trim().toUpperCase();
}

/** The plan after the step: read back from disk, or on a dry run (which writes nothing) worked out from the steps. */
function planAfter(ctx: Ctx, args: Args, steps: (doc: PlotDocument) => PlotAction[]) {
  if (!bool(args, "dry-run")) return findSheetRefAfter(ctx.root, args);
  const job = openJob(ctx.root, arg(args, 0, "the job"));
  const next = steps(job.document).reduce((document, action) => applyAction({ document, action }), job.document);
  return planView(findSheetRef(next, arg(args, 1, "the Sheet")));
}

/** The Sheet's plan box read back after the write (planOf in describe.ts). */
function findSheetRefAfter(root: string, args: Args) {
  const job = openJob(root, arg(args, 0, "the job"));
  return planView(findSheetRef(job.document, arg(args, 1, "the Sheet")));
}
