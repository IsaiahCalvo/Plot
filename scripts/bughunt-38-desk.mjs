// Bughunt 38 on the desk: Issue's lines for doors that move after the set went out and a half-removed door,
// and the Patching Schedule page with a long Description (docs/ui/build-v4/BUGHUNT-38.md). One step per run.
//   node scripts/bughunt-38-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [folder] [name]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "issue", width = "1440", height = "900", folder = "School", name = "Sample School"] = process.argv.slice(2);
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
const shot = (label) => page.screenshot({ path: path.join(outDir, `${width}-${String((n += 1)).padStart(2, "0")}-${step}-${label}.png`) });
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function search(words) {
  await page.keyboard.press("Control+k");
  await wait(300);
  await page.keyboard.type(words);
  await wait(600);
  await page.keyboard.press("Enter");
  await wait(1500);
}

const steps = {
  /** The Issue dialog: the moved doors and the half-removed contact, each with Show me. */
  async issue() {
    if (Number(width) < 600) await search("issue");
    else await page.locator("#print-set").click();
    await wait(3500);
    const lines = (await page.locator(".print-warn li").allInnerTexts()).map((x) => x.replace(/\s+/g, " "));
    for (const line of lines.filter((x) => /moves|Revision|reader/.test(x))) say("line:", line.slice(0, 260));
    say("sideways px:", await wide());
    await shot("dialog");
    const row = page.locator(".print-warn li").filter({ hasText: "Main Entry (CR-1-01) moves" }).first();
    await row.locator("[data-print-device]").click();
    await wait(1500);
    say("after Show me: selected", await page.locator(".device-mark.is-selected, .device-mark[aria-selected=true]").count(), "| sideways px:", await wide());
    await shot("shown");
  },
  /** The first Patching Schedule page. */
  async patch() {
    const id = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.find((el) => /Patching/.test(`${el.getAttribute("data-tip") ?? ""} ${el.textContent}`))?.getAttribute("data-sheet-tab") ?? "");
    say("patching tab:", id || "none");
    const el = page.locator(`[data-sheet-tab="${id}"]`).first();
    await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
    await wait(2000);
    const texts = await page.locator(".patching-sheet-table text").allTextContents();
    say("wrapped description:", texts.filter((t) => /CH52-E|pendant/.test(t)).join(" | "));
    say("svg:", await page.locator(".patching-sheet-table text").filter({ hasText: "pendant" }).first().evaluate((el) => el.outerHTML.slice(0, 300)));
    say("sideways px:", await wide());
    await shot("patching");
  },
};

try {
  await page.goto(`${base}${job.url}`, { timeout: 120000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(1500);
  await steps[step]();
} catch (error) {
  say("STEP ERROR", error.message.slice(0, 400));
  await shot("error").catch(() => {});
} finally {
  say(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
  await browser.close();
}
