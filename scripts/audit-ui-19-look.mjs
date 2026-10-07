// UI audit 19 on the dev server (docs/ui/audit-ui/ROUND-19.md). The jobs root holds "School",
// the Sample School (scripts/audit-ui-19-job.ts).
//   node scripts/audit-ui-19-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/audit-ui-19-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}-${w}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const tab = async (id) => {
  await page.click(`[data-sheet-tab="${id}"]`);
  await wait(900);
};
const steps = (await import(process.env.LOOK_STEPS ?? "./audit-ui-19-steps.mjs")).default;

try {
  await page.goto(`${base}/?plot=School/School.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(2000);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, `no sideways scroll (${wide} px over)`);
  await steps({ page, check, shot, wait, tab, narrow: Number(w) < 800 });
} catch (error) {
  check(false, `the walk stopped: ${error.message.split("\n")[0]}`);
  await shot("dx-stopped").catch(() => {});
}
check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "every check passed");
process.exitCode = failures ? 1 : 0;
