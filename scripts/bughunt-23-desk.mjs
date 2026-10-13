// Bughunt 23 on the desk: the Gate Yard job from scripts/bughunt-23-job.ts, opened from the dev server's
// throwaway jobs root. One step per run, as bughunt 22's walk.
//   node scripts/bughunt-23-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "floors", width = "1440", height = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "Gate Yard", "Gate Yard");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: Number(height) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
// A tab past the overflow chevron (phone width) is clicked by script, as the chevron's list would.
const tab = async (id) => {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await page.waitForTimeout(900);
};
const plans = (doc) => doc.sections.find((s) => s.letter === "B").sheets.map((s) => `${s.id}:${s.buildingFloor}`).join(" ");
const toast = () => page.locator(".toast, [role=status], [data-status]").allInnerTexts().then((t) => t.join(" / ").replace(/\s+/g, " ").slice(0, 300));
const rail = () => page.locator("[data-selection-section]").first().locator("xpath=ancestor::aside[1]").innerText().then((t) => t.replace(/\s+/g, " ").slice(0, 500)).catch(() => "");
const wide = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

const steps = {
  /** The page rail's Floor field takes "R" on the roof plan and "Mezzanine" on the mezzanine plan. */
  async floors() {
    for (const [id, word, want] of [["B3", "R", 1000], ["B4", "Mezzanine", 1.5], ["B2", "M0", null]]) {
      await tab(id);
      const field = page.locator('input[aria-label="Building floor"]').first();
      await field.fill(word);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(900);
      const doc = want === null ? readJob(job.file) : await waitDisk(job.file, (d) => plans(d).includes(`${id}:${want}`));
      say(id, word, "->", plans(doc), "| field:", await field.inputValue(), "|", await toast());
      await shot(`floors-${id}`);
    }
    const doc = readJob(job.file);
    say("tags:", doc.devices.map((d) => d.name).join(" "));
  },

  /** Ctrl K finds "Number plan Sheets by floor"; one step puts P1 first. Undo puts it back. */
  async number() {
    say("before:", plans(readJob(job.file)));
    await page.keyboard.press("Control+k");
    await page.keyboard.type("number plan");
    await page.waitForTimeout(500);
    await shot("number-00-search");
    say("matches:", (await page.locator("[data-cl-list]").innerText()).replace(/\s+/g, " ").slice(0, 200));
    await page.keyboard.press("Enter");
    const after = await waitDisk(job.file, (d) => plans(d).startsWith("B1:-1"));
    say("after:", plans(after), "|", await toast());
    await shot("number-01-done");
    await page.mouse.click(700, 600);
    await page.keyboard.press("Control+z");
    say("undo:", plans(await waitDisk(job.file, (d) => !plans(d).startsWith("B1:-1"))));
    await page.keyboard.press("Control+Shift+z");
    say("redo:", plans(await waitDisk(job.file, (d) => plans(d).startsWith("B1:-1"))));
    await page.keyboard.press("Alt+1");
    await page.waitForTimeout(500);
    await page.locator('[data-section-more="B"]').first().click();
    await page.waitForTimeout(400);
    say("section menu:", (await page.locator("[data-section-menu]").innerText()).replace(/\s+/g, " "));
    await shot("number-02-section-menu");
  },

  /** The Closets panel's floor rule words, the Project window, a picked gate intercom and its More. */
  async panels() {
    await page.keyboard.press("Alt+6");
    await page.waitForTimeout(800);
    const floors = await page.locator('[aria-label="Floors"]').first().innerText().catch(() => "");
    say("floors:", floors.replace(/\s+/g, " "));
    await shot("panels-00-closets");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("project settings");
    await page.waitForTimeout(400);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    say("project window:", (await page.locator("[data-project-window]").first().innerText().catch(() => "none")).replace(/\s+/g, " ").slice(0, 200));
    await shot("panels-01-project");
    await page.keyboard.press("Escape");
    const doc = readJob(job.file);
    const ic = byName(doc, "IC-1-01");
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === ic.placement.sheetId);
    await tab(sheet.id);
    await page.keyboard.press("Alt+0");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.8, vp.y + vp.height * 0.8);
    await page.waitForTimeout(500);
    const box = await page.locator(`.device-mark[data-device-id="${ic.id}"]`).first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(700);
    say("rail:", await rail());
    await shot("panels-02-intercom");
    const more = page.locator("[data-rail-more]:visible").first();
    if (await more.count()) { await more.click(); await page.waitForTimeout(500); say("more:", (await page.locator("[data-rail-more-pop]:visible").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300)); await shot("panels-03-more"); }
  },

  /** Issue's list: the long door, the indoor cable, No port; Show me on the indoor cable picks the door. */
  async issue() {
    await page.locator("#print-set").click();
    await page.waitForTimeout(2500);
    const text = (await page.locator(".print-warn").allInnerTexts()).join("\n");
    for (const line of text.split("\n").filter((l) => /Indoor|No port|card reader|Mezz|Roof|stops at/i.test(l))) say("warn:", line);
    await shot("issue-00-list");
    const row = page.locator("li").filter({ hasText: "Indoor cable outdoors" }).first();
    if (await row.count()) {
      await row.locator("button").first().click();
      await page.waitForTimeout(1200);
      say("after Show me:", await rail());
      await shot("issue-01-show-me");
    } else say("no indoor row");
  },

  /** Every tab once at this size: sideways scroll and the riser's floor words. */
  async look() {
    const tabs = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")));
    say("tabs", tabs.join(" "));
    for (const id of tabs.filter((t) => /^(B|C|L|I)/.test(t))) {
      await tab(id).catch((e) => say("no tab", id, e.message.slice(0, 80)));
      if (await wide()) say(id, "page scrolls sideways");
      await shot(`look-${width}-${id}`);
    }
  },
};

try {
  await page.goto(`${base}${job.url}`, { timeout: 120000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(1000);
  await steps[step]();
} catch (error) {
  say("STEP ERROR", error.message.slice(0, 400));
  await shot(`zz-${step}-error`).catch(() => {});
} finally {
  say(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
  await browser.close();
}
