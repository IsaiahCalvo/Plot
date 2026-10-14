// Bughunt 24 on the desk: the Two Story Office from scripts/bughunt-24-job.ts, opened from the dev
// server's throwaway jobs root, one step per run (docs/ui/build-v4/BUGHUNT-24.md). The steps are in
// scripts/bughunt-24-steps.mjs: today's features (Layers, Match, Hatch, Ctrl K by tag, the rail's
// group and library Typicals) tried with undo, redo and a reload.
//   node scripts/bughunt-24-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";
import { steps as steps1 } from "./bughunt-24-steps.mjs";
import { steps2 } from "./bughunt-24-steps2.mjs";

const steps = { ...steps1, ...steps2 };

const [base, root, outDir, step = "layers", width = "1440", height = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "Two Story Office", "Two Story Office");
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
  width: Number(width),
  read: () => readJob(job.file),
  wait: (ms) => page.waitForTimeout(ms),
  disk: (done, ms) => waitDisk(job.file, done, ms),
  say: (...a) => console.log(...a),
  shot: (name) => page.screenshot({ path: path.join(outDir, `${width}-${String((n += 1)).padStart(2, "0")}-${step}-${name}.png`) }),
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
  async mark(name) {
    const device = readJob(job.file).devices.find((d) => d.name === name);
    const box = await page.locator(`.device-mark[data-device-id="${device.id}"]`).first().boundingBox();
    return { id: device.id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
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
