// Steps the mode strip's open and close one frame at a time, 4x, so the corners can be checked
// (docs/ui/tab-card-fit/smooth-*.png). Every CSS animation is paused and set to a time, so each
// frame is exact. Then it diffs the last close frame against the resting card.
//   node scripts/tab-card-smooth-look.mjs <base url> <shots dir> [page] [sheet]   (page demo.html: the Demo Office)
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, pageName = "index.html", sheet = "B1"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4 })).newPage();
const wait = (ms) => page.waitForTimeout(ms);
const STEPS = 10;
const tag = pageName === "index.html" ? "school" : "demo";

await page.goto(`${base}/${pageName}?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1500);
await page.click(`[data-sheet-tab="${sheet}"]`).catch(() => {});
await wait(800);
// The close's fallback timer would take the copy away while the frames are paused.
await page.evaluate(() => {
  const plain = window.setTimeout.bind(window);
  window.setTimeout = (fn, ms, ...rest) => plain(fn, ms >= 200 && ms <= 400 ? 1e9 : ms, ...rest);
});
const band = async () => {
  const b = await page.locator(".sheet-tabs").first().boundingBox();
  const host = await page.locator(".region-canvas-top").first().boundingBox();
  return { x: b.x - 6, y: b.y - 6, width: Math.min(host.x + host.width, 1440) - b.x + 6, height: 80 };
};
const rest = await band();
await page.screenshot({ path: path.join(outDir, `smooth-${tag}-rest.png`), clip: rest });

async function step(name, clip = rest) {
  const total = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().endTime) || 0)));
  for (let i = 0; i <= STEPS; i += 1) {
    await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), (total * i) / STEPS);
    await page.screenshot({ path: path.join(outDir, `smooth-${tag}-${name}-${String(i).padStart(2, "0")}.png`), clip });
  }
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await wait(300);
}

// Open: pause the moment the strip lands.
const paper = await page.locator("[data-paper]").first().boundingBox();
await page.evaluate(() => {
  new MutationObserver((_, obs) => {
    if (document.querySelector(".mode-strip.is-opening")) {
      document.getAnimations().forEach((a) => a.pause());
      obs.disconnect();
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true });
});
await page.mouse.dblclick(paper.x + paper.width * 0.55, paper.y + paper.height * 0.7);
await wait(400);
await step("open");
await page.screenshot({ path: path.join(outDir, `smooth-${tag}-open-rest.png`), clip: rest });
await page.evaluate(() => {
  new MutationObserver((_, obs) => {
    if (document.querySelector(".is-closing")) {
      document.getAnimations().forEach((a) => a.pause());
      obs.disconnect();
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true });
});
await page.locator(".mode-strip .mode-done").first().click();
await wait(400);
await step("close");
await wait(400);
await page.screenshot({ path: path.join(outDir, `smooth-${tag}-after.png`), clip: rest });

// The dock search row: it grows up out of the dock and shrinks back into it.
const dock = await page.locator("[data-dock]").first().boundingBox();
const dockClip = { x: dock.x - 8, y: dock.y - 60, width: dock.width + 16, height: dock.height + 68 };
await page.mouse.click(700, 500);
await page.keyboard.press("Escape");
await wait(300);
await page.screenshot({ path: path.join(outDir, `smooth-${tag}-dock-rest.png`), clip: dockClip });
const pauseOn = (sel) =>
  page.evaluate((s) => {
    new MutationObserver((_, obs) => {
      if (document.querySelector(s)) {
        document.getAnimations().forEach((a) => a.pause());
        obs.disconnect();
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  }, sel);
await pauseOn(".dock-search-host.is-opening");
await page.click("[data-open-command-line]:visible");
// Off the button, so its hover is not taken for a change in the shape.
await page.mouse.move(700, 300);
await wait(400);
await step("search-open", dockClip);
await pauseOn(".dock-search-host.is-closing");
await page.keyboard.press("Escape");
await wait(400);
await step("search-close", dockClip);
await wait(400);
await page.screenshot({ path: path.join(outDir, `smooth-${tag}-dock-after.png`), clip: dockClip });
console.log(JSON.stringify({ rest, dockClip }));
await browser.close();
