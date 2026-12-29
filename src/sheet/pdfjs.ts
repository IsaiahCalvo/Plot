// pdf.js's "legacy" build is the same engine with stand-ins for what older
// browsers lack. The plain one throws before Chrome 119 and Safari 17.4
// (Promise.withResolvers), so no plan opened there (KAL-978). Keep every import on it.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

export { pdfjs };
