// Fill and Outline styles look (2026-10-06, Isaiah's wall Fill comment): on the built site (npm run
// site:build, serve dist-site), the Sample School. Draw a rectangle, a circle and a closed room of walls;
// give the rectangle a blue Solid fill and a red outline through the swatch's color popover; give the
// walls a Brick hatch from the type list; change scale and angle; try to break it (a bad hex, scale 0,
// scale 500, a line picked with the rest); multi-select set all at once; undo and redo one step each;
// reload; then Issue the PDF and keep it for pdftoppm. The phone width does not scroll sideways.
//   node scripts/fill-style-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/fill-style-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-fill-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const { default: walk } = await import("./lib/fill-style-walk.mjs");
  await walk({ page, check, shot, wait, outDir, phone: Number(w) < 700, base });
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
