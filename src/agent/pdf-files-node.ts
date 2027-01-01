import { createRequire } from "node:module";
import path from "node:path";

/** pdf.js's own folders: its reader for JPEG 2000 scans, fonts and letter tables. Goes into every `getDocument` here (sheet/pdf-needs.ts is the browser's). */
const at = (dir: string): string => `${path.join(path.dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json")), dir)}/`;

export const nodePdfFiles = (): { wasmUrl: string; standardFontDataUrl: string; cMapUrl: string; cMapPacked: true } => ({
  wasmUrl: at("wasm"),
  standardFontDataUrl: at("standard_fonts"),
  cMapUrl: at("cmaps"),
  cMapPacked: true,
});
