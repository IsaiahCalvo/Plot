// Views polish look (docs/ui/split-view, viewports, whole-set DESIGN.md "Polish"): on the built site
// (npm run site:build, serve dist-site), the Sample School at 1440 x 900, used the way Isaiah would.
//   node scripts/views-polish-look.mjs <base url> <shots dir> [part ...]
// Parts: press (one press on another page or pane), views (working inside an added view),
//        dock (a narrow pane's tool dock, pasting rows in a table pane), set (Section rows, synced zoom).
// Exits 1 when any step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { parts } from "./lib/views-polish-parts.mjs";

const [base, outDir, ...only] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/views-polish-look.mjs <base url> <shots dir> [part ...]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
let failures = 0;
const kit = {
  page,
  wait: (ms) => page.waitForTimeout(ms),
  shot: (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) }),
  say: (...a) => console.log(...a),
  check: (ok, words) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${words}`);
    if (!ok) failures += 1;
  },
  async fresh() {
    // Each part starts in one view: the split, the whole set and zoom together are kept per browser.
    await page.goto(`${base}/index.html?reset`);
    await page.evaluate(() => Object.keys(localStorage).filter((k) => /^plot\.(split|wholeSet)/.test(k)).forEach((k) => localStorage.removeItem(k)));
    await page.goto(`${base}/index.html?reset`);
    await page.waitForSelector(".app.has-project", { timeout: 30000 });
    await page.waitForTimeout(1500);
  },
  /** Put a Sheet ("B02") or a table ("table:Camera Schedule") in a view pane. */
  async paneShows(pane, label) {
    await page.click(`[data-split-pane="${pane}"] [data-split-pick]`);
    await page.waitForTimeout(200);
    if (label.startsWith("table:")) {
      await page.hover('.canvas-menu .menu-item:has-text("Tables")');
      await page.waitForTimeout(250);
      await page.click(`.canvas-menu.is-sub .menu-item:has-text("${label.slice(6)}")`);
    } else {
      await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
    }
    await page.waitForTimeout(800);
  },
  async menuPick(label) {
    await page.click("[data-split-menu]");
    await page.waitForTimeout(250);
    await page.locator(".canvas-menu .menu-item", { hasText: label }).first().click();
    await page.waitForTimeout(800);
  },
};

try {
  for (const [name, run] of Object.entries(parts)) {
    if (only.length > 0 && !only.includes(name)) continue;
    console.log(`--- ${name}`);
    await kit.fresh();
    await run(kit);
  }
} finally {
  console.log(errors.length ? `errors:\n${errors.join("\n")}` : "no page errors");
  console.log(failures ? `${failures} failed` : "all passed");
  await browser.close();
  if (failures) process.exitCode = 1;
}
