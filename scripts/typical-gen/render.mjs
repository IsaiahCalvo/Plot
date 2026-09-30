// Render generated typicals next to the Schneider pages they copy.
//
//   node --experimental-strip-types scripts/typical-gen/render.mjs
//
// Writes SVG + PNG for each generated typical and a side-by-side PNG into
// docs/ui/build-v3/typical-gen/. The Schneider crops come from
// scripts/typical-gen/crop-refs.py when SCHNEIDER_PDF points at SE-011;
// otherwise the crops already in that folder are reused.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "docs/ui/build-v3/typical-gen");
mkdirSync(out, { recursive: true });
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { chromium } = await import("playwright");

const DPI = 150;
const jobs = [
  { name: "a1", spec: gen.DOOR_A1, ref: "ref-a1.png" },
  { name: "n1", spec: gen.CAMERA_N1, ref: "ref-n1.png" },
  { name: "a5", spec: gen.DOOR_STRIKE, ref: null },
];

const pdf = process.env.SCHNEIDER_PDF;
if (pdf && existsSync(pdf)) {
  const r = spawnSync("python3", [join(root, "scripts/typical-gen/crop-refs.py"), pdf, out, String(DPI)], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("crop-refs.py failed");
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const report = [];
  for (const job of jobs) {
    const t = gen.generateTypical(job.spec, job.width ? { width: job.width } : {});
    const svg = gen.drawingToSvg(t.drawing, DPI);
    writeFileSync(join(out, `${job.name}.svg`), svg);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    const el = await page.$("svg");
    await el.screenshot({ path: join(out, `${job.name}.png`) });
    report.push({ code: job.spec.code, ...t.report, size: `${t.drawing.width.toFixed(2)} x ${t.drawing.height.toFixed(2)} in` });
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
