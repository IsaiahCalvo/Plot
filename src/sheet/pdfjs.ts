// pdf.js's "legacy" build is the same engine with stand-ins for what older
// browsers lack. The plain one throws before Chrome 119 and Safari 17.4
// (Promise.withResolvers), so no plan opened there (KAL-978). Keep every import on it.
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { PDF_NEEDS } from "./pdf-needs.ts";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

/**
 * pdf.js asks for its reader file once and keeps the answer, a failure too: a plan opened with no internet stayed away
 * after the internet was back, until a reload. This has it ask again. Call it after a load failure.
 */
const READER = "_setupFakeWorkerGlobal";
const askForReader = Object.getOwnPropertyDescriptor(pdfjsLib.PDFWorker, READER);
export function forgetPdfReaderFailure(): void {
  if (askForReader) Object.defineProperty(pdfjsLib.PDFWorker, READER, askForReader);
}
// In a worker too: every place that reads a PDF.
globalThis.addEventListener?.("online", forgetPdfReaderFailure);

/** pdf.js, with the files it needs beside it in every document it opens. */
export const pdfjs = {
  ...pdfjsLib,
  getDocument: (options: Parameters<typeof pdfjsLib.getDocument>[0] & object) => pdfjsLib.getDocument({ ...PDF_NEEDS, ...options } as Parameters<typeof pdfjsLib.getDocument>[0]),
};
