// Review set for Isaiah: for each region, Schneider's crop (PNG, 200 dpi) and
// Plot's output at the same scale and framing (SVG, vector, plus PNG), lined
// up on one anchor both drawings share. Writes docs/ui/build-v3/typical-gen/review/.
//
//   SCHNEIDER_PDF=".../SE-011 ... 99 pages.pdf" node --experimental-strip-types scripts/typical-gen/review.mjs
//
// With SCHNEIDER_DIR set too (the references/schneider folder), the camera
// typicals of all four jobs join the set (review-cameras.mjs).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "docs/ui/build-v3/typical-gen/review");
mkdirSync(out, { recursive: true });
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { anchorOf } = await import(pathToFileURL(join(root, "scripts/typical-gen/regions.mjs")).href);
const { REVIEW: DOOR_AND_N1 } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-regions.mjs")).href);
const { CAMERA_REVIEW, CAMERA_PDFS } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-cameras.mjs")).href);
const dir = process.env.SCHNEIDER_DIR;
const REVIEW = dir ? [...DOOR_AND_N1, ...CAMERA_REVIEW] : DOOR_AND_N1;
const { chromium } = await import("playwright");

const DPI = 200;
const pdf = process.env.SCHNEIDER_PDF;
if (!pdf) throw new Error("Set SCHNEIDER_PDF to SE-011");

const jobs = {
  a1: gen.DOOR_A1,
  "a1-42x96": gen.withDoorSize(gen.DOOR_A1, 42, 96, 120),
  a1w: gen.withWiegandReader(gen.DOOR_A1),
  n1: gen.CAMERA_N1,
  a5: gen.DOOR_STRIKE,
};
// Camera typicals by job and code, the keys review-cameras.mjs uses.
for (const [job, list] of [["rc", gen.ROCK_CENTER_CAMERAS], ["550", gen.MADISON_550_CAMERAS], ["col", gen.COLUMBIA_CAMERAS], ["gx", gen.GALAXY_CAMERAS]]) {
  for (const spec of list) jobs[`${job}-${spec.code}`] = spec;
}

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
    crops.push({ pdf: r.pdf ? join(dir, CAMERA_PDFS[r.pdf]) : pdf, page: r.page, rect: r.rect, dpi: DPI, png: join(out, `${r.name}-schneider.png`) });
    manifest.push({ region: r.name, title: r.title, typical: r.job, schneider: `${r.name}-schneider.png`, plotSvg: `${r.name}-plot.svg`, plotPng: `${r.name}-plot.png`, changed: r.changed, justified: r.justified ?? [] });
  }
} finally {
  await browser.close();
}
const plan = join(out, ".crops.json");
writeFileSync(plan, JSON.stringify(crops));
const py = spawnSync("python3", [join(root, "scripts/typical-gen/review-crops.py"), pdf, plan], { stdio: "inherit" });
if (py.status !== 0) throw new Error("review-crops.py failed");
writeFileSync(join(out, "manifest.json"), JSON.stringify({ round: "2026-10-01", dpi: DPI, source: dir ? "SE-011 Rev2 (Rock Center) pages 81, 95-99; 550 Madison Rev2 pages 66-72; Columbia Site O Rev4 pages 67-68; Galaxy Core and Shell Rev3 pages 146-151" : "SE-011 Rev2 (Rock Center), pages 81 and 95", regions: manifest }, null, 2) + "\n");
console.log(`wrote ${manifest.length} regions to ${out}`);
