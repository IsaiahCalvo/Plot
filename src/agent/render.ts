import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

/** Write the SVG, and a PNG beside it when `png` is given. Returns what it wrote. */
export async function renderTypical(spec: TypicalSpec, input: { svg: string; png?: string; dpi?: number }): Promise<{ svg: string; png?: string; widthIn: number; heightIn: number }> {
  const drawn = typicalSvg(spec, input.dpi ?? 150);
  writeFileSync(input.svg, drawn.svg);
  if (!input.png) return { svg: input.svg, widthIn: drawn.widthIn, heightIn: drawn.heightIn };
  const { chromium } = await import("playwright");
  const executablePath = BROWSERS.find((p) => existsSync(p));
  const browser = await chromium.launch(executablePath ? { executablePath } : {}).catch(() => chromium.launch({ channel: "chrome" }));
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
