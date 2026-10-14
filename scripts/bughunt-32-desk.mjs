// Bughunt 32 on the desk: the Sample School's Notes typed, deleted, undone and issued
// (docs/ui/build-v4/BUGHUNT-32.md), opened from the dev server's throwaway jobs root, one step per run.
//   node scripts/bughunt-32-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "look", width = "1440", height = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "School", "Sample School");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: Number(height) }, acceptDownloads: true, deviceScaleFactor: Number(process.env.DPR ?? "1") })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
let n = 0;
const say = (...a) => console.log(...a);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (label) => page.screenshot({ path: path.join(outDir, `${width}-${String((n += 1)).padStart(2, "0")}-${step}-${label}.png`) });
const toast = () => page.locator(".toast, [role=status], [data-status]").allInnerTexts().then((x) => x.join(" / ").replace(/\s+/g, " ").slice(0, 300));
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const sheetOf = (d, id) => d.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const notesOf = (d, id) => (sheetOf(d, id)?.notes?.notes ?? []).map((x) => `${x.number}. ${x.text.slice(0, 50)}`).join(" | ");
const SHEET = process.env.SHEET ?? "B1";
async function tab(id) {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await wait(900);
}
async function notesPane() {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+Digit8");
  await wait(700);
}
const rows = () => page.locator("[data-notes-list] [data-nl-text]");

const steps = {
  async look() {
    await tab(SHEET);
    await notesPane();
    say("notes on disk:", notesOf(readJob(job.file), SHEET));
    say("rows:", await rows().count(), "| sideways:", await wide());
    await shot("pane");
  },
  /** Clear note N's words, then Backspace in the empty note: Word's way to drop a list item. */
  async drop() {
    await tab(SHEET);
    await notesPane();
    const at = Number(process.env.NOTE ?? "2") - 1;
    const field = rows().nth(at);
    await field.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Delete");
    await wait(600);
    await page.keyboard.press("Backspace");
    const doc = await waitDisk(job.file, (d) => (sheetOf(d, SHEET)?.notes?.notes.length ?? 0) < 3 || true, 3000);
    await wait(1500);
    say("after drop:", notesOf(readJob(job.file), SHEET), "| status:", await toast());
    await shot("dropped");
    void doc;
    if (process.env.THEN === "undo") {
      await page.locator("[data-viewport]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
      for (const key of ["Control+z", "Control+Shift+z", "Control+z"]) {
        await page.keyboard.press(key);
        await wait(1500);
        say("after", key, notesOf(readJob(job.file), SHEET), "| pane:", (await page.locator("[data-notes-list] .nl-num").allInnerTexts()).join(","));
      }
      await shot("undone");
    }
  },
  /** Type a note with a typed page number, then a new one by Enter. */
  async type() {
    await tab(SHEET);
    await notesPane();
    const last = rows().last();
    await last.click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type(process.env.TEXT ?? "See G06 for the Bill of Materials.", { delay: 20 });
    await wait(2000);
    say("after type:", notesOf(readJob(job.file), SHEET), "| status:", await toast());
    await shot("typed");
  },
  /** The plan's Notes frame up close, as the desk draws it. */
  async frame() {
    await tab(SHEET);
    const box = page.locator("[data-notes-frame]").first();
    say("frame px:", JSON.stringify(await box.boundingBox()), "| list px:", JSON.stringify(await page.locator("[data-notes-frame] .notes-list").first().boundingBox()));
    await box.screenshot({ path: path.join(outDir, `${width}-frame.png`), scale: "device" });
  },
  async undo() {
    await tab(SHEET);
    await page.keyboard.press("Escape");
    await page.locator("[data-viewport]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
    await page.keyboard.press(process.env.KEY ?? "Control+z");
    await wait(1500);
    say("after", process.env.KEY ?? "Control+z", notesOf(readJob(job.file), SHEET), "| status:", await toast());
  },
};

await page.goto(base + job.url);
await page.waitForSelector(".app.has-project", { timeout: 90000 });
await wait(2500);
try {
  await steps[step]();
} finally {
  if (errors.length) say("errors:", errors.slice(0, 5).join(" | "));
  await browser.close();
}
