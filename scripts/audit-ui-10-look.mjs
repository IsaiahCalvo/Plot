// UI audit 10 look (docs/ui/audit-ui/ROUND-10.md), on the built site (npm run site:build, serve dist-site),
// the Sample School: search takes two words and finds Move plan and every table, Space runs only a
// short name, the Fill list's previews and toast, the notes page picker, the page tabs and mode strip.
//   node scripts/audit-ui-10-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const shot = (name, opts = {}) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...opts });
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await sideways()) <= 0, `no sideways page scroll at ${w} (${await sideways()} px)`);
  if (Number(w) < 1000) {
    await shot("d-phone-390");
    throw new Error("phone");
  }
  const steps = await import("./audit-ui-10-steps.mjs");
  const kit = { page, wait, check, shot, openSheetTab };
  const only = process.env.STEPS ? process.env.STEPS.split(",") : null;
  for (const step of [steps.twoWords, steps.spaceShortName, steps.tables, steps.fillToast, steps.notesPicker, steps.tabsAndStrip]) {
    if (only && !only.includes(step.name)) continue;
    try {
      await step(kit);
    } catch (error) {
      console.log("FAIL", step.name, error.message);
      failures += 1;
      await page.keyboard.press("Escape").catch(() => {});
    }
  }
} catch (error) {
  if (error.message !== "phone") {
    console.log("FAIL", error.message);
    failures += 1;
  }
}
check(errors.length === 0, `no console errors (${errors.join(" | ")})`);
await browser.close();
process.exit(failures ? 1 : 0);
