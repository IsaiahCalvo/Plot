// Bughunt 35 on the desk: Set scale against the plan's own scale note, and the Issue warnings for
// cable lengths (docs/ui/build-v4/BUGHUNT-35.md). One step per run; bughunt 34's steps run here too.
//   node scripts/bughunt-35-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [folder] [name]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";
import { steps } from "./bughunt-35-steps.mjs";

const [base, root, outDir, step = "look", width = "1440", height = "900", folder = "Maple Clinic", name = "Maple Clinic"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, folder, name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: Number(height) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
let n = 0;
const t = {
  page,
  job,
  root,
  width: Number(width),
  read: () => readJob(job.file),
  wait: (ms) => page.waitForTimeout(ms),
  disk: (done, ms) => waitDisk(job.file, done, ms),
  say: (...a) => console.log(...a),
  shot: (label) => page.screenshot({ path: path.join(outDir, `${width}-${String((n += 1)).padStart(2, "0")}-${step}-${label}.png`) }),
  toast: () => page.locator(".toast, [role=status], [data-status]").allInnerTexts().then((x) => x.join(" / ").replace(/\s+/g, " ").slice(0, 300)),
  rail: () => page.locator(".region-right-rail").first().innerText().then((x) => x.replace(/\s+/g, " ").slice(0, 600)).catch(() => ""),
  wide: () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  async tab(id) {
    const el = page.locator(`[data-sheet-tab="${id}"]`).first();
    await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
    await page.waitForTimeout(900);
  },
  async open() {
    await page.goto(`${base}${job.url}`, { timeout: 120000 });
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await page.waitForTimeout(1200);
  },
};

try {
  await t.open();
  await steps[step](t);
} catch (error) {
  t.say("STEP ERROR", error.message.slice(0, 400));
  await t.shot("error").catch(() => {});
} finally {
  t.say(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
  await browser.close();
}
