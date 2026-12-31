import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { drawingToSvg, generateTypical, type TypicalSpec } from "../document/typical-gen/index.ts";

/**
 * A Typical's drawing as a picture an agent can look at: the generator's
 * own SVG (the same geometry the detail Sheet prints), and a PNG of it drawn
 * by Chromium with Carlito (Calibri's metric twin) embedded, so the words sit
 * where they print. The PNG is the "independent visual check": a reader who
 * has not seen the data looks at it cold.
 */

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "document", "typical-gen", "fonts");

function fontCss(): string {
  const face = (file: string, weight: number, style: string) =>
    `@font-face{font-family:Carlito;font-weight:${weight};font-style:${style};src:url(data:font/woff;base64,${readFileSync(path.join(FONT_DIR, file)).toString("base64")}) format("woff")}`;
  return [face("carlito-latin-400-normal.woff", 400, "normal"), face("carlito-latin-400-italic.woff", 400, "italic"), face("carlito-latin-700-normal.woff", 700, "normal")].join("");
}

export function typicalSvg(spec: TypicalSpec, dpi = 150): { svg: string; widthIn: number; heightIn: number } {
  const out = generateTypical(spec);
  return { svg: drawingToSvg(out.drawing, dpi, 0.1, { css: fontCss() }), widthIn: out.drawing.width, heightIn: out.drawing.height };
}

const BROWSERS = ["/opt/pw-browsers/chromium"];

/** Playwright's Chromium: the bundled one, else the machine's Chrome (on Isaiah's PC the bundled browser is often missing). */
async function launchChromium() {
  const { chromium } = await import("playwright");
  const executablePath = BROWSERS.find((p) => existsSync(p));
  return chromium.launch(executablePath ? { executablePath } : {}).catch(() => chromium.launch({ channel: "chrome" }));
}

/** Write the SVG, and a PNG beside it when `png` is given. Returns what it wrote. */
export async function renderTypical(spec: TypicalSpec, input: { svg: string; png?: string; dpi?: number }): Promise<{ svg: string; png?: string; widthIn: number; heightIn: number }> {
  const drawn = typicalSvg(spec, input.dpi ?? 150);
  writeFileSync(input.svg, drawn.svg);
  if (!input.png) return { svg: input.svg, widthIn: drawn.widthIn, heightIn: drawn.heightIn };
  const browser = await launchChromium();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:#fff">${drawn.svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    const el = await page.$("svg");
    if (!el) throw new Error("The drawing did not render");
    await el.screenshot({ path: input.png });
  } finally {
    await browser.close();
  }
  return { svg: input.svg, png: input.png, widthIn: drawn.widthIn, heightIn: drawn.heightIn };
}

/**
 * One issued page as a picture: the page's PDF, made by Issue's own code,
 * drawn by pdf.js inside Chromium at `dpi`, the way a PDF reader shows it.
 * `crop` is a box on the paper in inches from its top left corner.
 */
export type PdfPagePicture = { readonly png: Buffer; readonly widthPx: number; readonly heightPx: number };

const PDFJS_DIR = path.dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
const ORIGIN = "http://plot-render.local";

const TYPES: { readonly [ext: string]: string } = { ".mjs": "text/javascript", ".js": "text/javascript", ".html": "text/html", ".pdf": "application/pdf" };

/** Runs in the page: pdf.js draws page 1 of /page.pdf on a canvas and hands back the PNG as base64. */
const DRAW = `async ({ dpi, crop }) => {
  const pdfjs = await import("/pdfjs/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/build/pdf.worker.mjs";
  const pdf = await pdfjs.getDocument({ url: "/page.pdf", wasmUrl: "/pdfjs/wasm/", standardFontDataUrl: "/pdfjs/standard_fonts/", cMapUrl: "/pdfjs/cmaps/", cMapPacked: true }).promise;
  const page = await pdf.getPage(1);
  const scale = dpi / 72;
  const full = page.getViewport({ scale });
  const box = crop ? { x: crop.x * dpi, y: crop.y * dpi, w: crop.w * dpi, h: crop.h * dpi } : { x: 0, y: 0, w: full.width, h: full.height };
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.w));
  canvas.height = Math.max(1, Math.round(box.h));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const viewport = page.getViewport({ scale, offsetX: -box.x, offsetY: -box.y });
  await page.render({ canvasContext: ctx, canvas, viewport, background: "#fff" }).promise;
  const url = canvas.toDataURL("image/png");
  return { b64: url.slice(url.indexOf(",") + 1), w: canvas.width, h: canvas.height };
}`;

export async function pdfPageToPng(pdf: Uint8Array, input: { dpi: number; crop?: { x: number; y: number; w: number; h: number } }): Promise<PdfPagePicture> {
  const browser = await launchChromium();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    await page.route(`${ORIGIN}/**`, async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/page.pdf") return route.fulfill({ status: 200, contentType: TYPES[".pdf"], body: Buffer.from(pdf) });
      if (url.pathname === "/") return route.fulfill({ status: 200, contentType: TYPES[".html"], body: "<!doctype html><html><body></body></html>" });
      const file = path.join(PDFJS_DIR, path.normalize(decodeURIComponent(url.pathname.replace(/^\/pdfjs\//, ""))));
      if (!url.pathname.startsWith("/pdfjs/") || !file.startsWith(PDFJS_DIR) || !existsSync(file)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
    });
    await page.goto(`${ORIGIN}/`);
    const out = (await page.evaluate(`(${DRAW})(${JSON.stringify(input)})`)) as { b64: string; w: number; h: number };
    return { png: Buffer.from(out.b64, "base64"), widthPx: out.w, heightPx: out.h };
  } finally {
    await browser.close();
  }
}
