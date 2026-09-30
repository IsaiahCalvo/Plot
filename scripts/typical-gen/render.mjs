// Render generated typicals next to the Schneider pages they copy, and build
// the overlay/diff sheets that prove each detail matches.
//
//   SCHNEIDER_PDF=".../SE-011 ... 99 pages.pdf" node --experimental-strip-types scripts/typical-gen/render.mjs
//
// Writes SVG + PNG for each generated typical, a side-by-side PNG, and (with
// SCHNEIDER_PDF) per-detail overlays into docs/ui/build-v3/typical-gen/.
// Without SCHNEIDER_PDF the Schneider crops already in that folder are reused
// and overlays are skipped.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "docs/ui/build-v3/typical-gen");
mkdirSync(out, { recursive: true });
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { REGIONS, anchorOf } = await import(pathToFileURL(join(root, "scripts/typical-gen/regions.mjs")).href);
const { chromium } = await import("playwright");

const DPI = 200;
const MARGIN = 0.1;
const jobs = [
  { name: "a1", spec: gen.DOOR_A1, ref: "ref-a1.png" },
  { name: "n1", spec: gen.CAMERA_N1, ref: "ref-n1.png" },
  { name: "a5", spec: gen.DOOR_STRIKE, ref: null },
  // A1 with the full-terminal (Wiegand) reader SE-011 draws, to overlay its reader and columns one to one.
  { name: "a1w", spec: { ...gen.DOOR_A1, parts: gen.DOOR_A1.parts.map((p) => (p.id === "CR" ? gen.CARD_READER_WIEGAND : p)) }, ref: null },
];

// Carlito (metric twin of Calibri) ships in the repo; embed it so Chromium draws Calibri text at Calibri widths.
const fontDir = join(root, "src/document/typical-gen/fonts");
const face = (file, weight, style) =>
  `@font-face{font-family:Carlito;font-weight:${weight};font-style:${style};src:url(data:font/woff;base64,${readFileSync(join(fontDir, file)).toString("base64")}) format("woff")}`;
const css = [face("carlito-latin-400-normal.woff", 400, "normal"), face("carlito-latin-400-italic.woff", 400, "italic"), face("carlito-latin-700-normal.woff", 700, "normal")].join("");

const pdf = process.env.SCHNEIDER_PDF;
const havePdf = pdf && existsSync(pdf);
if (havePdf) {
  const r = spawnSync("python3", [join(root, "scripts/typical-gen/crop-refs.py"), pdf, out, String(DPI)], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("crop-refs.py failed");
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const plan = [];
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const report = [];
  for (const job of jobs) {
    const t = gen.generateTypical(job.spec);
    const svg = gen.drawingToSvg(t.drawing, DPI, MARGIN, { css });
    writeFileSync(join(out, `${job.name}.svg`), svg);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    const el = await page.$("svg");
    await el.screenshot({ path: join(out, `${job.name}.png`) });
    report.push({ code: job.spec.code, ...t.report, size: `${t.drawing.width.toFixed(2)} x ${t.drawing.height.toFixed(2)} in` });
    for (const r of REGIONS.filter((q) => q.job === job.name)) {
      const [ax, ay] = anchorOf(t.drawing.prims, r.ours);
      plan.push({ ...r, png: join(out, `${job.name}.png`), ourAnchorPx: [(ax + MARGIN) * DPI, (ay + MARGIN) * DPI], dpi: DPI });
    }
    const refPath = job.ref && join(out, job.ref);
    if (refPath && existsSync(refPath)) {
      const img = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
      await page.setContent(
        `<html><body style="margin:0;background:#eee;font:14px sans-serif;display:flex;gap:16px;padding:12px;align-items:flex-start">
          <figure style="margin:0"><figcaption>Schneider SE-011</figcaption><img src="${img(refPath)}"></figure>
          <figure style="margin:0"><figcaption>Plot generated</figcaption><img src="${img(join(out, job.name + ".png"))}"></figure>
        </body></html>`,
        { waitUntil: "load" },
      );
      await page.screenshot({ path: join(out, `compare-${job.name}.png`), fullPage: true });
    }
  }
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}

if (havePdf) {
  const planPath = join(out, "overlay", "plan.json");
  mkdirSync(dirname(planPath), { recursive: true });
  writeFileSync(planPath, JSON.stringify(plan.map((p) => ({ ...p, png: p.png.slice(root.length + 1) })), null, 1) + "\n");
  const r = spawnSync("python3", [join(root, "scripts/typical-gen/overlay.py"), pdf, planPath, root], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("overlay.py failed");
}
