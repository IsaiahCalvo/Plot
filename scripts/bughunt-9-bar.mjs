// Bughunt 9: the selection bar on a real job at 1440x900, every button on one and many Devices, a Shape,
// a mixed pick, after undo and redo, near the edges, at zoom extremes, with the right panel shut, and while
// switching Sheets. Prints one line per step and takes pictures.
//   node scripts/bughunt-9-bar.mjs <base url> <jobs root> <job folder> <job name> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, enterViewport, jobPaths, readJob } from "./bughunt-8-kit.mjs";

const [base, root, folder, name, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { file, url } = jobPaths(root, folder, name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${n}.png`) });
const say = (...a) => console.log(...a);
const wait = (ms) => page.waitForTimeout(ms);
const bar = () => page.evaluate(() => {
  const el = document.querySelector("[data-selection-bar]");
  if (!el) return "none";
  if (el.hidden) return "hidden";
  const r = el.getBoundingClientRect();
  return `${el.querySelector("[data-sel-bar-what]")?.textContent} [${[...el.querySelectorAll("[data-sel-bar]")].map((b) => b.dataset.selBar).join(",")}] @${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`;
});
const markOf = (n) => page.locator(`.device-mark[data-device-id="${byName(readJob(file), n).id}"]`).first();
const pickName = async (n, add = false) => { await markOf(n).click({ force: true, modifiers: add ? ["Shift"] : [] }); await wait(300); };
const toasts = async () => (await page.locator(".toast").allInnerTexts().catch(() => [])).join(" / ");
export const steps = { page, bar, pickName, markOf, shot, say, wait, toasts, file, errors };

try {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.click('[data-sheet-tab="B1"]');
  await page.waitForSelector(".device-mark", { timeout: 60000 });
  await wait(1200);
  await enterViewport(page);
  const mod = await import(path.resolve(process.argv[7] ?? "scripts/bughunt-9-bar-steps.mjs"));
  await mod.default(steps);
} catch (e) {
  say("FAILED:", e.message);
  await shot("zz-failed");
} finally {
  say("errors:", JSON.stringify(errors));
  await browser.close();
}
