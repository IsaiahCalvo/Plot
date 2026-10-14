// Bughunt 31 on the desk: a door set on the Sample School, copied, pasted, undone and given a new
// Typical (docs/ui/build-v4/BUGHUNT-31.md), opened from the dev server's throwaway jobs root, one step per run.
//   node scripts/bughunt-31-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, enterViewport, jobPaths, pick, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "look", width = "1440", height = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "School", "Sample School");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: Number(height) } })).newPage();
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
const count = (d) => d.devices.length;
const doorish = (d) => d.devices.filter((x) => /^(CR|DC|REX|IC)-/.test(x.name)).map((x) => `${x.name}:${x.typical?.typicalId ?? "-"}`).join(" ");
async function tab(id) {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await wait(900);
}

const steps = {
  /** Copy door D-1-03 (CR-1-03 and DC-1-03), paste it on B01, undo, redo, undo. */
  async paste() {
    let doc = readJob(job.file);
    await enterViewport(page);
    // A box around the door: the reader and its contact sit a quarter inch apart.
    const a = await page.locator(`[data-device-id="${byName(doc, process.env.CR ?? "CR-1-02").id}"]`).first().boundingBox();
    const b = await page.locator(`[data-device-id="${byName(doc, process.env.DC ?? "DC-1-02").id}"]`).first().boundingBox();
    const x0 = Math.min(a.x, b.x) - 12, y0 = Math.min(a.y, b.y) - 12, x1 = Math.max(a.x + a.width, b.x + b.width) + 12, y1 = Math.max(a.y + a.height, b.y + b.height) + 12;
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 });
    await page.mouse.move(x1, y1, { steps: 4 });
    await page.mouse.up();
    await wait(400);
    say("picked:", await page.locator(".device-mark.is-selected").count());
    await shot("picked");
    await page.keyboard.press("Control+c");
    await wait(300);
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.move(vp.x + vp.width * 0.45, vp.y + vp.height * 0.55);
    const before = count(doc);
    await page.keyboard.press("Control+v");
    doc = await waitDisk(job.file, (d) => count(d) > before);
    say("after paste:", count(doc) - before, "new |", doorish(doc), "| status:", await toast());
    say("  undo tip:", await page.locator("[data-undo]").first().getAttribute("title").catch(() => "-"));
    for (const d of doc.devices.slice(before)) say("  pasted", d.name, JSON.stringify(d.typical), JSON.stringify(d.cable ?? null), JSON.stringify(d.fields ?? {}));
    await shot("pasted");
    if (process.env.THEN === "undo") {
      await page.keyboard.press("Control+z");
      doc = await waitDisk(job.file, (d) => count(d) === before);
      say("after undo:", count(doc) - before, "|", doorish(doc));
      await page.keyboard.press("Control+Shift+z");
      doc = await waitDisk(job.file, (d) => count(d) > before);
      say("after redo:", count(doc) - before, "|", doorish(doc));
    }
  },
  async undo() {
    await enterViewport(page);
    const before = count(readJob(job.file));
    await page.keyboard.press("Control+z");
    const doc = await waitDisk(job.file, (d) => count(d) !== before);
    say("after undo:", count(doc), "|", doorish(doc));
  },
  /** The selected Device's card: what it shows for a door's Typical. */
  async card() {
    const doc = readJob(job.file);
    await enterViewport(page);
    await pick(page, byName(doc, process.env.TAG ?? process.env.CR ?? "CR-1-02").id);
    await wait(500);
    await shot("card");
    say("sideways:", await wide());
  },
  /** The Issue dialog's file name hint, as he types a revision. */
  async issue() {
    if (Number(width) < 600) await page.keyboard.press("Control+p");
    else await page.locator("#print-set").click();
    await wait(2500);
    const hint = () => page.locator(".print-record .p-note").first().innerText().catch(() => "-");
    say("hint:", await hint());
    const rev = page.locator("[data-print-rev-number]").first();
    await rev.fill("");
    await rev.type("3");
    say("typed 3:", await hint());
    await page.locator(".print-record .p-note").first().scrollIntoViewIfNeeded().catch(() => {});
    await shot("hint");
    say("sideways:", await wide());
  },
  async look() {
    await tab(process.env.SHEET ?? "G6");
    await shot("page");
    say("sideways:", await wide());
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
