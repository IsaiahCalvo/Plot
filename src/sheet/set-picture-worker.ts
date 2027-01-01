/// <reference lib="webworker" />
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs";
import { pagePicture, renderPreviewPdf } from "../document/print.ts";
import { usePdfjs, usePicturePixels, type PdfjsLike } from "../document/plan-text-read.ts";
import type { PlotDocument } from "../document/model.ts";
import { takeArt, type ArtPiece } from "../document/typical-gen/art.ts";
import { registerVendorArt } from "../document/typical-gen/symbols/products/vendor.ts";
import { PDF_NEEDS } from "./pdf-needs.ts";
import { browserPicturePixels } from "./picture-pixels-browser.ts";
import { withPatch, withPlans, type JobPatch, type SlimDocument } from "./set-picture-job.ts";

/**
 * Draws a Page's picture for the whole set view (set-pictures.ts), off the main thread: the Page as it
 * prints, then that PDF's picture at the width asked for. Nothing here touches the screen, so a set of
 * any size draws while the board zooms and the rails open.
 */

export type SetPictureAsk =
  | { readonly kind: "art-piece"; readonly piece: ArtPiece }
  /** The pieces are all here: put them together, and take the makers' own art. */
  | { readonly kind: "art"; readonly makers: readonly unknown[] }
  | { readonly kind: "job"; readonly serial: number; readonly patch: JobPatch; readonly plans: ReadonlyMap<number, string> }
  | { readonly kind: "draw"; readonly id: number; readonly sheetId: string; readonly width: number; readonly have: string | null; readonly keep: boolean }
  /** One Page as a preview prints, its longer side `side` px, as a file: Home's pictures (page-picture-off.ts). */
  | { readonly kind: "print"; readonly id: number; readonly sheetId: string; readonly side: number };

export type SetPictureAnswer = {
  readonly id: number;
  readonly serial: number;
  readonly mark?: string;
  /** Missing when the Page still draws what `have` showed: nothing to do. */
  readonly bitmap?: ImageBitmap;
  /** The picture as a small file, to keep for the next time the job opens. */
  readonly file?: Blob;
  readonly error?: string;
};

const scope = self as unknown as DedicatedWorkerGlobalScope;
// pdf.js runs inside this worker: with its own half already loaded it starts no second one.
(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = pdfjsWorker;

class PictureCanvas {
  create(width: number, height: number) {
    const canvas = new OffscreenCanvas(Math.max(1, width), Math.max(1, height));
    return { canvas, context: canvas.getContext("2d") };
  }
  reset(pair: { canvas: OffscreenCanvas }, width: number, height: number): void {
    pair.canvas.width = Math.max(1, width);
    pair.canvas.height = Math.max(1, height);
  }
  destroy(pair: { canvas: OffscreenCanvas | null; context: unknown }): void {
    if (pair.canvas) pair.canvas.width = pair.canvas.height = 0;
    pair.canvas = null;
    pair.context = null;
  }
}

/** The page's filters are SVG in the document, which a worker has none of; a printed Page uses none. */
class NoFilters {
  addFilter(): string { return "none"; }
  addHCMFilter(): string { return "none"; }
  addAlphaFilter(): string { return "none"; }
  addLuminosityFilter(): string { return "none"; }
  addHighlightHCMFilter(): string { return "none"; }
  destroy(): void {}
}

const open = (data: Uint8Array) => pdfjsLib.getDocument({
  ...PDF_NEEDS,
  data,
  disableAutoFetch: true,
  disableStream: true,
  verbosity: 0,
  ownerDocument: { fonts: (scope as unknown as { fonts: unknown }).fonts } as unknown as HTMLDocument,
  CanvasFactory: PictureCanvas,
  FilterFactory: NoFilters,
});

usePdfjs(async () => ({ getDocument: (options: Record<string, unknown>) => pdfjsLib.getDocument({ ...PDF_NEEDS, ...options, verbosity: 0, CanvasFactory: PictureCanvas, FilterFactory: NoFilters }) }) as unknown as PdfjsLike);
usePicturePixels(browserPicturePixels);

/** The job as it came, plans out. */
let slim: SlimDocument | null = null;
let job: { serial: number; document: PlotDocument } | null = null;
const plans = new Map<number, string>();

/** The last few Pages' PDFs, open: a sharper picture of the same Page then costs its pixels alone. */
type OpenPage = { serial: number; mark: string; pdf: Promise<Awaited<ReturnType<typeof open>["promise"]>> };
const pages = new Map<string, OpenPage>();
const KEEP_OPEN = 12;

async function pageFor(sheetId: string): Promise<OpenPage> {
  const now = job!;
  const was = pages.get(sheetId);
  if (was?.serial === now.serial) return was;
  const made = await pagePicture(now.document, sheetId);
  if (was && was.mark === made.mark) {
    was.serial = now.serial;
    return was;
  }
  void was?.pdf.then((pdf) => pdf.destroy()).catch(() => undefined);
  let pdf: OpenPage["pdf"] | null = null;
  // The PDF is written only when a picture is wanted: most Pages answer "nothing changed" first.
  const page: OpenPage = {
    serial: now.serial,
    mark: made.mark,
    get pdf() {
      return (pdf ??= made.write().then((bytes) => open(bytes).promise));
    },
  };
  pages.delete(sheetId);
  pages.set(sheetId, page);
  while (pages.size > KEEP_OPEN) {
    const [oldest, old] = pages.entries().next().value!;
    pages.delete(oldest);
    void old.pdf.then((file) => file.destroy()).catch(() => undefined);
  }
  return page;
}

async function draw(ask: Extract<SetPictureAsk, { kind: "draw" }>): Promise<SetPictureAnswer> {
  const serial = job?.serial ?? -1;
  if (!job) return { id: ask.id, serial, error: "No job" };
  const page = await pageFor(ask.sheetId);
  if (ask.have === page.mark) return { id: ask.id, serial, mark: page.mark };
  const sheet = await (await page.pdf).getPage(1);
  const base = sheet.getViewport({ scale: 1 });
  // pdf.js draws no line thinner than one px, so a small picture of a table came out as a black mesh. Drawn
  // bigger and shrunk, a thin line keeps its true weight, as on the desk.
  const over = ask.width === 1024 ? 3 : ask.width <= 1728 ? 2 : 1;
  const viewport = sheet.getViewport({ scale: (ask.width * over) / base.width });
  const width = ask.width;
  const height = Math.max(1, Math.round(viewport.height / over));
  const big = new OffscreenCanvas(width * over, height * over);
  // Drawn in memory: small pictures of many Pages come out faster than through the graphics card's queue.
  const context = big.getContext("2d", { alpha: false, willReadFrequently: true })!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, big.width, big.height);
  await sheet.render({ canvas: big as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise;
  let canvas = big;
  if (over > 1) {
    canvas = new OffscreenCanvas(width, height);
    const small = canvas.getContext("2d", { alpha: false, willReadFrequently: true })!;
    small.imageSmoothingQuality = "high";
    small.drawImage(big, 0, 0, width, height);
    big.width = big.height = 0;
  }
  const file = ask.keep ? await canvas.convertToBlob({ type: "image/webp", quality: 0.9 }).catch(() => undefined) : undefined;
  return { id: ask.id, serial, mark: page.mark, bitmap: canvas.transferToImageBitmap(), ...(file ? { file } : {}) };
}

async function print(ask: Extract<SetPictureAsk, { kind: "print" }>): Promise<SetPictureAnswer> {
  const serial = job?.serial ?? -1;
  if (!job) return { id: ask.id, serial, error: "No job" };
  const pdf = await open(await renderPreviewPdf(job.document, ask.sheetId)).promise;
  try {
    const sheet = await pdf.getPage(1);
    const base = sheet.getViewport({ scale: 1 });
    const viewport = sheet.getViewport({ scale: ask.side / Math.max(base.width, base.height) });
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height)));
    const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true })!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await sheet.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise;
    return { id: ask.id, serial, file: await canvas.convertToBlob({ type: "image/png" }) };
  } finally {
    void pdf.destroy();
  }
}

let line: Promise<void> = Promise.resolve();
const pieces: ArtPiece[] = [];

scope.addEventListener("message", (event: MessageEvent<SetPictureAsk>) => {
  const ask = event.data;
  // One at a time, in the order they came: a draw never sees half of a new job. (pdf.js posts here too.)
  if (ask?.kind === "art-piece") pieces.push(ask.piece);
  if (ask?.kind === "art") line = line.then(() => {
      takeArt(pieces.splice(0));
      for (const maker of ask.makers) registerVendorArt(maker);
    });
  if (ask?.kind === "job") {
    line = line.then(() => {
      for (const [key, bytes] of ask.plans) plans.set(key, bytes);
      slim = withPatch(slim, ask.patch);
      job = { serial: ask.serial, document: withPlans(slim, plans) };
    });
  }
  if (ask?.kind === "draw" || ask?.kind === "print") {
    line = line.then(async () => {
      let answer: SetPictureAnswer;
      try {
        answer = await (ask.kind === "print" ? print(ask) : draw(ask));
      } catch (error) {
        answer = { id: ask.id, serial: job?.serial ?? -1, error: error instanceof Error ? error.message : String(error) };
      }
      scope.postMessage(answer, answer.bitmap ? [answer.bitmap] : []);
    });
  }
});
