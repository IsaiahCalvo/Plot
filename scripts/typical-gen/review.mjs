// Review set for Isaiah: for each region, Schneider's crop (PNG, 200 dpi) and
// Plot's output at the same scale and framing (SVG, vector, plus PNG), lined
// up on one anchor both drawings share. Writes docs/ui/build-v3/typical-gen/review/.
//
//   SCHNEIDER_PDF=".../SE-011 ... 99 pages.pdf" node --experimental-strip-types scripts/typical-gen/review.mjs
//
// AV typicals (family S) have no SE-011 page; their references are Bogen's
// connectivity drawings (BOGEN_DIR) and Elyon's Rock Center AV set (RCH_AV_PDF),
// listed in review-av-regions.mjs. Both are needed for the AV regions.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "docs/ui/build-v3/typical-gen/review");
mkdirSync(out, { recursive: true });
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { anchorOf } = await import(pathToFileURL(join(root, "scripts/typical-gen/regions.mjs")).href);
const { REVIEW } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-regions.mjs")).href);
const { AV_REVIEW } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-av-regions.mjs")).href);
const { AV_TYPICALS } = await import(pathToFileURL(join(root, "src/document/typical-gen/presets/av-index.ts")).href);
const { chromium } = await import("playwright");

const DPI = 200;
const pdf = process.env.SCHNEIDER_PDF;
if (!pdf) throw new Error("Set SCHNEIDER_PDF to SE-011");
const bogenDir = process.env.BOGEN_DIR;
const rchPdf = process.env.RCH_AV_PDF;
if (!bogenDir || !rchPdf) throw new Error("Set BOGEN_DIR (Bogen connectivity drawings) and RCH_AV_PDF (RCH AV shop drawings)");

const jobs = {
  a1: gen.DOOR_A1,
  "a1-42x96": gen.withDoorSize(gen.DOOR_A1, 42, 96, 120),
  a1w: gen.withWiegandReader(gen.DOOR_A1),
  n1: gen.CAMERA_N1,
  a5: gen.DOOR_STRIKE,
};

const fontDir = join(root, "src/document/typical-gen/fonts");
const face = (file, weight, style) =>
  `@font-face{font-family:Carlito;font-weight:${weight};font-style:${style};src:url(data:font/woff;base64,${readFileSync(join(fontDir, file)).toString("base64")}) format("woff")}`;
const css = [face("carlito-latin-400-normal.woff", 400, "normal"), face("carlito-latin-400-italic.woff", 400, "italic"), face("carlito-latin-700-normal.woff", 700, "normal")].join("");

/** The SVG cut to a window in paper inches: same drawing, a new viewBox, true 200 dpi pixel size. */
function windowSvg(svg, x, y, w, h) {
  return svg
    .replace(/<svg [^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${(w * DPI).toFixed(1)}" height="${(h * DPI).toFixed(1)}" viewBox="${x.toFixed(4)} ${y.toFixed(4)} ${w.toFixed(4)} ${h.toFixed(4)}">`)
    .replace(/<rect x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*" fill="#fff"\/>/, `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`);
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const crops = [];
const manifest = [];
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const svgs = {};
  for (const [name, spec] of Object.entries(jobs)) {
    const t = gen.generateTypical(spec);
    svgs[name] = { svg: gen.drawingToSvg(t.drawing, DPI, 0.1, { css }), prims: t.drawing.prims };
  }
  for (const r of REVIEW) {
    const job = svgs[r.job];
    const [ax, ay] = anchorOf(job.prims, r.ours);
    const [x0, y0, x1, y1] = r.rect;
    const win = { x: ax + (x0 - r.s[0]) / 72, y: ay + (y0 - r.s[1]) / 72, w: (x1 - x0) / 72, h: (y1 - y0) / 72 };
    const svg = windowSvg(job.svg, win.x, win.y, win.w, win.h);
    writeFileSync(join(out, `${r.name}-plot.svg`), svg);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await (await page.$("svg")).screenshot({ path: join(out, `${r.name}-plot.png`) });
    crops.push({ page: r.page, rect: r.rect, dpi: DPI, png: join(out, `${r.name}-schneider.png`) });
    manifest.push({ region: r.name, title: r.title, typical: r.job, schneider: `${r.name}-schneider.png`, plotSvg: `${r.name}-plot.svg`, plotPng: `${r.name}-plot.png`, changed: r.changed, justified: r.justified ?? [] });
  }
  // AV regions: Plot's views (down to the key list) or wiring alone, beside the drawing it was built from.
  for (const r of AV_REVIEW) {
    const spec = AV_TYPICALS.find((t) => t.code === r.job);
    const t = gen.generateTypical(spec);
    let d;
    if (r.plot === "wiring") d = { width: t.wiring.width, height: t.wiring.height, prims: t.wiring.prims, face: t.drawing.face };
    else {
      const [, keyTop] = anchorOf(t.drawing.prims, { tag: "keyList", at: "topLeft" });
      d = { ...t.drawing, height: keyTop - 0.1 };
    }
    let svg = gen.drawingToSvg(d, DPI, 0.1, { css });
    if (r.device) {
      const box = d.prims.find((p) => p.tag === `device:${r.device}`);
      svg = windowSvg(svg, box.x - 0.35, box.y - 0.9, box.w + 0.7, box.h + 1.25);
    }
    writeFileSync(join(out, `${r.name}-plot.svg`), svg);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await (await page.$("svg")).screenshot({ path: join(out, `${r.name}-plot.png`) });
    const refPdf = r.ref.src === "bogen" ? join(bogenDir, r.ref.file) : rchPdf;
    crops.push({ pdf: refPdf, page: r.ref.page, rect: r.ref.rect, dpi: DPI, png: join(out, `${r.name}-reference.png`) });
    const reference = r.ref.src === "bogen" ? `Bogen, ${r.ref.file}` : `Elyon for Schneider, RCH AV System Shop Drawings Rev0, page ${r.ref.page}`;
    manifest.push({ region: r.name, title: r.title, typical: r.job, reference, referencePng: `${r.name}-reference.png`, plotSvg: `${r.name}-plot.svg`, plotPng: `${r.name}-plot.png`, changed: r.changed, justified: r.justified ?? [] });
  }
} finally {
  await browser.close();
}
const plan = join(out, ".crops.json");
writeFileSync(plan, JSON.stringify(crops));
const py = spawnSync("python3", [join(root, "scripts/typical-gen/review-crops.py"), pdf, plan], { stdio: "inherit" });
if (py.status !== 0) throw new Error("review-crops.py failed");
writeFileSync(join(out, "manifest.json"), JSON.stringify({ round: "2026-10-01", dpi: DPI, source: "SE-011 Rev2 (Rock Center), pages 81 and 95; AV (S family): Bogen connectivity drawings and RCH AV shop drawings", regions: manifest }, null, 2) + "\n");
console.log(`wrote ${manifest.length} regions to ${out}`);
