/**
 * The address of every file pdf.js asks for by name: the reader for JPEG 2000 pictures, the letter tables of
 * Asian fonts, and the fonts a PDF counts on without carrying them. Loaded the first time one is needed (pdf-needs.ts).
 */
const tables = import.meta.glob("../../node_modules/pdfjs-dist/cmaps/*.bcmap", { query: "?url&no-inline", import: "default", eager: true }) as Record<string, string>;
const fonts = import.meta.glob("../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}", { query: "?url&no-inline", import: "default", eager: true }) as Record<string, string>;
const readers = import.meta.glob("../../node_modules/pdfjs-dist/wasm/openjpeg.wasm", { query: "?url&no-inline", import: "default", eager: true }) as Record<string, string>;

export const PDF_FILES: ReadonlyMap<string, string> = new Map(
  Object.entries({ ...tables, ...fonts, ...readers }).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);
