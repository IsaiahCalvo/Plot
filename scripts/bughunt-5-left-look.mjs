// Bughunt 5, the two items left (2026-10-03): the built site at 1440x900.
//   python3 -m http.server 8761 --directory dist-site
//   node scripts/bughunt-5-left-look.mjs http://localhost:8761 <shots dir>
// A 60-letter tag on B01: its words stay inside its ring, and Issue warns.
// A wide callout on a scaled plan: Width and Height read whole in the panel.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, STORE, sheetOf } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/bughunt-5-left-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const LONG = "CAMERA-NORTH-STAIRWELL-LEVEL-ONE-ENTRY-VESTIBULE-EAST-WALL-0001";
const fails = [];
const report = (step, ok, note = "") => {
  if (!ok) fails.push(step);
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on("pageerror", (e) => fails.push(`pageerror: ${e.message}`));
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...(clip ? { clip } : {}) });

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

// Give one B01 Device the long tag and put a wide callout on B01, as saved work.
// The samples live in memory until the first edit, so start from the seed file.
const sheetId = await page.evaluate(async ({ key, school, long }) => {
  const all = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key) ?? "{}");
  all[school] ??= await (await fetch("seed/sample-school.json")).json();
  const job = all[school];
  const sheets = job.sections.flatMap((s) => s.sheets);
  const sheet = sheets.find((s) => job.devices.some((d) => d.placement?.kind === "placed" && d.placement.sheetId === s.id));
  const device = job.devices.find((d) => d.placement?.kind === "placed" && d.placement.sheetId === sheet.id);
  device.name = long;
  const layerId = "layer-shapes";
  const stroke = { weightIn: 0.01, dash: [], color: "#000000" };
  const { xIn, yIn } = device.placement;
  sheet.shapes = [...(sheet.shapes ?? []), {
    id: "shape-look-callout", layerId, stroke,
    geom: { kind: "callout", tip: { xIn: xIn + 0.5, yIn: yIn + 0.5 }, origin: { xIn: xIn + 1, yIn: yIn + 1.2 }, widthIn: 6.6137, heightIn: 2.5805, text: "LOOK CALLOUT" },
  }];
  localStorage.setItem(key, JSON.stringify(all));
  return sheet.id;
}, { key: STORE, school: SCHOOL, long: LONG });
console.log("sheet", sheetId);
await page.goto(`${base}/index.html`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);
await shot("01-desk");

// 1. The long tag's bubble: every word inside its ring.
const bubble = page.locator(".tag-bubble", { has: page.locator(`text=${LONG}`) }).first();
if (await bubble.count()) {
  const inside = await bubble.evaluate((svg) => {
    const ring = svg.querySelector("circle");
    const cx = Number(ring.getAttribute("cx"));
    const r = Number(ring.getAttribute("r")) - Number(ring.getAttribute("stroke-width")) / 2;
    return [...svg.querySelectorAll("text")].every((t) => {
      const b = t.getBBox();
      const corners = [[b.x, b.y + b.height * 0.3], [b.x + b.width, b.y + b.height * 0.3], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]];
      return corners.every(([x, y]) => Math.hypot(x - cx, y - cx) <= r);
    });
  });
  report("long tag's words inside its ring", inside);
  // The same SVG drawn large, to look at the letters against the ring.
  const svg = await bubble.evaluate((el) => el.outerHTML.replace(/width="[^"]*" height="[^"]*"/, 'width="760" height="760"'));
  const big = await context.newPage();
  await big.setContent(`<body style="margin:0;background:#fff;color:#000;font-family:Arial Narrow,Arial"><style>circle,path{fill:none;stroke:#000}</style>${svg}</body>`);
  await big.screenshot({ path: path.join(outDir, "02b-long-bubble-large.png"), clip: { x: 0, y: 0, width: 760, height: 760 } });
  await big.close();
  const box = await bubble.boundingBox();
  if (box) await shot("02-long-bubble", { x: Math.max(0, box.x - 20), y: Math.max(0, box.y - 20), width: Math.min(1400, box.width + 40), height: Math.min(860, box.height + 40) });
} else report("long tag's bubble on the desk", false, "not found");

// 2. The callout's Width and Height read whole.
const callout = page.locator('[data-text-shape="shape-look-callout"]').first();
const cb = (await callout.count()) ? await callout.boundingBox() : null;
if (cb) {
  await page.mouse.click(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.waitForTimeout(500);
  const w = page.locator('[data-pp-edit="shape-w"]').first();
  const h = page.locator('[data-pp-edit="shape-h"]').first();
  for (const [name, field] of [["Width", w], ["Height", h]]) {
    const whole = (await field.count()) ? await field.evaluate((el) => ({ v: el.value, fits: el.scrollWidth <= el.clientWidth })) : null;
    report(`${name} reads whole`, !!whole?.fits, whole?.v ?? "no field");
  }
  const panel = page.locator(".pp-sect").filter({ hasText: "Modify" }).first();
  const pb = await panel.boundingBox();
  if (pb) await shot("03-callout-panel", { x: pb.x - 10, y: pb.y - 10, width: pb.width + 20, height: Math.min(400, pb.height + 20) });
  await page.keyboard.press("Escape");
} else report("callout on the desk", false, "not found");

// 3. Issue warns on the long tag.
await page.locator("button:has-text('Issue')").first().click();
await page.waitForSelector("[data-print-dialog]", { timeout: 10000 });
await page.waitForTimeout(500);
const list = page.locator("[data-print-set-list]");
const words = (await list.count()) ? await list.innerText() : "";
report("Issue warns on the long tag", words.includes("too long to print well"), words.split("\n").find((l) => l.includes("too long")) ?? "");
if (await list.count()) {
  await list.scrollIntoViewIfNeeded();
  await shot("04-issue-warning");
}
await page.locator("[data-print-cancel]").first().click();

// 4. Phone width: no sideways scroll.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
const wide = await page.evaluate(() => document.documentElement.scrollWidth);
report("phone width: no sideways scroll", wide <= 390, `${wide} px`);
await shot("05-phone");
await browser.close();
console.log(fails.length ? `${fails.length} failed: ${fails.join("; ")}` : "all OK");
process.exit(fails.length ? 1 : 0);
