// Bughunt 17 on the desk: the two-floor office made with `plot`, opened from the dev server's
// throwaway jobs root at 1440 x 900 (or the width given), then one step file's moves.
//   node scripts/bughunt-17-desk.mjs <base url> <jobs root> <shots dir> <step name> [width]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "look", width = "1440"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "Office", "Two Floor Office");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: 900 } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
const open = async (url = job.url) => {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(800);
};
const tab = async (id) => {
  await page.click(`[data-sheet-tab="${id}"]`);
  await page.waitForTimeout(900);
};
const status = () => page.locator("[data-status], .status-line, [role=status]").allInnerTexts().then((t) => t.join(" / ").slice(0, 400));
const undoTip = () => page.locator('[data-history="undo"]').first().getAttribute("aria-label").catch(() => "?");
const markOf = (doc, tag) => page.locator(`.device-mark[data-device-id="${byName(doc, tag).id}"]`).first();
const steps = (await import(`./bughunt-17-steps.mjs`)).default;
try {
  if (step !== "home") await open();
  await steps[step]({ page, base, job, open, tab, shot, say, status, undoTip, markOf, readJob, waitDisk, byName, root });
} catch (error) {
  say("STEP ERROR", error.message);
  await shot(`zz-${step}-error`).catch(() => {});
} finally {
  say(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
  await browser.close();
}
