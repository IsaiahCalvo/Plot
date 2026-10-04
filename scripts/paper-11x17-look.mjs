// 11x17 layout look (2026-10-04): on the built site (npm run site:build, serve dist-site), the Sample
// School at 1440x900. Each kind of Sheet on the desk at Fit sheet: plan, riser, wall layout, panel,
// schedules, details. Then Viewport mode on B01 (double-click the plan) to check the plan still works.
//   node scripts/paper-11x17-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);
for (const id of ["A1", "A2", "B1", "C1", "G1", "G2", "G4", "H1", "H2", "I1", "L1", "O1"]) {
  try {
    await openSheetTab(page, id);
    await page.waitForTimeout(900);
    const box = await page.locator(".paper-slot").boundingBox();
    const strip = await page.locator(".title-strip").boundingBox().catch(() => null);
    console.log(id, "paper", box && `${Math.round(box.width)}x${Math.round(box.height)}`, "strip right gap", box && strip ? Math.round(box.x + box.width - strip.x - strip.width) : "?");
    await page.screenshot({ path: path.join(outDir, `${w}-${id}.png`) });
  } catch (e) {
    console.log(id, "not opened:", String(e).slice(0, 120));
  }
}
await openSheetTab(page, "B1");
await page.waitForTimeout(600);
const vp = await page.locator(".viewport-hit").boundingBox();
if (vp) {
  await page.mouse.dblclick(vp.x + vp.width / 2, vp.y + vp.height / 2);
  await page.waitForTimeout(600);
  console.log("viewport mode:", await page.locator(".desk").getAttribute("data-focus"));
  await page.screenshot({ path: path.join(outDir, `${w}-B01-viewport.png`) });
  await page.keyboard.press("Escape");
}
console.log("errors:", errors.length ? errors : "none");
await browser.close();
