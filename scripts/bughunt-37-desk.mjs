// Bughunt 37 on the desk: a reader door marked Remove from the Device card, and the Demolition List page
// (docs/ui/build-v4/BUGHUNT-37.md). One step per run.
//   node scripts/bughunt-37-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [folder] [name]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";
import { enterPlan } from "./bughunt-25-steps.mjs";

const [base, root, outDir, step = "door", width = "1440", height = "900", folder = "Desk", name = "Desk"] = process.argv.slice(2);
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
const shot = (label) => page.screenshot({ path: path.join(outDir, `${width}-${String((n += 1)).padStart(2, "0")}-${step}-${label}.png`) });
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const statusOf = (doc, tag) => doc.devices.find((d) => d.name === tag)?.status ?? "new";
const toast = () => page.locator(".toast, [role=status]").allInnerTexts().then((x) => x.join(" / ").replace(/\s+/g, " ").slice(0, 200));

async function tab(id) {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await page.waitForTimeout(900);
}

const steps = {
  /** Pick CR-1-04 on B01, set its card's Status to Remove: DC-1-04 follows. One undo puts both back. */
  async door() {
    await tab("B1");
    await enterPlan(page);
    const reader = readJob(job.file).devices.find((d) => d.name === "CR-1-04");
    const box = await page.locator(`.device-mark[data-device-id="${reader.id}"]`).first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(800);
    const select = page.locator("select[data-pp-status]").first();
    await select.scrollIntoViewIfNeeded().catch(() => {});
    await select.selectOption("remove");
    let doc = await waitDisk(job.file, (d) => statusOf(d, "CR-1-04") === "remove");
    say("after Remove:", statusOf(doc, "CR-1-04"), statusOf(doc, "DC-1-04"), "| toast:", await toast());
    say("sideways px:", await wide());
    await shot("removed");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => statusOf(d, "CR-1-04") === "new");
    say("after undo:", statusOf(doc, "CR-1-04"), statusOf(doc, "DC-1-04"));
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => statusOf(d, "CR-1-04") === "remove");
    say("after redo:", statusOf(doc, "CR-1-04"), statusOf(doc, "DC-1-04"));
  },
  /** The Demolition List page, whatever G number it took. */
  async demo() {
    const id = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.find((el) => /Demolition/.test(el.getAttribute("data-tip") ?? ""))?.getAttribute("data-sheet-tab") ?? "");
    say("demolition tab:", id || "none");
    if (!id) return;
    await tab(id);
    await page.waitForTimeout(1500);
    say("sideways px:", await wide());
    await shot("demo");
  },
};

try {
  await page.goto(`${base}${job.url}`, { timeout: 120000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(1200);
  await steps[step]();
} catch (error) {
  say("STEP ERROR", error.message.slice(0, 400));
  await shot("error").catch(() => {});
} finally {
  say(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
  await browser.close();
}
