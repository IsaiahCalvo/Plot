// Hatch v2 look (docs/ui/hatch-v2/README.md), on the built site (npm run site:build, serve dist-site),
// the Sample School: draw a rectangle split by a line with a circle inside, type H, hover and click
// inside to fill (the circle stays empty), change the tool's pattern and color, try to break it
// (a click outside any closed area, None as the fill, undo, redo, reload), pick the region by its
// inside and its edge line by the line. At phone width the hatch shows and nothing scrolls sideways.
//   node scripts/hatch-v2-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/hatch-v2-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const launch = async () => {
  try {
    return await chromium.launch({ channel: "chrome" });
  } catch {
    return chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
  }
};
const browser = await launch();
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await context.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-hatch-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

try {
  await page.goto(`${base}/index.html?reset`, { timeout: 60000 });
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const { default: walk } = await import("./lib/hatch-v2-walk.mjs");
  await walk({ page, check, shot, wait, phone: Number(w) < 700 });
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
