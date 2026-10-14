// Bughunt 33 on the desk: the Legend (A02) as it shows and prints, a Cable Type blanked and
// undone, and "Make page numbers live" on a rack name (docs/ui/build-v4/BUGHUNT-33.md).
// Opened from the dev server's throwaway jobs root, one step per run.
//   node scripts/bughunt-33-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [folder] [job]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "legend", width = "1440", height = "900", folder = "School", name = "Sample School"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, folder, name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: Number(height) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
let n = 0;
const say = (...a) => console.log(...a);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (label) => page.screenshot({ path: path.join(outDir, `${folder}-${width}-${String((n += 1)).padStart(2, "0")}-${step}-${label}.png`) });
const toast = () => page.locator(".toast, [role=status], [data-status]").allInnerTexts().then((x) => x.join(" / ").replace(/\s+/g, " ").slice(0, 300));
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const sheetOf = (d, id) => d.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
async function tab(id) {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await wait(900);
}
const cable = (code) => readJob(job.file).cableTypes.find((t) => t.code === code);

const steps = {
  /** A02 on the desk: what it shows, and no sideways scroll. */
  async legend() {
    await tab("A2");
    await wait(800);
    await shot("a02");
    say("sideways scroll px:", await wide());
  },
  /** The Legend's Cable Types table: blank L4's description, Ctrl Z, Ctrl Shift Z, reload. */
  async blank() {
    await tab("A2");
    const open = page.locator("[data-front-cable-table]").first();
    if (!(await open.count())) say("no Cable Types table button in view");
    else await open.click().catch((e) => say("open:", e.message.slice(0, 120)));
    await wait(1200);
    await shot("table");
    const cell = page.locator('[data-row-key="L4"] [data-col="description"], [data-key="L4"] [data-col="description"]').first();
    say("cell found:", await cell.count());
    say("rail:", (await page.locator(".region-right-rail, [data-table-view]").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400));
  },
  /** Make page numbers live on a note that names a rack, and one that points at the riser. */
  async live() {
    await tab("B1");
    say("notes before:", (sheetOf(readJob(job.file), "B1").notes?.notes ?? []).map((x) => x.text.slice(0, 60)).join(" | "));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Alt+Digit8");
    await wait(800);
    const run = page.locator("[data-nl-live-run]").first();
    say("run button:", await run.count());
    if (await run.count()) await run.click();
    await wait(1200);
    await shot("live");
    say("toast:", await toast());
    const d = await waitDisk(job.file, () => true, 1500);
    say("notes after:", (sheetOf(d, "B1").notes?.notes ?? []).map((x) => x.text.slice(0, 60)).join(" | "));
  },
};

await page.goto(`${base}${job.url}`);
await wait(4000);
try {
  await steps[step]();
} catch (error) {
  say("step failed:", error.message.slice(0, 300));
  await shot("failed");
}
say("errors:", errors.slice(0, 5).join(" || ") || "none");
await browser.close();
