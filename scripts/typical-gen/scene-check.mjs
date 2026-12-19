// Pixel check of lifted scenes: each region's Plot column (the typical's whole
// drawing, which is the scene frame) beside Schneider's column, both at 300 dpi,
// plus a red/blue overlay and a difference. Writes scene-check.py's sheets.
//
//   SCHNEIDER_DIR=<references/schneider> node --experimental-strip-types \
//     scripts/typical-gen/scene-check.mjs <out dir> [rc-n2 col-n1 ...]
//
// Without region names, every typical that names a scene is checked.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { SCENES } = await import(pathToFileURL(join(root, "src/document/typical-gen/scenes/index.ts")).href);
const { chromium } = await import("playwright");
const [out, ...want] = process.argv.slice(2);
if (!out) throw new Error("usage: scene-check.mjs <out dir> [region ...]");
mkdirSync(out, { recursive: true });
const DPI = Number(process.env.DPI ?? 300);

const specs = [gen.CAMERA_N1, ...gen.ROCK_CENTER_CAMERAS, ...gen.MADISON_550_CAMERAS, ...gen.COLUMBIA_CAMERAS, ...gen.GALAXY_CAMERAS].filter((s) => s.scene);
const regions = specs.filter((s) => !want.length || want.includes(s.scene));
const cfg = {};
for (const f of ["rc", "col", "550", "gx"]) {
  try {
    Object.assign(cfg, JSON.parse(readFileSync(join(root, "scripts/typical-gen/scene-regions", `${f}.json`), "utf8")));
  } catch {
    /* job not lifted yet */
  }
}
const fontDir = join(root, "src/document/typical-gen/fonts");
const face = (file, weight, style) => `@font-face{font-family:Carlito;font-weight:${weight};font-style:${style};src:url(data:font/woff;base64,${readFileSync(join(fontDir, file)).toString("base64")}) format("woff")}`;
const css = [face("carlito-latin-400-normal.woff", 400, "normal"), face("carlito-latin-400-italic.woff", 400, "italic"), face("carlito-latin-700-normal.woff", 700, "normal")].join("");

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const plan = [];
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const spec of regions) {
    const d = gen.generateTypical(spec).drawing;
    const sc = SCENES[spec.scene];
    const svg = gen
      .drawingToSvg(d, DPI, 0, { css })
      .replace(/<svg [^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${sc.size[0] * DPI}" height="${sc.size[1] * DPI}" viewBox="0 0 ${sc.size[0]} ${sc.size[1]}">`);
    const png = join(out, `${spec.scene}-plot.png`);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await (await page.$("svg")).screenshot({ path: png });
    const c = cfg[spec.scene];
    plan.push({ name: spec.scene, pdf: c.pdf, page: c.page, rect: c.rect, ...(c.notes ? { notes: c.notes } : {}), plot: png });
  }
} finally {
  await browser.close();
}
writeFileSync(join(out, ".plan.json"), JSON.stringify({ dpi: DPI, regions: plan }));
const py = spawnSync("python3", [join(root, "scripts/typical-gen/scene-check.py"), join(out, ".plan.json"), out], { stdio: "inherit" });
if (py.status !== 0) throw new Error("scene-check.py failed");
