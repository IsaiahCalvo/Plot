// Several viewports at phone width: the Sample School saved by viewports-look.mjs (B01 with an added
// view) is put back in the site's store, opened at 390 x 844, and checked for sideways page scroll.
// Then a double-tap on the view, as a finger would, and Esc.
//   node scripts/viewports-phone.mjs <base url> <shots dir> <job.json from viewports-look>
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, STORE } from "./lib/site-walk-kit.mjs";

const [base, outDir, jobFile] = process.argv.slice(2);
const job = JSON.parse(readFileSync(jobFile, "utf8"));
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(process.env.W ?? 390), height: Number(process.env.H ?? 844) }, hasTouch: true, isMobile: !process.env.W })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const scroll = () => page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`);
try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.evaluate(
    ({ store, key, doc }) => {
      const all = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(store) ?? "{}");
      all[key] = { ...doc, lastOpenSheetId: "B1" };
      localStorage.setItem(store, JSON.stringify(all));
    },
    { store: STORE, key: SCHOOL, doc: job },
  );
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(2000);
  console.log("sheet:", await page.locator("[data-desk]").getAttribute("data-sheet-id"), "views:", await page.locator("[data-enlarged-plan]").count(), "scroll:", await scroll());
  await page.screenshot({ path: path.join(outDir, `${process.env.W ?? 390}-1-b01.png`) });
  const frame = process.env.MAIN ? await page.locator("[data-viewport]").first().boundingBox().then((b) => ({ x: b.x, y: b.y + b.height - 40, width: 40, height: 40 })) : await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.evaluate(() => {
    window.__log = [];
    window.__tapdbg = [];
    for (const type of ["pointerdown", "pointerup", "pointercancel", "dblclick", "click"]) {
      document.addEventListener(type, (e) => window.__log.push(`${type}:${e.pointerType ?? ""}:${e.target?.className?.baseVal ?? e.target?.className ?? ""}`), true);
    }
  });
  if (frame) {
    const x = frame.x + frame.width / 2;
    const y = frame.y + frame.height / 2;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(120);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(900);
  }
  if (process.env.LOG) console.log(await page.evaluate(() => window.__log.join("\n") + JSON.stringify(window.__tapdbg)));
  console.log("live:", await page.evaluate(() => document.querySelector("[data-viewport]")?.getAttribute("data-live-viewport")), "focus:", await page.locator("[data-desk]").getAttribute("data-focus"), "scroll:", await scroll());
  await page.screenshot({ path: path.join(outDir, `${process.env.W ?? 390}-2-inside.png`) });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  console.log("focus:", await page.locator("[data-desk]").getAttribute("data-focus"), "scroll:", await scroll());
  console.log("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}
