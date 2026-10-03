// Review set for Isaiah: for each region, Schneider's crop (PNG, 200 dpi) and
// Plot's output at the same scale and framing (SVG, vector, plus PNG), lined
// up on one anchor both drawings share. Writes docs/ui/build-v3/typical-gen/review/.
//
//   SCHNEIDER_PDF=".../SE-011 ... 99 pages.pdf" \
//   GALAXY_PDF=".../Galaxy Core and Shell - Combined Rev3 ... 158 pages.pdf" \
//   MADISON_PDF=".../550 Madison - Security Shop Drawing Submittal Rev2 ... 77 pages.pdf" \
//   COLUMBIA_PDF=".../Columbia Site O ... 68 pages.pdf" \
//     node --experimental-strip-types scripts/typical-gen/review.mjs
//
// Or SCHNEIDER_DIR=<the references/schneider folder> finds all four by name.
// The camera typicals of all four jobs (review-cameras.mjs) join the set too.
// A region whose PDF is not given keeps its Plot side and says so.
//
// AV typicals (family V) have no SE-011 page; their references are Bogen's
// connectivity drawings (BOGEN_DIR), Elyon's Rock Center AV set (RCH_AV_PDF) and
// SE-011's own PoE camera pattern, listed in review-av-regions.mjs. Without them
// the AV regions keep their Plot side. REVIEW_ONLY=av redoes the AV regions alone
// and keeps every other region of manifest.json as it is.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "docs/ui/build-v3/typical-gen/review");
mkdirSync(out, { recursive: true });
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { anchorOf } = await import(pathToFileURL(join(root, "scripts/typical-gen/regions.mjs")).href);
const { REVIEW: SE011_REGIONS } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-regions.mjs")).href);
const { HARDWARE_REVIEW, PLOT_ONLY: HARDWARE_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-regions-hardware.mjs")).href);
const { CAMERA_REVIEW } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-cameras.mjs")).href);
const { POLE_JOBS, POLE_REVIEW, POLE_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-pole-ptz-lpr.mjs")).href);
const { NET_JOBS, NET_REVIEW, NET_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-network.mjs")).href);
const REVIEW = [...SE011_REGIONS, ...HARDWARE_REVIEW, ...CAMERA_REVIEW, ...POLE_REVIEW, ...NET_REVIEW];
const { WV_JOBS, WV_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-wireless-vape.mjs")).href);
const { IC_JOBS, IC_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-intrusion-cellular.mjs")).href);
const { SYS_JOBS, SYS_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-systems.mjs")).href);
const { GAP_JOBS, GAP_PLOT_ONLY } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-gaps.mjs")).href);
const PLOT_ONLY = [...HARDWARE_PLOT_ONLY, ...POLE_PLOT_ONLY, ...NET_PLOT_ONLY, ...WV_PLOT_ONLY, ...IC_PLOT_ONLY, ...SYS_PLOT_ONLY, ...GAP_PLOT_ONLY];
const { AV_REVIEW } = await import(pathToFileURL(join(root, "scripts/typical-gen/review-av-regions.mjs")).href);
const { AV_TYPICALS } = await import(pathToFileURL(join(root, "src/document/typical-gen/presets/av-index.ts")).href);
const { chromium } = await import("playwright");

const DPI = 200;
const dir = process.env.SCHNEIDER_DIR;
const inDir = (sub, file) => (dir ? join(dir, sub, file) : undefined);
const PDFS = {
  se011: process.env.SCHNEIDER_PDF ?? inDir("Rockefeller Center Hotel", "SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf"),
  galaxy: process.env.GALAXY_PDF ?? inDir("Project Galaxy - 310 Hudson", "Galaxy Core and Shell - Combined Rev3 - 2023-04-26 - 158 pages.pdf"),
  madison: process.env.MADISON_PDF ?? inDir("550 Madison", "550 Madison - Security Shop Drawing Submittal Rev2 - 2021-04-28 - 77 pages.pdf"),
  columbia: process.env.COLUMBIA_PDF ?? inDir("Columbia University", "Columbia Site O - Security Shop Drawings Rev4 - 2024-03-01 - 68 pages.pdf"),
};
// REVIEW_ONLY naming only Plot-only regions (no Schneider side) needs no PDF.
const plotOnlyRun = !!process.env.REVIEW_ONLY && process.env.REVIEW_ONLY.split(",").every((n) => PLOT_ONLY.some((p) => p.name === n));
if (!plotOnlyRun && (!PDFS.se011 || !existsSync(PDFS.se011))) throw new Error("Set SCHNEIDER_PDF to SE-011 (or SCHNEIDER_DIR)");
const SOURCES = { se011: "SE-011 Rev2 (Rock Center)", galaxy: "Galaxy Core and Shell Rev3", madison: "550 Madison submittal Rev2", columbia: "Columbia Site O Rev4" };
const bogenDir = process.env.BOGEN_DIR;
const rchPdf = process.env.RCH_AV_PDF ?? inDir("Rockefeller Center Hotel", "RCH - AV System Shop Drawings Rev0 - 2024-05-30 - 18 pages.pdf");

const jobs = {
  a1: gen.DOOR_A1,
  "a1-42x96": gen.withDoorSize(gen.DOOR_A1, 42, 96, 120),
  a1w: gen.withWiegandReader(gen.DOOR_A1),
  "a1-osdp": gen.DOOR_A1_OSDP,
  n1: gen.CAMERA_N1,
  a5: gen.DOOR_STRIKE,
  b4: gen.DOOR_MAGLOCK,
  g1: gen.DOOR_STRIKE_MOTION,
  b3: gen.DOOR_PAIR_EXIT,
  d2: gen.DOOR_OVERHEAD,
  d5: gen.DOOR_CAGE,
  g5: gen.DOOR_SLIDER,
  t1: gen.TURNSTILE,
  // EDC's Verkada doors (docs/ui/build-v3/typical-gen/verkada-doors.md): no Schneider page, reviewed whole (PLOT_ONLY).
  a6: gen.DOOR_VERKADA_STRIKE,
  a7: gen.DOOR_VERKADA_MORTISE,
  a8: gen.DOOR_VERKADA_NO_REX,
  b5: gen.DOOR_VERKADA_MAGLOCK,
  // The main-entrance intercom door (docs/ui/build-v3/typical-gen/intercom-door.md).
  a9: gen.DOOR_VERKADA_INTERCOM,
};
// Camera typicals by job and code, the keys review-cameras.mjs uses.
for (const [job, list] of [["rc", gen.ROCK_CENTER_CAMERAS], ["550", gen.MADISON_550_CAMERAS], ["col", gen.COLUMBIA_CAMERAS], ["gx", gen.GALAXY_CAMERAS]]) {
  for (const spec of list) jobs[`${job}-${spec.code}`] = spec;
}
// EDC's pole, PTZ and LPR library cameras (review-pole-ptz-lpr.mjs).
for (const [key, code] of Object.entries(POLE_JOBS)) jobs[key] = gen.EDC_CAMERAS.find((s) => s.code === code);
// EDC's network typicals (review-network.mjs).
for (const [key, code] of Object.entries(NET_JOBS)) jobs[key] = gen.NET_TYPICALS.find((s) => s.code === code);
// The wireless lock door and the vape sensor (review-wireless-vape.mjs).
for (const [key, name] of Object.entries(WV_JOBS)) jobs[key] = gen[name];
// The intrusion alarm and the cellular booster (review-intrusion-cellular.mjs).
for (const [key, name] of Object.entries(IC_JOBS)) jobs[key] = gen[name];
// LENS, paging V11–V17 and clocks (review-systems.mjs).
for (const [key, [list, code]] of Object.entries(SYS_JOBS)) jobs[key] = gen[list].find((s) => s.code === code);
// The typicals that had no drawing and the amplifier on its own (review-gaps.mjs).
for (const [key, name] of Object.entries(GAP_JOBS)) jobs[key] = AV_TYPICALS.find((s) => s.code === name) ?? gen[name];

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

const avOnly = process.env.REVIEW_ONLY === "av";
// REVIEW_ONLY=<region>[,<region>...] (e.g. cam-550-p2) redoes those regions alone and keeps the rest of manifest.json.
// REVIEW_ONLY=550 is shorthand for every 550 Madison camera region (cam-550-*); REVIEW_ONLY=gx for every Galaxy one (cam-gx-*).
const onlyRaw = !avOnly && process.env.REVIEW_ONLY ? new Set(process.env.REVIEW_ONLY.split(",")) : null;
const only = onlyRaw && { has: (name) => onlyRaw.has(name) || (onlyRaw.has("550") && String(name).startsWith("cam-550-")) || (onlyRaw.has("gx") && String(name).startsWith("cam-gx-")) };
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const crops = [];
const manifest = [];
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const svgs = {};
  for (const [name, spec] of avOnly ? [] : Object.entries(jobs)) {
    const t = gen.generateTypical(spec);
    svgs[name] = { svg: gen.drawingToSvg(t.drawing, DPI, 0.1, { css }), prims: t.drawing.prims };
  }
  for (const r of avOnly ? [] : REVIEW.filter((x) => !only || only.has(x.name))) {
    const job = svgs[r.job];
    const [ax, ay] = anchorOf(job.prims, r.ours);
    const [x0, y0, x1, y1] = r.rect;
    const win = { x: ax + (x0 - r.s[0]) / 72, y: ay + (y0 - r.s[1]) / 72, w: (x1 - x0) / 72, h: (y1 - y0) / 72 };
    const svg = windowSvg(job.svg, win.x, win.y, win.w, win.h);
    writeFileSync(join(out, `${r.name}-plot.svg`), svg);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await (await page.$("svg")).screenshot({ path: join(out, `${r.name}-plot.png`) });
    const src = PDFS[r.pdf ?? "se011"];
    const have = !!src && existsSync(src);
    if (have) crops.push({ pdf: src, page: r.page, rect: r.rect, dpi: DPI, png: join(out, `${r.name}-schneider.png`) });
    else console.warn(`${r.name}: no ${r.pdf} PDF given, Schneider side not cropped`);
    const source = `${SOURCES[r.pdf ?? "se011"]}, page ${r.page}`;
    manifest.push({ region: r.name, title: r.title, typical: r.job, source, schneider: `${r.name}-schneider.png`, plotSvg: `${r.name}-plot.svg`, plotPng: `${r.name}-plot.png`, changed: r.changed, justified: r.justified ?? [] });
  }
  // Presets with no Schneider counterpart: the whole detail, for review on its own.
  for (const p of avOnly ? [] : PLOT_ONLY.filter((x) => !only || only.has(x.name))) {
    const t = gen.generateTypical(jobs[p.job]);
    const svg = gen.drawingToSvg(t.drawing, DPI, 0.1, { css });
    writeFileSync(join(out, `${p.name}-plot.svg`), svg);
    await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await (await page.$("svg")).screenshot({ path: join(out, `${p.name}-plot.png`) });
    manifest.push({ region: p.name, title: p.title, typical: p.job, source: "none: no Schneider counterpart in the four jobs", schneider: null, plotSvg: `${p.name}-plot.svg`, plotPng: `${p.name}-plot.png`, changed: p.changed, justified: p.justified ?? [] });
  }
  // AV regions: Plot's views (down to the key list) or wiring alone, beside the drawing it was built from.
  for (const r of AV_REVIEW.filter((x) => !only || only.has(x.name))) {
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
    const refPdf = r.ref.src === "bogen" ? bogenDir && join(bogenDir, r.ref.file) : r.ref.src === "se011" ? PDFS.se011 : rchPdf;
    if (!refPdf || !existsSync(refPdf)) {
      console.warn(`${r.name}: no ${r.ref.src} PDF given, reference not cropped`);
      continue;
    }
    crops.push({ pdf: refPdf, page: r.ref.page, rect: r.ref.rect, dpi: DPI, png: join(out, `${r.name}-reference.png`) });
    const reference = r.ref.src === "bogen" ? `Bogen, ${r.ref.file}` : r.ref.src === "se011" ? `${SOURCES.se011}, page ${r.ref.page}` : `Elyon for Schneider, RCH AV System Shop Drawings Rev0, page ${r.ref.page}`;
    manifest.push({ region: r.name, title: r.title, typical: r.job, reference, referencePng: `${r.name}-reference.png`, plotSvg: `${r.name}-plot.svg`, plotPng: `${r.name}-plot.png`, changed: r.changed, justified: r.justified ?? [] });
  }
} finally {
  await browser.close();
}
const plan = join(out, ".crops.json");
writeFileSync(plan, JSON.stringify(crops));
const py = spawnSync("python3", [join(root, "scripts/typical-gen/review-crops.py"), plan], { stdio: "inherit" });
if (py.status !== 0) throw new Error("review-crops.py failed");
// AV only: keep the other regions from the last full run, drop the old AV ones (S or V family).
const keep = avOnly && existsSync(join(out, "manifest.json")) ? JSON.parse(readFileSync(join(out, "manifest.json"), "utf8")).regions.filter((m) => !/^[SV]\d+$/.test(m.typical)) : [];
let regions = [...keep, ...manifest];
if (only && existsSync(join(out, "manifest.json"))) {
  // Swap the redone regions in place; every other region stays as the last run wrote it.
  const old = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8")).regions;
  const fresh = new Map(manifest.map((m) => [m.region, m]));
  regions = [...old.map((m) => fresh.get(m.region) ?? m), ...manifest.filter((m) => !old.some((o) => o.region === m.region))];
}
// Decisions audit 3 ruling (2026-10-03): Plot's own passive notes reworded per docs/ui/writing-rules.md.
const REWORDED = new Set(["a6-verkada-whole", "a7-verkada-whole", "a8-verkada-whole", "lib-c1-wireless-lock", "lib-c2-wireless-lock-pim", "lib-m6-intrusion", "lib-m8-ptp-radio", "lib-z8-clock", "v10-rack"]);
const WORDS = " Words (2026-10-03): Plot's own notes say what happens in active voice (\"people can always leave from the inside\", \"the inside lever always lets people out\"), not \"free egress is kept\".";
regions = regions.map((m) => (REWORDED.has(m.region) && !String(m.changed ?? "").includes(WORDS) ? { ...m, changed: `${m.changed ?? ""}${WORDS}`.trim() } : m));
writeFileSync(join(out, "manifest.json"), JSON.stringify({ round: "2026-10-01 hardware and cameras", dpi: DPI, source: "SE-011 Rev2 (Rock Center), Galaxy Core and Shell Rev3, 550 Madison submittal Rev2, Columbia Site O Rev4; AV (V family): Bogen connectivity drawings, RCH AV shop drawings and SE-011's PoE camera details; page per region", regions }, null, 2) + "\n");
console.log(`wrote ${manifest.length} regions to ${out}${avOnly ? ` (AV only; ${regions.length} in the manifest)` : ""}`);
